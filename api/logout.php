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
    echo json_encode(["error" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. RETRIEVE & VALIDATE AUTH TOKEN COOKIE
// -----------------------------------------------------------------------------
$authToken =$_COOKIE['auth_token'] ?? null;

// Test 3: User not logged in (Cookie is missing or empty)
if ($authToken === null || trim($authToken) === '') {
    // Ensure cookie is cleared on client just in case
    setcookie("auth_token", "", [
        'expires'  => time() - 3600,
        'path'     => '/',
        'domain'   => '',
        'secure'   => isset($_SERVER['HTTPS']) &&$_SERVER['HTTPS'] === 'on',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    http_response_code(401);
    echo json_encode(["error" => "User not logged in"]);
    exit();
}

// Test 4: Auth token too long (Standard SHA-256 hex string is 64 characters)
if (strlen($authToken) > 64) {
    // Clear cookie
    setcookie("auth_token", "", [
        'expires'  => time() - 3600,
        'path'     => '/',
        'domain'   => '',
        'secure'   => isset($_SERVER['HTTPS']) &&$_SERVER['HTTPS'] === 'on',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    http_response_code(400);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. DATABASE CONNECTION & TOKEN VERIFICATION / INVALIDATION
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

    // Check if auth_token exists in the database
    $stmt =$pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $stmt->execute([':token' =>$authToken]);
    $user =$stmt->fetch();

    // Test 2: Auth token not associated with user
    if (!$user) {
        setcookie("auth_token", "", [
            'expires'  => time() - 3600,
            'path'     => '/',
            'domain'   => '',
            'secure'   => isset($_SERVER['HTTPS']) &&$_SERVER['HTTPS'] === 'on',
            'httponly' => true,
            'samesite' => 'Lax'
        ]);

        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user"]);
        exit();
    }

    // Test 1: Successful Logout - Invalidate auth_token in database (set to NULL)
    $clearStmt =$pdo->prepare("UPDATE `user` SET auth_token = NULL WHERE user_id = :id");
    $clearStmt->execute([':id' =>$user['user_id']]);

    // Clear the auth_token cookie on the client side (expire in the past)
    setcookie("auth_token", "", [
        'expires'  => time() - 3600,
        'path'     => '/',
        'domain'   => '',
        'secure'   => isset($_SERVER['HTTPS']) &&$_SERVER['HTTPS'] === 'on',
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    // Destroy PHP session if active
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_unset();
        session_destroy();
    }

    http_response_code(200);
    echo json_encode(["message" => "Logged out successfully"]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered during logout.",
        "debug" => $e->getMessage()
    ]);
    exit();
}