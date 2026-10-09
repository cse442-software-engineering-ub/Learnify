<?php
declare(strict_types=1);
require_once __DIR__ . '/../api/account_service.php';

if (PHP_SAPI !== 'cli' || substr(getenv('DB_NAME') ?: '', -5) !== '_test') {
    fwrite(STDERR, "Set DB_NAME to a dedicated database ending in _test and apply database/password_reset.sql first.\n");
    exit(1);
}
putenv('APP_ENV=test');
putenv('PASSWORD_RESET_EXPOSE_TOKEN=1');
$checks = 0;
function check(bool $condition, string $label): void
{
    global $checks;
    if (!$condition) throw new RuntimeException('Failed: ' . $label);
    $checks++;
    echo "PASS: $label\n";
}
function accountSnapshot(PDO $database, array $ids): array
{
    $holders = implode(',', array_fill(0, count($ids), '?'));
    $snapshot = [];
    foreach (['SELECT id, password_hash FROM users WHERE id IN (' . $holders . ') ORDER BY id',
              'SELECT * FROM password_reset_tokens WHERE user_id IN (' . $holders . ') ORDER BY token_hash',
              'SELECT * FROM study_group_auth_tokens WHERE user_id IN (' . $holders . ') ORDER BY token_hash'] as $query) {
        $statement = $database->prepare($query);
        $statement->execute($ids);
        $snapshot[] = $statement->fetchAll();
    }
    return $snapshot;
}
function httpAccount(string $endpoint, array $payload = [], string $method = 'POST', string $type = 'application/x-www-form-urlencoded', ?string $raw = null): array
{
    global $baseUrl;
    $body = $raw ?? ($type === 'application/json' ? json_encode($payload) : http_build_query($payload));
    $context = stream_context_create(['http' => [
        'method' => $method, 'header' => "Content-Type: $type\r\nConnection: close\r\n",
        'content' => $method === 'GET' ? '' : $body, 'ignore_errors' => true, 'timeout' => 10,
    ]]);
    $response = file_get_contents($baseUrl . '/api/' . $endpoint, false, $context);
    $headers = $http_response_header ?? [];
    if ($response === false || !preg_match('/^HTTP\/\S+ (\d{3})/', $headers[0] ?? '', $match)) {
        throw new RuntimeException('Local HTTP request failed');
    }
    $data = json_decode($response, true);
    if (!is_array($data)) throw new RuntimeException('Local endpoint did not return a JSON object: ' . $response);
    return [(int) $match[1], $data];
}
function expectRejected(PDO $database, array $ids, string $endpoint, array $payload, int $status, string $message): void
{
    $before = accountSnapshot($database, $ids);
    [$actualStatus, $body] = httpAccount($endpoint, $payload);
    check($actualStatus === $status && ($body['Error'] ?? '') === $message, "$status $message");
    check(accountSnapshot($database, $ids) === $before, 'rejected request leaves account, password, reset and login-token records unchanged');
}

$database = null;
$server = null;
$ids = [];
$rateKeys = [];
$failure = false;
$suffix = bin2hex(random_bytes(8));
$email = "reset-$suffix@example.test";
$otherEmail = "expired-$suffix@example.test";
$missingEmail = "unknown-$suffix@example.test";
$logPath = __DIR__ . '/../.cache/password-reset-' . $suffix . '.log';
try {
    $database = accountDatabase();
    $insert = $database->prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)');
    foreach ([$email, $otherEmail] as $fixtureEmail) {
        $insert->execute([$fixtureEmail, password_hash('InitialPassword123!', PASSWORD_DEFAULT)]);
        $ids[] = (int) $database->lastInsertId();
    }
    $expiredToken = bin2hex(random_bytes(32));
    $addReset = $database->prepare('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE))');
    $addReset->execute([hash('sha256', $expiredToken), $ids[1]]);
    $expiredBefore = accountSnapshot($database, [$ids[1]]);

    // Service-side email validation also rejects SQL-like input without writing.
    foreach ([[], ['email' => ''], ['email' => '  '], ['email' => 'janedoegmail.com'], ['email' => "' OR '1'='1"], ['email' => ['array']], ['email' => 123]] as $invalid) {
        try { accountEmail($invalid); throw new RuntimeException('Validation accepted invalid email'); }
        catch (AccountError $error) { check($error->status === 400, 'invalid email rejected before database access'); }
    }

    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $error);
    if ($socket === false) throw new RuntimeException('Cannot reserve a local server port');
    $address = stream_socket_get_name($socket, false);
    fclose($socket);
    $baseUrl = 'http://' . $address;
    if (!is_dir(dirname($logPath))) mkdir(dirname($logPath), 0777, true);
    $server = proc_open([PHP_BINARY, '-S', $address, '-t', __DIR__ . '/../dist', __DIR__ . '/../api/router.php'],
        [0 => ['pipe', 'r'], 1 => ['file', $logPath, 'a'], 2 => ['file', $logPath, 'a']], $pipes, __DIR__ . '/..');
    if (!is_resource($server)) throw new RuntimeException('Cannot start local PHP server');
    fclose($pipes[0]);
    $ready = false;
    for ($attempt = 0; $attempt < 50; $attempt++) {
        $connection = @stream_socket_client('tcp://' . $address, $errno, $error, 0.1);
        if ($connection !== false) { fclose($connection); $ready = true; break; }
        usleep(100000);
    }
    check($ready, 'local PHP server started');

    [$status, $created] = httpAccount('forgot_password.php', ['email' => $email]);
    check($status === 200 && $created['message'] === RESET_REQUEST_MESSAGE, 'Test 1: reset request created with HTTP 200');
    $token = $created['reset_token'] ?? '';
    check(preg_match('/^[a-f0-9]{64}$/D', $token) === 1, 'Test 1: cryptographically generated 64-character reset token');
    $find = $database->prepare('SELECT token_hash, used_at, revoked_at, (expires_at > UTC_TIMESTAMP()) AS valid FROM password_reset_tokens WHERE user_id = ?');
    $find->execute([$ids[0]]);
    $stored = $find->fetch();
    check($stored['token_hash'] === hash('sha256', $token) && $stored['token_hash'] !== $token && (int) $stored['valid'] === 1 && $stored['used_at'] === null, 'only the token hash is stored, with a future expiry');
    $oldLogin = loginAccount($database, $email, 'InitialPassword123!');
    // Test 2 uses the same forgot endpoint, matching the supplied instructions.
    [$status, $changed] = httpAccount('forgot_password.php', ['reset_token' => $token, 'password' => 'NewPassword123!']);
    check($status === 200 && $changed['message'] === 'Password was successfully changed', 'Test 2: password changed with HTTP 200');
    [$status, $login] = httpAccount('login.php', ['email' => $email, 'password' => 'NewPassword123!']);
    check($status === 200 && preg_match('/^[a-f0-9]{64}$/D', $login['auth_token'] ?? '') === 1 && $login['user_id'] === $ids[0], 'Test 2: new password logs in and resolves the correct user');
    $findSession = $database->prepare('SELECT COUNT(*) FROM study_group_auth_tokens WHERE token_hash = ?');
    $findSession->execute([hash('sha256', $oldLogin['auth_token'])]);
    check((int) $findSession->fetchColumn() === 0, 'password reset revokes earlier login tokens');
    expectRejected($database, $ids, 'login.php', ['email' => $email, 'password' => 'InitialPassword123!'], 401, 'Invalid credentials');

    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => 'invalid-reset-token', 'password' => 'NewPassword123!'], 400, 'Reset token is invalid');
    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => bin2hex(random_bytes(32)), 'password' => 'NewPassword123!'], 400, 'Reset token is invalid');
    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => $expiredToken, 'password' => 'NewPassword123!'], 410, 'Reset token has expired');
    check(accountSnapshot($database, [$ids[1]]) === $expiredBefore, 'Test 4: expired-token account has no password or token changes');
    expectRejected($database, $ids, 'forgot_password.php', ['email' => ''], 400, 'An email must be provided');
    expectRejected($database, $ids, 'forgot_password.php', [], 400, 'An email must be provided');
    expectRejected($database, $ids, 'forgot_password.php', ['email' => 'janedoegmail.com'], 400, 'Email is invalid');
    $before = accountSnapshot($database, $ids);
    [$status, $unknown] = httpAccount('forgot_password.php', ['email' => $missingEmail]);
    check($status === 200 && $unknown === ['message' => RESET_REQUEST_MESSAGE], 'Test 8: unknown account returns generic HTTP 200 without tokens');
    check(accountSnapshot($database, $ids) === $before, 'Test 8: unknown email does not change any fixture account');
    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => $token, 'password' => 'AnotherPassword123!'], 400, 'Reset token has already been used');
    [$status] = httpAccount('login.php', ['email' => $email, 'password' => 'NewPassword123!']);
    check($status === 200, 'Test 9: original new password still logs in');
    expectRejected($database, $ids, 'login.php', ['email' => $email, 'password' => 'AnotherPassword123!'], 401, 'Invalid credentials');
    expectRejected($database, $ids, 'forgot_password.php', ['email' => "' OR '1'='1"], 400, 'Email is invalid');

    [$status] = httpAccount('forgot_password.php', ['email' => $email], 'POST', 'application/json');
    check($status === 200, 'JSON body is supported');
    [$status, $required] = httpAccount('forgot_password.php?email=' . rawurlencode($email), ['email' => '']);
    check($status === 400 && $required['Error'] === 'An email must be provided', 'empty form email overrides query parameter');
    [$status] = httpAccount('forgot_password.php?email=' . rawurlencode($email));
    check($status === 200, 'Postman Params on POST are supported');
    [$status] = httpAccount('forgot_password.php', [], 'GET');
    check($status === 405, 'GET cannot create reset tokens');
    [$status] = httpAccount('forgot_password.php', [], 'POST', 'application/json', '{bad');
    check($status === 400, 'malformed JSON rejected');
    [$status] = httpAccount('forgot_password.php', [], 'POST', 'application/json', str_repeat('x', 16385));
    check($status === 413, 'oversized body rejected');
    [$status] = httpAccount('forgot_password.php', [], 'POST', 'text/plain', 'email=x');
    check($status === 415, 'unsupported content type rejected');

    // Issuing another reset invalidates the earlier unused link.
    $first = requestAccountPasswordReset($database, $email);
    $second = requestAccountPasswordReset($database, $email);
    check($first['reset_token'] !== $second['reset_token'], 'successive resets generate distinct tokens');
    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => $first['reset_token'], 'password' => 'AnotherPassword123!'], 400, 'Reset token is invalid');
    expectRejected($database, $ids, 'reset_password.php', ['reset_token' => $second['reset_token'], 'password' => 'short'], 400, 'Password must be at least 12 characters');

    // Normal mode sends by email callback and never discloses tokens in JSON.
    putenv('PASSWORD_RESET_EXPOSE_TOKEN=0');
    $delivered = '';
    $response = requestAccountPasswordReset($database, $email, function (string $recipient, string $value) use ($email, &$delivered): void {
        check($recipient === $email, 'delivery targets the account email');
        $delivered = $value;
    });
    check($response === ['message' => RESET_REQUEST_MESSAGE] && strlen($delivered) === 64, 'normal mode delivers token separately and does not expose it in response');
    $before = accountSnapshot($database, $ids);
    try {
        requestAccountPasswordReset($database, $email, function (): void { throw new AccountError('Delivery failed', 503); });
        throw new RuntimeException('Expected delivery failure');
    } catch (AccountError $error) { check($error->status === 503, 'failed delivery returns service error'); }
    check(accountSnapshot($database, $ids) === $before, 'failed delivery rolls back token insertion and revocation');
    putenv('APP_ENV=production');
    putenv('PASSWORD_RESET_EXPOSE_TOKEN=1');
    check(!accountTestTokensEnabled(), 'exposure flag alone cannot enable production token disclosure');

    $scope = 'integration-' . $suffix;
    $rateKeys[] = hash('sha256', $scope . ':' . $email);
    accountRateLimit($database, $scope, $email, 2);
    accountRateLimit($database, $scope, $email, 2);
    try { accountRateLimit($database, $scope, $email, 2); throw new RuntimeException('Expected rate limit'); }
    catch (AccountError $error) { check($error->status === 429, 'excessive requests are rate limited'); }
    echo "Completed $checks backend checks against the local server and dedicated test database.\n";
} catch (Throwable $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    $failure = true;
} finally {
    if (is_resource($server)) { proc_terminate($server); proc_close($server); }
    if ($database !== null) {
        if ($database->inTransaction()) $database->rollBack();
        foreach ($ids as $id) {
            $delete = $database->prepare('DELETE FROM study_group_auth_tokens WHERE user_id = ?');
            $delete->execute([$id]);
            $delete = $database->prepare('DELETE FROM users WHERE id = ?');
            $delete->execute([$id]);
        }
        foreach (['forgot-ip:127.0.0.1', 'reset-ip:127.0.0.1', 'login-ip:127.0.0.1',
                  'forgot-email:' . $email, 'forgot-email:' . $missingEmail, 'login-email:' . $email] as $identity) {
            $rateKeys[] = hash('sha256', $identity);
        }
        $delete = $database->prepare('DELETE FROM account_rate_limits WHERE bucket_hash = ?');
        foreach ($rateKeys as $key) $delete->execute([$key]);
    }
    // This log has a fixed local filename under this project's ignored cache.
    if (is_file($logPath)) unlink($logPath);
}
exit($failure ? 1 : 0);
