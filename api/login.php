<?php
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
    echo $rawInput;
}

// Extract parameters
$rawEmail =$input['email'] ?? null;
$rawPassword =$input['password'] ?? null;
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
// 5. INPUT VALIDATION & HTML ESCAPING
// -----------------------------------------------------------------------------

// Test 5 & 6: Check for missing or empty email
if ($rawEmail === null || trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(["message" => "An email must be provided."]);
    echo "test";
    exit();
}

$email = trim($rawEmail);

// Test 4 & 7: Check for missing or empty password
if ($rawPassword === null || trim($rawPassword) === '') {
    http_response_code(400);
    echo json_encode(["message" => "A password must be provided."]);
    exit();
}

// Clean and sanitize string input (HTML escape raw string input)
$email = htmlspecialchars(trim($rawEmail), ENT_QUOTES, 'UTF-8');
$password =$rawPassword; // Passwords should NOT be htmlspecialchars-encoded before bcrypt

// Test 8: Validate email format
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["message" => htmlspecialchars("The provided email format is invalid.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION & PREPARED STATEMENTS
// -----------------------------------------------------------------------------
$dsn = "mysql:host=localhost;dbname=cse442_db;charset=utf8mb4";
$db_user = "db_username";
$db_pass = "db_password";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["message" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// Test 9: Prepared Statement for SQL Injection prevention
$stmt =$pdo->prepare("SELECT user_id, password FROM `user` WHERE email = :email");
$stmt->execute([':email' =>$email]);
$user =$stmt->fetch();

// Test 3: Unknown email check
if (!$user) {
    http_response_code(401);
    echo json_encode(["message" => htmlspecialchars("Invalid email or login credentials.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// Test 2: Verify password hash
if (!password_verify($password,$user['password'])) {
    http_response_code(401);
    echo json_encode(["message" => htmlspecialchars("Invalid password or login credentials.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. SUCCESS RESPONSE & TOKEN GENERATION
// -----------------------------------------------------------------------------
// Test 1: Generate secure 64-character SHA-256 token
$authToken = hash('sha256', random_bytes(32));

// Prepared statement to update auth_token
$updateStmt =$pdo->prepare("UPDATE `user` SET auth_token = :token WHERE user_id = :id");
$updateStmt->execute([
    ':token' => $authToken,
    ':id'    => $user['user_id']
]);

http_response_code(200);
echo json_encode([
    "message"    => htmlspecialchars("User successfully logged in.", ENT_QUOTES, 'UTF-8'),
    "auth_token" => $authToken
]);
