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
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA (Handles JSON and Form-Data)
// -----------------------------------------------------------------------------
$input =$_POST;
$rawInput = file_get_contents("php://input");
if (!empty($rawInput)) {
    $jsonInput = json_decode($rawInput, true);
    if (is_array($jsonInput)) {$input = array_merge($input,$jsonInput);
    }
}

$rawEmail      =$input['email'] ?? null;
$rawPassword   =$input['password'] ?? null;
$rawRememberMe = $input['remember_me'] ?? $input['remember'] ?? false;

// Convert remember_me input to strict boolean
$rememberMe = filter_var($rawRememberMe, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
if ($rememberMe === null) {
    $rememberMe = ($rawRememberMe === '1' || $rawRememberMe === 'true' ||$rawRememberMe === 'on');
}

// rename commit message
// -----------------------------------------------------------------------------
// 4. INPUT VALIDATION
// -----------------------------------------------------------------------------
if ($rawEmail === null ||  trim($rawEmail) === '') {
    http_response_code(400);
    echo json_encode(["message" => "An email must be provided."]);
    exit();
}

if ($rawPassword === null ||  trim($rawPassword) === '') {
    http_response_code(400);
    echo json_encode(["message" => "A password must be provided."]);
    exit();
}

$email    = trim($rawEmail);
$password =$rawPassword;

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["message" => "The provided email format is invalid."]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHENTICATION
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
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false
    ]);

    // Query User by Email (including auth_token for verification check)
    $stmt =$pdo->prepare("SELECT user_id, password, auth_token FROM `user` WHERE email = :email");
    $stmt->execute([':email' =>$email]);
    $user =$stmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["message" => "Invalid email or login credentials."]);
        exit();
    }

    // Verify Bcrypt Password Hash
    if (!password_verify($password,$user['password'])) {
        http_response_code(401);
        echo json_encode(["message" => "Invalid password or login credentials."]);
        exit();
    }

    // Unverified Account Check (auth_token IS NULL or empty)
    if ($user['auth_token'] === null || trim($user['auth_token']) === '') {
        http_response_code(403);
        echo json_encode(["message" => "Your email has not been verified. Please verify your email before logging in."]);
        exit();
    }

    // Generate Token and Update User
    $authToken = hash('sha256', random_bytes(32));

    $updateStmt =$pdo->prepare("UPDATE `user` SET auth_token = :token WHERE user_id = :id");
    $updateStmt->execute([
        ':token' => $authToken,
        ':id'    => $user['user_id']
    ]);

    // Set cookie expiration: 1 month (30 days) if remember_me is true, 0 (session-only) otherwise
    $cookieLifetime =$rememberMe ? (time() + (30 * 24 * 60 * 60)) : 0;

    setcookie("auth_token", $authToken, [
        'expires'  => $cookieLifetime,
        'path'     => '/',
        'domain'   => '',
        'secure'   => isset($_SERVER['HTTPS']) &&$_SERVER['HTTPS'] === 'on',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    http_response_code(200);
    echo json_encode([
        "message"     => "User successfully logged in.",
        "auth_token"  => $authToken,
        "remember_me" => $rememberMe
    ]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "message" => "Database error encountered.",
        "debug"   => $e->getMessage()
    ]);
    exit();
}
