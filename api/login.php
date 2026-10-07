<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 2. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$host    = 'localhost';$dbname  = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';$db_pass = '50635573';

$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["message" => "Database connection error."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. PARSE INPUT DATA
// -----------------------------------------------------------------------------
$input =$_POST;

if (empty($input['email']) || empty($input['password'])) {$rawInput = file_get_contents("php://input");
    $jsonInput = json_decode($rawInput, true);
    if (is_array($jsonInput)) {$input = array_merge($input,$jsonInput);
    }
}

$rawEmail    =$input['email'] ?? null;
$rawPassword =$input['password'] ?? null;

// -----------------------------------------------------------------------------
// 5. INPUT VALIDATION
// -----------------------------------------------------------------------------
if ($rawEmail === null || trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(["message" => "An email must be provided."]);
    exit();
}

if ($rawPassword === null || trim($rawPassword) === '') {
    http_response_code(400);
    echo json_encode(["message" => "A password must be provided."]);
    exit();
}

$email = trim($rawEmail);
$password =$rawPassword;

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["message" => "The provided email format is invalid."]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE QUERY & AUTHENTICATION
// -----------------------------------------------------------------------------
$stmt =$pdo->prepare("SELECT user_id, password FROM `user` WHERE email = :email");
$stmt->execute([':email' =>$email]);
$user =$stmt->fetch();

if (!$user) {
    http_response_code(401);
    echo json_encode(["message" => "Invalid email or login credentials."]);
    exit();
}

if (!password_verify($password,$user['password'])) {
    http_response_code(401);
    echo json_encode(["message" => "Invalid password or login credentials."]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. SUCCESS RESPONSE & TOKEN GENERATION
// -----------------------------------------------------------------------------
$authToken = hash('sha256', random_bytes(32));

$updateStmt =$pdo->prepare("UPDATE `user` SET auth_token = :token WHERE user_id = :id");
$updateStmt->execute([
    ':token' => $authToken,
    ':id'    => $user['user_id']
]);

http_response_code(200);
echo json_encode([
    "message"    => "User successfully logged in.",
    "auth_token" => $authToken
]);
exit();