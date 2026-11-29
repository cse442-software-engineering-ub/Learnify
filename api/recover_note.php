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
// 2. REQUEST METHOD CHECK (Accept PUT or POST for testing flexibility)
// -----------------------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'PUT' && $method !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Use PUT or POST."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

// Fallback: check Authorization header if cookie isn't populated
if (!$authToken && isset($_SERVER['HTTP_AUTHORIZATION'])) {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
    if (preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
        $authToken = $matches[1];
    }
}

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated (No auth_token cookie found)"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT NOTE ID FROM QUERY PARAMETER
// -----------------------------------------------------------------------------
$noteId = isset($_GET['note_id']) ? (int)$_GET['note_id'] : 0;

if ($noteId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Note ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONFIGURATION & CONNECTION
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

    // -----------------------------------------------------------------------------
    // 6. VERIFY AUTH TOKEN & FETCH USER
    // -----------------------------------------------------------------------------
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode([
            "error" => "User not authenticated (Token not found in database)",
            "debug_token_received" => $authToken
        ]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // -----------------------------------------------------------------------------
    // 7. CHECK NOTE EXISTENCE & OWNERSHIP
    // -----------------------------------------------------------------------------
    $noteStmt = $pdo->prepare("SELECT note_id, author_id, in_trash FROM `note` WHERE note_id = :note_id");
    $noteStmt->execute([':note_id' => $noteId]);
    $note = $noteStmt->fetch();

    if (!$note) {
        http_response_code(404);
        echo json_encode(["error" => "Note not found", "note_id" => $noteId]);
        exit();
    }

    if ((int)$note['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode([
            "error" => "Unauthorized: you do not own this note",
            "token_user_id" => $userId,
            "note_author_id" => (int)$note['author_id']
        ]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 8. EXECUTE RECOVERY (SET in_trash = 0)
    // -----------------------------------------------------------------------------
    $updateStmt = $pdo->prepare("
        UPDATE `note` 
        SET in_trash = 0 
        WHERE note_id = :note_id AND author_id = :user_id
    ");
    $updateStmt->execute([
        ':note_id' => $noteId,
        ':user_id' => $userId
    ]);

    // -----------------------------------------------------------------------------
    // 9. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message" => "Note recovered successfully.",
        "note_id" => $noteId
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([x
        "error" => "Database operation failed",
        "debug" => $e->getMessage()
    ]);
    exit();
}