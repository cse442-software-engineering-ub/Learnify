<?php
// -----------------------------------------------------------------------------
// PATCH api/patch_password.php
//
// Changes the authenticated user's password from Settings. The request must
// carry a valid auth token and a JSON object with current_password,
// new_password, and confirm_password. The current password is verified
// against the stored bcrypt hash before the new hash is saved. On success the
// account's auth token is cleared, so every existing session (including the
// one that made this request) is signed out and the user must log in again
// with the new password. Rejected requests change nothing.
// -----------------------------------------------------------------------------

// Never let PHP warnings or notices leak into the JSON response body.
ini_set('display_errors', '0');

header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("Cache-Control: no-store");

// Same bounds as reset_password.php. Measured in bytes so bcrypt, which only
// reads the first 72 bytes, never silently truncates a new password.
const PASSWORD_MIN_BYTES = 6;
const PASSWORD_MAX_BYTES = 60;

const UNAUTHENTICATED = ['message' => 'User not authenticated.'];

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------
function respond($status, array $payload)
{
    http_response_code($status);
    echo json_encode(
        $payload,
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit();
}

// The auth_token cookie, falling back to an auth_token request header.
function readAuthToken()
{
    $token = $_COOKIE['auth_token'] ?? null;
    if (is_string($token) && trim($token) !== '') {
        return $token;
    }
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    foreach ($headers as $name => $value) {
        if (strcasecmp($name, 'auth_token') === 0 && is_string($value) && trim($value) !== '') {
            return $value;
        }
    }
    return null;
}

function connectToDatabase()
{
    $configFile = __DIR__ . '/db_config.php';
    if (!is_file($configFile)) {
        throw new RuntimeException('Missing api/db_config.php.');
    }
    require $configFile;

    return new PDO("mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4", $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
}

// A password field is present only when it is a string that is not blank.
// Whitespace-only values count as missing, matching login.php.
function isProvided($body, $field)
{
    return property_exists($body, $field)
        && is_string($body->$field)
        && trim($body->$field) !== '';
}

function expireAuthCookie()
{
    setcookie('auth_token', '', [
        'expires'  => time() - 3600,
        'path'     => '/',
        'domain'   => '',
        'secure'   => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function rollBackQuietly($pdo)
{
    try {
        if ($pdo instanceof PDO && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
    } catch (Throwable $ignored) {
    }
}

// -----------------------------------------------------------------------------
// 1. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'PATCH') {
    header('Allow: PATCH');
    respond(405, ['message' => 'Method not allowed. Only PATCH requests are accepted.']);
}

$authToken = readAuthToken();
if ($authToken === null) {
    respond(401, UNAUTHENTICATED);
}

$pdo = null;
try {
    // -------------------------------------------------------------------------
    // 2. AUTHENTICATION
    // -------------------------------------------------------------------------
    $pdo = connectToDatabase();

    $authStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $authStmt->execute([':token' => $authToken]);
    $userId = $authStmt->fetchColumn();
    if ($userId === false) {
        respond(401, UNAUTHENTICATED);
    }
    $userId = (int)$userId;

    // -------------------------------------------------------------------------
    // 3. CONTENT-TYPE & JSON BODY
    // -------------------------------------------------------------------------
    $contentType = $_SERVER['CONTENT_TYPE'] ?? ($_SERVER['HTTP_CONTENT_TYPE'] ?? '');
    $mediaType = strtolower(trim(explode(';', (string)$contentType, 2)[0]));
    if ($mediaType !== 'application/json') {
        respond(415, ['message' => 'Content-Type must be application/json.']);
    }

    $rawBody = file_get_contents('php://input');
    try {
        $body = json_decode($rawBody === false ? '' : $rawBody, false, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        respond(400, ['message' => 'Invalid JSON request body.']);
    }
    if (!($body instanceof stdClass)) {
        respond(400, ['message' => 'Request body must be a JSON object.']);
    }

    // -------------------------------------------------------------------------
    // 4. VALIDATE INPUT (required fields first, then confirmation, then length)
    // -------------------------------------------------------------------------
    if (!isProvided($body, 'current_password')) {
        respond(400, ['message' => 'Please enter your current password']);
    }
    if (!isProvided($body, 'new_password')) {
        respond(400, ['message' => 'Please enter a new password']);
    }
    if (!isProvided($body, 'confirm_password')) {
        respond(400, ['message' => 'Please confirm your new password']);
    }

    $currentPassword = $body->current_password;
    $newPassword     = $body->new_password;

    if (!hash_equals($newPassword, $body->confirm_password)) {
        respond(400, ['message' => 'New passwords do not match']);
    }

    $newLength = strlen($newPassword);
    if ($newLength < PASSWORD_MIN_BYTES || $newLength > PASSWORD_MAX_BYTES) {
        respond(400, [
            'message' => 'New password must be between ' . PASSWORD_MIN_BYTES
                . ' and ' . PASSWORD_MAX_BYTES . ' characters',
        ]);
    }

    // -------------------------------------------------------------------------
    // 5. VERIFY CURRENT PASSWORD, SAVE NEW HASH, END ALL SESSIONS
    // -------------------------------------------------------------------------
    $pdo->beginTransaction();

    // Lock the row by the same token so a concurrent logout or password
    // change cannot slip in between verification and the update.
    $userStmt = $pdo->prepare("
        SELECT user_id, password
        FROM `user`
        WHERE user_id = :user_id AND auth_token = :token
        FOR UPDATE
    ");
    $userStmt->execute([':user_id' => $userId, ':token' => $authToken]);
    $account = $userStmt->fetch();
    if ($account === false) {
        rollBackQuietly($pdo);
        respond(401, UNAUTHENTICATED);
    }

    if (!password_verify($currentPassword, $account['password'])) {
        rollBackQuietly($pdo);
        respond(400, ['message' => 'Current password is incorrect']);
    }

    // The password column is char(60), the exact length of a bcrypt hash.
    $newHash = password_hash($newPassword, PASSWORD_BCRYPT);

    // Clearing auth_token invalidates every session for this account.
    $updateStmt = $pdo->prepare("
        UPDATE `user`
        SET `password` = :password, auth_token = NULL
        WHERE user_id = :user_id
    ");
    $updateStmt->execute([':password' => $newHash, ':user_id' => $userId]);

    $pdo->commit();

    expireAuthCookie();
    respond(200, ['message' => 'Password changed successfully']);

} catch (Throwable $e) {
    rollBackQuietly($pdo);
    error_log('patch_password.php: ' . $e->getMessage());
    respond(500, ['message' => 'Unable to change password.']);
}
