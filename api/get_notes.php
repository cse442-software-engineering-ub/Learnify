<?php
// -----------------------------------------------------------------------------
// GET api/get_notes.php
// Returns every non-trashed note owned by the authenticated user, pinned first
// and newest first within each group.
// Unlike get_recent_notes.php there is no limit and bodies are returned in full.
// The owner is always taken from auth_token; any author_id parameter is ignored.
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & METHOD CHECK
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header("Allow: GET");
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION (Direct Header, Cookie, or raw Cookie header fallback)
// -----------------------------------------------------------------------------
$headers = function_exists('getallheaders') ? getallheaders() : [];

// A. Custom auth_token header
$authToken = $headers['auth_token'] ?? $headers['Auth_Token'] ?? $headers['AUTH_TOKEN'] ?? null;

// B. Native $_COOKIE
if (!$authToken && isset($_COOKIE['auth_token'])) {
    $authToken = $_COOKIE['auth_token'];
}

// C. Raw Cookie header
if (!$authToken && (isset($headers['Cookie']) || isset($headers['cookie']))) {
    $rawCookie = $headers['Cookie'] ?? $headers['cookie'];
    if (preg_match('/auth_token=([^;\s]+)/', $rawCookie, $matches)) {
        $authToken = $matches[1];
    }
}

if (!is_string($authToken) || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "Unauthorized access. Missing auth_token in headers."]);
    exit();
}

$authToken = trim($authToken);

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    = $dbHost ?? 'localhost';
$dbname  = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $db_user, $db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false
    ]);

    // Step A: Resolve the user from auth_token
    $userStmt = $pdo->prepare("
        SELECT user_id
        FROM `user`
        WHERE auth_token = :token AND auth_token IS NOT NULL AND auth_token != ''
        LIMIT 1
    ");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized access. Invalid or expired auth_token."]);
        exit();
    }

    $authorId = (int)$user['user_id'];

    // Step B: All of the user's active (non-trashed) notes, pinned first, newest first
    $notesStmt = $pdo->prepare("
        SELECT
            note_id,
            title,
            body,
            is_pinned
        FROM `note`
        WHERE author_id = :author_id AND in_trash = 0
        ORDER BY is_pinned DESC, note_id DESC
    ");
    $notesStmt->execute([':author_id' => $authorId]);
    $rawNotes = $notesStmt->fetchAll() ?: [];

    // Step C: Normalize types (int IDs, empty string instead of null, boolean is_pinned)
    $notes = [];
    foreach ($rawNotes as $row) {
        $notes[] = [
            "note_id"   => (int)$row['note_id'],
            "title"     => $row['title'] ?? '',
            "body"      => $row['body'] ?? '',
            "is_pinned" => (bool)(int)($row['is_pinned'] ?? 0)
        ];
    }

    // Step D: Respond under the "notes" key expected by the Notes page
    http_response_code(200);
    echo json_encode(["notes" => $notes], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    error_log("get_notes.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Database query failed."]);
    exit();
}