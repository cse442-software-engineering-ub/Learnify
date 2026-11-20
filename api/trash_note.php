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
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT NOTE ID
// -----------------------------------------------------------------------------
$noteId = null;

if (isset($_GET['note_id'])) {
    $noteId = (int)$_GET['note_id'];
} else {
    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (preg_match('/\/notes\/(\d+)\/trash/', $uri, $matches)) {
        $noteId = (int)$matches[1];
    }
}

if ($noteId === null || $noteId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Note ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & CONFIGURATION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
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

    // Verify user authentication via auth_token
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // Check if the note exists and retrieve ownership (using 'author_id' matching the quiz table convention)
    $noteStmt = $pdo->prepare("SELECT note_id, author_id, in_trash FROM `note` WHERE note_id = :note_id");
    $noteStmt->execute([':note_id' => $noteId]);
    $note = $noteStmt->fetch();

    if (!$note) {
        http_response_code(404);
        echo json_encode(["error" => "Note not found"]);
        exit();
    }

    // AUTHORIZATION CHECK: Ensure the authenticated user owns this note
    if ((int)$note['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized: you do not own this note"]);
        exit();
    }

    if ((int)$note['in_trash'] !== 0) {
        http_response_code(404);
        echo json_encode(["error" => "Note not found"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. UPDATE NOTE STATUS (MOVE TO TRASH)
    // -----------------------------------------------------------------------------
    $updateStmt = $pdo->prepare("
        UPDATE `note` 
        SET in_trash = 1 
        WHERE note_id = :note_id AND author_id = :user_id AND in_trash = 0
    ");
    $updateStmt->execute([
        ':note_id' => $noteId,
        ':user_id' => $userId
    ]);

    // Another request may have moved or deleted the note after the lookup.
    if ($updateStmt->rowCount() === 0) {
        http_response_code(404);
        echo json_encode(["error" => "Note not found"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message"    => "Note moved to trash.",
        "note_id"    => $noteId,
        "in_trash" => 1
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}
