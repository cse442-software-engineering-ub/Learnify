<?php
// Credit to Darren for Sections 1 & 2 -- Robin
// NOTE: No test for email being invalid. This is implied by test 3. If the email is invalid and 
// they were registered properly, an account shouldn't exist for their email.

// Credit to the developers of PHPMailer for the PHP Mailer code. Their repository is located at: https://github.com/PHPMailer/PHPMailer
// PHPMailer is licensed under GNU Lesser General Public License v2.1

//Import PHPMailer classes into the global namespace
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
require '../vendor/autoload.php';

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");

// Prevent MIME-sniffing
header("X-Content-Type-Options: nosniff");

// Additional recommended security headers for API endpoints
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// Start session securely for XSRF token handling
if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input =$_POST;
if (empty($input)) {$rawInput = file_get_contents("php://input");
    $input = json_decode($rawInput, true) ?? [];
}

//// CSRF / XSRF Check (if token passed in header or payload)
//$xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;
//if (isset($_SESSION['csrf_token']) && !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["error" => "Invalid or missing XSRF token."]);
//    exit();
//}

$rawResetToken =$input['reset_token'] ?? null;
$rawPassword =$input['password'] ?? null;

// -----------------------------------------------------------------------------
// 5. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Check reset token
if ($rawResetToken == null) {
    http_response_code(400);
    echo json_encode(["error" => "Reset token must be provided"]);
    exit();
}

if ($rawResetToken == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Reset token must be provided"]);
    exit();
}

if (trim($rawResetToken) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Reset token must be provided"]);
    exit();
}

// Check password
if ($rawPassword == null) {
    http_response_code(400);
    echo json_encode(["error" => "Password must be provided"]);
    exit();
}

if ($rawPassword == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Password must be provided"]);
    exit();
}

if (trim($rawPassword) === '') {
    http_response_code(400);
    echo json_encode(['error' => "Password must be provided"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
if (strlen($rawResetToken) > 64) {
    http_response_code(400);
    echo json_encode(['error' => 'Reset token too long']);
    exit();
}

if (strlen($rawPassword) < 6 || strlen($rawPassword) > 60) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Password Length."]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    =$dbHost ?? 'localhost';
$dbname  =$dbName ?? 'cse442_2026_fall_team_t_db';
$db_user =$dbUser ?? 'jianhuid';
$db_pass =$dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true); // Need to stringify integer results to receive them as values
} catch (PDOException $e) {
    echo $e;
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

$get_reset_token_info_stmt = $pdo->prepare("SELECT * FROM password_resets WHERE reset_token= :reset_token");

$found = $get_reset_token_info_stmt->execute([":reset_token" => $rawResetToken]);
$reset_token_info = $get_reset_token_info_stmt->fetch();


if ($reset_token_info) { // Reset token exists, so update the password
    $hashedPassword = password_hash($rawPassword, PASSWORD_BCRYPT);
    try {
        $pdo->beginTransaction();

        // Clearing auth_token revokes the account's active login immediately.
        $update_password_stmt = $pdo->prepare(
            "UPDATE `user` SET `password` = :password, `auth_token` = NULL WHERE email = :email;"
        );
        $update_password_stmt->execute([
            ":password" => $hashedPassword,
            ":email" => $reset_token_info['email']
        ]);

        if ($update_password_stmt->rowCount() !== 1) {
            throw new RuntimeException('Password reset did not update exactly one account.');
        }

        // Consume the token only after the password update succeeds.
        $remove_reset_token_stmt = $pdo->prepare("DELETE FROM password_resets WHERE email = :email;");
        $remove_reset_token_stmt->execute([":email" => $reset_token_info['email']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(["error" => "Password reset failed"]);
        exit();
    }

    // Also remove the current browser's stale cookie. Other devices are logged
    // out because their token no longer matches the value stored in the database.
    setcookie('auth_token', '', [
        'expires' => time() - 3600,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    http_response_code(200);
    echo json_encode([
    "message" => "Password reset",
    ]);
}
else {
    http_response_code(400);
    echo json_encode([
    "error" => "Reset token is invalid",
    ]);
}
