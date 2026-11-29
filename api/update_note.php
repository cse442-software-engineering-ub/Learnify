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

if (!array_key_exists('body', $input) || $input['body'] === null || !is_string($input['body'])) {
    http_response_code(400);
    echo json_encode(["error" => "Required field 'body' cannot be empty"]);
    exit();
}

$noteId = (int)$input['note_id'];
$body = $input['body'];

if (mb_strlen($body, 'UTF-8') > 4000) {
    http_response_code(400);
    echo json_encode(["error" => "Body exceeds maximum allowed length of 4000 characters"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION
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
        SELECT `note_id`, `user_id`
        FROM `notes`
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

    if ((int)$note['user_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized: you do not own this note"]);
        exit();
    }

    // Update note body while preserving raw text and markdown syntax
    $updateStmt = $pdo->prepare("
        UPDATE `notes`
        SET `body` = :body
        WHERE `note_id` = :note_id AND `user_id` = :user_id
    ");
    $updateStmt->execute([
        ':body'    => $body,
        ':note_id' => $noteId,
        ':user_id' => $userId
    ]);

    http_response_code(200);
    echo json_encode([
        "message" => "Note updated successfully",
        "note_id" => $noteId,
        "body"    => $body
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    error_log("update_note.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}