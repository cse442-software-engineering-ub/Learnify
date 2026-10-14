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
if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only PATCH requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;

$rawEmail = $input['email'] ?? null;

// $xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;

// -----------------------------------------------------------------------------
// 4. XSRF / CSRF PROTECTION CHECK
// -----------------------------------------------------------------------------
// Verify XSRF token against session token (if session exists/initialized)
//if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["message" => htmlspecialchars("Invalid or missing XSRF token.", ENT_QUOTES, 'UTF-8')]);
//    exit();
//}


// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
// Email too long
if (strlen($rawEmail) > 254) {
    http_response_code(400);
    echo json_encode(['error' => 'Max of 254 characters allowed for email']);
    exit();
}

// -----------------------------------------------------------------------------
// 6. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

if ($rawEmail == null || $rawEmail == "") {
    http_response_code(400);
    echo json_encode(["error" => "Please provide an email"]);
    exit();
}

$email = trim($rawEmail);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["error" => "Please enter a valid email"]);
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

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

$auth_token = $_COOKIE["auth_token"];
if (!$auth_token) {
    //$auth_token = $_SERVER('HTTP_AUTH_TOKEN');
    foreach (getallheaders() as $name => $value) {
        if ($name == 'auth_token') {
            $auth_token = $value;
        }
    }
}

$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' => $auth_token]);
$user = $stmt->fetch();

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. PATCH EMAIL
// -----------------------------------------------------------------------------

// Check if someone else has used this email

$stmt =$pdo->prepare("SELECT * FROM `user` WHERE email = :email");
$found = $stmt->execute([':email' => $rawEmail]);
$other_user = $stmt->fetch();

if ($other_user) {
    http_response_code(400);
    echo json_encode(["error" => "Email already in use"]);
    exit();
}

else {
    http_response_code(200);
    $stmt =$pdo->prepare("UPDATE `user` SET email = :email WHERE auth_token = :auth_token");
    $updated = $stmt->execute([':email' => $rawEmail, 'auth_token' => $auth_token]);

    echo json_encode([
        "previous_email" => $user['email'],
        "email" => $rawEmail
    ]);
    exit();
}