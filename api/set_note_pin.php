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
if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only PATCH requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if (!is_string($authToken) || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. PARSE & VALIDATE JSON PAYLOAD
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid JSON payload"]);
    exit();
}

if (!isset($input['note_id']) || !is_numeric($input['note_id']) || (int)$input['note_id'] <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Required field 'note_id' is missing or invalid"]);
    exit();
}

if (!array_key_exists('is_pinned', $input)) {
    http_response_code(400);
    echo json_encode(["error" => "Required field 'is_pinned' is missing"]);
    exit();
}

$rawPinned = $input['is_pinned'];
if (is_bool($rawPinned)) {
    $isPinnedBool = $rawPinned;
} elseif (is_int($rawPinned) && ($rawPinned === 0 || $rawPinned === 1)) {
    $isPinnedBool = ($rawPinned === 1);
} elseif (is_string($rawPinned) && (strtolower($rawPinned) === 'true' || strtolower($rawPinned) === 'false' || $rawPinned === '0' || $rawPinned === '1')) {
    $lower = strtolower($rawPinned);
    $isPinnedBool = ($lower === 'true' || $lower === '1');
} else {
    http_response_code(400);
    echo json_encode(["error" => "Invalid 'is_pinned' value; expected boolean"]);
    exit();
}

$noteId = (int)$input['note_id'];
$isPinnedDb = $isPinnedBool ? 1 : 0;

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & QUERY EXECUTION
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

    // Authenticate user by auth_token
    $userStmt = $pdo->prepare("
        SELECT `user_id`
        FROM `user`
        WHERE `auth_token` = :token AND `auth_token` IS NOT NULL AND `auth_token` != ''
        LIMIT 1
    ");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // Fetch note and check ownership
    $noteStmt = $pdo->prepare("
        SELECT `note_id`, `author_id`
        FROM `note`
        WHERE `note_id` = :note_id
        LIMIT 1
    ");
    $noteStmt->execute([':note_id' => $noteId]);
    $note = $noteStmt->fetch();

    if (!$note) {
        http_response_code(404);
        echo json_encode(["error" => "Note not found"]);
        exit();
    }

    if ((int)$note['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized: you do not own this note"]);
        exit();
    }

    // Update is_pinned flag (0 or 1 in TINYINT(1))
    $updateStmt = $pdo->prepare("
        UPDATE `note`
        SET `is_pinned` = :is_pinned
        WHERE `note_id` = :note_id AND `author_id` = :author_id
    ");
    $updateStmt->execute([
        ':is_pinned' => $isPinnedDb,
        ':note_id'   => $noteId,
        ':author_id' => $userId
    ]);

    http_response_code(200);
    echo json_encode([
        "success"   => true,
        "note_id"   => $noteId,
        "is_pinned" => $isPinnedBool
    ]);
    exit();

} catch (PDOException $e) {
    error_log("set_note_pin.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}