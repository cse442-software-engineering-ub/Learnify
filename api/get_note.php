<?php
// 1. Security Headers
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    header("Access-Control-Allow-Origin: " . $origin);
    header("Access-Control-Allow-Credentials: true");
    header("Vary: Origin");
}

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

    // 3. Authenticate user via auth_token cookie
    $authToken = $_COOKIE['auth_token'] ?? null;

    if (!is_string($authToken) || trim($authToken) === '') {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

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

    // 4. Single-note lookup (?id=...) vs. user notes list
    if (isset($_GET['id']) && $_GET['id'] !== '') {
        $noteId = (int)$_GET['id'];
        if ($noteId <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Invalid note ID"]);
            exit();
        }

        $stmt = $pdo->prepare("
            SELECT
                `note_id` AS `id`,
                `author_id`,
                `title`,
                `class_name`,
                `body` AS `content`,
                `in_trash`,
                `is_pinned`
            FROM `note`
            WHERE `note_id` = :note_id AND `in_trash` = 0
            LIMIT 1
        ");
        $stmt->execute([':note_id' => $noteId]);
        $note = $stmt->fetch();

        if (!$note) {
            http_response_code(404);
            echo json_encode(['error' => 'Note not found']);
            exit();
        }

        if ((int)$note['author_id'] !== $userId) {
            http_response_code(403);
            echo json_encode(['error' => 'Unauthorized: you do not own this note']);
            exit();
        }

        $note['id']        = (string)$note['id'];
        $note['author_id'] = (int)$note['author_id'];
        $note['in_trash']  = (bool)(int)$note['in_trash'];
        $note['is_pinned'] = (bool)(int)$note['is_pinned'];

        http_response_code(200);
        echo json_encode($note, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit();
    }

    // List all active notes owned by the authenticated user, pinned first
    $stmt = $pdo->prepare("
        SELECT
            `note_id` AS `id`,
            `author_id`,
            `title`,
            `class_name`,
            `body` AS `content`,
            `in_trash`,
            `is_pinned`
        FROM `note`
        WHERE `author_id` = :author_id AND `in_trash` = 0
        ORDER BY `is_pinned` DESC, `note_id` DESC
    ");
    $stmt->execute([':author_id' => $userId]);
    $notes = $stmt->fetchAll();

    foreach ($notes as &$row) {
        $row['id']        = (string)$row['id'];
        $row['author_id'] = (int)$row['author_id'];
        $row['in_trash']  = (bool)(int)$row['in_trash'];
        $row['is_pinned'] = (bool)(int)$row['is_pinned'];
    }
    unset($row);

    http_response_code(200);
    echo json_encode($notes, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

} catch (PDOException $e) {
    error_log("get_notes.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'error' => 'Database operation failed'
    ]);
}