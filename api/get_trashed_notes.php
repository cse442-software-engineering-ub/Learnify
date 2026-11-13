<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & SESSION
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");
header('Access-Control-Allow-Origin: *');

if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONFIGURATION & CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
} else {
    http_response_code(500);
    echo json_encode(["error" => "Configuration file missing"]);
    exit();
}

$host    = $dbHost ?? 'localhost';
$dbname  = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false
    ]);

    // Verify user authentication via auth_token and retrieve user_id
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // -----------------------------------------------------------------------------
    // 4. FETCH TRASHED NOTES WITH EXACT FRONTEND ALIASES
    // -----------------------------------------------------------------------------
    $stmt = $pdo->prepare("
        SELECT 
            note_id AS id, 
            title, 
            body AS content, 
            class_name, 
            in_trash 
        FROM `note` 
        WHERE author_id = :user_id AND in_trash = 1 
        ORDER BY note_id DESC
    ");
    $stmt->execute([':user_id' => $userId]);
    $notes = $stmt->fetchAll();

    // Ensure numeric types for id and in_trash for strict frontend schema validation
    foreach ($notes as &$note) {
        $note['id']       = (int)$note['id'];
        $note['in_trash'] = (int)$note['in_trash'];
    }
    unset($note);

    // -----------------------------------------------------------------------------
    // 5. SUCCESS RESPONSE (JSON ARRAY)
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode($notes, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'error' => 'Database operation failed',
        'debug' => $e->getMessage()
    ]);
    exit();
}