<?php
declare(strict_types=1);

const RESET_REQUEST_MESSAGE = 'If an account exists for this email, a password reset request was successfully created. Check your email.';

class AccountError extends RuntimeException
{
    public $status;
    public function __construct(string $message, int $status = 400)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function accountDatabase(): PDO
{
    $configPath = __DIR__ . '/db_config.php';
    if (is_file($configPath)) require $configPath;
    $host = getenv('DB_HOST') ?: ($dbHost ?? 'localhost');
    $name = getenv('DB_NAME') ?: ($dbName ?? '');
    $user = getenv('DB_USER') ?: ($dbUser ?? '');
    $password = getenv('DB_PASSWORD');
    if ($password === false) $password = $dbPass ?? '';
    if ($name === '' || $user === '') throw new AccountError('Account service is not configured', 503);
    $database = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $database->exec("SET time_zone = '+00:00'");
    return $database;
}

function accountEmail(array $payload): string
{
    $email = $payload['email'] ?? '';
    if (!is_string($email)) throw new AccountError('Email is invalid');
    $email = trim($email);
    if ($email === '') throw new AccountError('An email must be provided');
    if (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        throw new AccountError('Email is invalid');
    }
    return strtolower($email);
}

function accountPassword(array $payload, bool $newPassword = true): string
{
    $password = $payload['password'] ?? '';
    if (!is_string($password) || $password === '') throw new AccountError('A password must be provided');
    // PASSWORD_DEFAULT uses bcrypt on supported PHP versions. Reject truncation.
    if (strpos($password, "\0") !== false || strlen($password) > 72) {
        throw new AccountError('Password must be at most 72 bytes and contain no null bytes');
    }
    if ($newPassword && preg_match_all('/./us', $password) < 12) throw new AccountError('Password must be at least 12 characters');
    return $password;
}

function accountResetToken(array $payload): string
{
    $token = $payload['reset_token'] ?? null;
    if (!is_string($token) || preg_match('/^[a-f0-9]{64}$/D', $token) !== 1) {
        throw new AccountError('Reset token is invalid');
    }
    return $token;
}

function accountRateLimit(PDO $database, string $scope, string $identity, int $limit): void
{
    $key = hash('sha256', $scope . ':' . $identity);
    $increment = $database->prepare(
        'INSERT INTO account_rate_limits (bucket_hash, request_count, expires_at)
         VALUES (?, 1, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE))
         ON DUPLICATE KEY UPDATE
            request_count = IF(expires_at <= UTC_TIMESTAMP(), 1, request_count + 1),
            expires_at = IF(expires_at <= UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE), expires_at)'
    );
    $increment->execute([$key]);
    $find = $database->prepare('SELECT request_count FROM account_rate_limits WHERE bucket_hash = ?');
    $find->execute([$key]);
    if ((int) $find->fetchColumn() > $limit) throw new AccountError('Too many requests. Please try again later', 429);
}

function accountTestTokensEnabled(): bool
{
    return getenv('APP_ENV') === 'test' && getenv('PASSWORD_RESET_EXPOSE_TOKEN') === '1';
}

function accountMailSettings(): array
{
    $from = getenv('PASSWORD_RESET_MAIL_FROM') ?: '';
    $url = getenv('PASSWORD_RESET_URL') ?: '';
    $parts = parse_url($url);
    if (filter_var($from, FILTER_VALIDATE_EMAIL) === false || strpbrk($from, "\r\n") !== false
        || !is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host'])
        || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])
        || strpbrk($url, "\r\n") !== false) {
        throw new AccountError('Password reset email is not configured', 503);
    }
    return [$from, $url];
}

function accountSendResetMail(string $email, string $token, array $settings): void
{
    [$from, $url] = $settings;
    $link = $url . '?reset_token=' . rawurlencode($token);
    $body = "A password reset was requested for your Learnify account.\n\n"
        . "Open this link to choose a new password:\n$link\n\n"
        . "This link expires in 30 minutes and can be used once.\n"
        . "If you did not request this reset, ignore this email.\n";
    if (!mail($email, 'Reset your Learnify password', $body, "From: $from\r\nContent-Type: text/plain; charset=UTF-8")) {
        throw new AccountError('Password reset email could not be sent. Please try again later', 503);
    }
}

function requestAccountPasswordReset(PDO $database, string $email, ?callable $deliver = null): array
{
    $email = accountEmail(['email' => $email]);
    $expose = accountTestTokensEnabled();
    if ($expose && substr((string) $database->query('SELECT DATABASE()')->fetchColumn(), -5) !== '_test') {
        throw new AccountError('Token exposure requires a dedicated test database', 503);
    }
    // Check mail configuration for both known and unknown addresses.
    $mailSettings = $expose || $deliver !== null ? [] : accountMailSettings();
    $token = bin2hex(random_bytes(32));
    $database->beginTransaction();
    try {
        // Every account mutation locks the user first to serialize reset and login.
        $find = $database->prepare('SELECT id FROM users WHERE email = ? FOR UPDATE');
        $find->execute([$email]);
        $userId = $find->fetchColumn();
        $response = ['message' => RESET_REQUEST_MESSAGE];
        if ($userId !== false) {
            $revoke = $database->prepare('UPDATE password_reset_tokens SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL');
            $revoke->execute([$userId]);
            $insert = $database->prepare('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))');
            $insert->execute([hash('sha256', $token), $userId]);
            if (!$expose) {
                if ($deliver !== null) $deliver($email, $token);
                else accountSendResetMail($email, $token, $mailSettings);
            } else {
                $response['reset_token'] = $token;
            }
        }
        $database->commit();
        return $response;
    } catch (Throwable $error) {
        if ($database->inTransaction()) $database->rollBack();
        throw $error;
    }
}

function changeAccountPassword(PDO $database, string $token, string $password): array
{
    accountResetToken(['reset_token' => $token]);
    accountPassword(['password' => $password]);
    $hash = hash('sha256', $token);
    $findOwner = $database->prepare('SELECT user_id FROM password_reset_tokens WHERE token_hash = ?');
    $findOwner->execute([$hash]);
    $userId = $findOwner->fetchColumn();
    if ($userId === false) throw new AccountError('Reset token is invalid');
    $database->beginTransaction();
    try {
        $lockUser = $database->prepare('SELECT id FROM users WHERE id = ? FOR UPDATE');
        $lockUser->execute([$userId]);
        if ($lockUser->fetchColumn() === false) throw new AccountError('Reset token is invalid');
        $find = $database->prepare('SELECT used_at, revoked_at, (expires_at <= UTC_TIMESTAMP()) AS expired FROM password_reset_tokens WHERE token_hash = ? AND user_id = ? FOR UPDATE');
        $find->execute([$hash, $userId]);
        $record = $find->fetch();
        if ($record === false) throw new AccountError('Reset token is invalid');
        if ($record['used_at'] !== null) throw new AccountError('Reset token has already been used');
        if ($record['revoked_at'] !== null) throw new AccountError('Reset token is invalid');
        if ((int) $record['expired'] === 1) throw new AccountError('Reset token has expired', 410);
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        if ($passwordHash === false) throw new RuntimeException('Password hashing failed');
        $update = $database->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
        $update->execute([$passwordHash, $userId]);
        $consume = $database->prepare('UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE token_hash = ?');
        $consume->execute([$hash]);
        $revoke = $database->prepare('UPDATE password_reset_tokens SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL');
        $revoke->execute([$userId]);
        $sessions = $database->prepare('DELETE FROM study_group_auth_tokens WHERE user_id = ?');
        $sessions->execute([$userId]);
        $database->commit();
        return ['message' => 'Password was successfully changed'];
    } catch (Throwable $error) {
        if ($database->inTransaction()) $database->rollBack();
        throw $error;
    }
}

function loginAccount(PDO $database, string $email, string $password): array
{
    $email = accountEmail(['email' => $email]);
    accountPassword(['password' => $password], false);
    $database->beginTransaction();
    try {
        $find = $database->prepare('SELECT id, password_hash FROM users WHERE email = ? FOR UPDATE');
        $find->execute([$email]);
        $user = $find->fetch();
        // A valid dummy bcrypt hash gives unknown accounts the same verification work.
        $hash = $user === false ? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi' : $user['password_hash'];
        $valid = password_verify($password, $hash);
        if ($user === false || !$valid) throw new AccountError('Invalid credentials', 401);
        $token = bin2hex(random_bytes(32));
        $insert = $database->prepare('INSERT INTO study_group_auth_tokens (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY))');
        $insert->execute([hash('sha256', $token), $user['id']]);
        $database->commit();
        return ['message' => 'Login successful', 'auth_token' => $token, 'user_id' => (int) $user['id']];
    } catch (Throwable $error) {
        if ($database->inTransaction()) $database->rollBack();
        throw $error;
    }
}
