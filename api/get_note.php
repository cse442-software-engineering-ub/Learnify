<?php
// 1. Security Headers
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");
header('Access-Control-Allow-Origin: *');

// 2. Safe Path Inclusion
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

    // Optional: support dynamic note ID via query parameter safely, defaulting to 1
    $noteId = isset($_GET['id']) ? (int)$_GET['id'] : 1;

    // Use correct table (`note`) and columns matching your schema (`body`)
    $stmt = $pdo->prepare(
        'SELECT note_id AS id, author_id, title, body AS content FROM `note` WHERE note_id = ? AND in_trash = 0 LIMIT 1'
    );
    $stmt->execute([$noteId]);

    $note = $stmt->fetch();

    if ($note) {
        // Normalize types so the response shape is stable across MySQL drivers
        $note['id']        = (string)$note['id'];
        $note['author_id'] = (int)$note['author_id'];

        http_response_code(200);
        echo json_encode($note, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'Note not found']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'error' => 'Database operation failed',
        'debug' => $e->getMessage() // Remove or restrict in production
    ]);
}