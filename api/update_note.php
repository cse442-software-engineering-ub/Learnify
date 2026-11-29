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

// Optional fields: title, class_name, in_trash
$hasTitle = array_key_exists('title', $input);
$title = null;
if ($hasTitle) {
    if (!is_string($input['title']) || trim($input['title']) === '') {
        http_response_code(400);
        echo json_encode(["error" => "Required field 'title' cannot be empty"]);
        exit();
    }
    $title = $input['title'];
    if (mb_strlen($title, 'UTF-8') > 100) {
        http_response_code(400);
        echo json_encode(["error" => "Title exceeds maximum allowed length of 100 characters"]);
        exit();
    }
}

$hasClassName = array_key_exists('class_name', $input);
$className = null;
if ($hasClassName) {
    if ($input['class_name'] === null || (is_string($input['class_name']) && trim($input['class_name']) === '')) {
        $className = null;
    } elseif (is_string($input['class_name'])) {
        $className = $input['class_name'];
        if (mb_strlen($className, 'UTF-8') > 45) {
            http_response_code(400);
            echo json_encode(["error" => "Class name exceeds maximum allowed length of 45 characters"]);
            exit();
        }
    } else {
        http_response_code(400);
        echo json_encode(["error" => "Invalid 'class_name' value"]);
        exit();
    }
}

$hasInTrash = array_key_exists('in_trash', $input);
$inTrash = 0;
if ($hasInTrash) {
    $rawTrash = $input['in_trash'];
    if (is_bool($rawTrash)) {
        $inTrash = $rawTrash ? 1 : 0;
    } elseif (is_int($rawTrash) && ($rawTrash === 0 || $rawTrash === 1)) {
        $inTrash = $rawTrash;
    } elseif (is_string($rawTrash) && ($rawTrash === '0' || $rawTrash === '1')) {
        $inTrash = (int)$rawTrash;
    } else {
        http_response_code(400);
        echo json_encode(["error" => "Invalid 'in_trash' value; must be 0, 1, or boolean"]);
        exit();
    }
}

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

    // Fetch existing note and verify ownership
    $noteStmt = $pdo->prepare("
        SELECT `note_id`, `author_id`, `title`, `class_name`, `body`, `in_trash`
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

    // Build dynamic UPDATE across all schema columns while preserving existing values
    $setClauses = ["`body` = :body"];
    $params = [
        ':body'      => $body,
        ':note_id'   => $noteId,
        ':author_id' => $userId
    ];

    if ($hasTitle) {
        $setClauses[] = "`title` = :title";
        $params[':title'] = $title;
    }

    if ($hasClassName) {
        $setClauses[] = "`class_name` = :class_name";
        $params[':class_name'] = $className;
    }

    if ($hasInTrash) {
        $setClauses[] = "`in_trash` = :in_trash";
        $params[':in_trash'] = $inTrash;
    }

    $updateSql = "UPDATE `note` SET " . implode(', ', $setClauses) . " WHERE `note_id` = :note_id AND `author_id` = :author_id";
    $updateStmt = $pdo->prepare($updateSql);
    $updateStmt->execute($params);

    $response = [
        "message" => "Note updated successfully",
        "note_id" => $noteId,
        "body"    => $body
    ];

    if ($hasTitle) {
        $response["title"] = $title;
    }
    if ($hasClassName) {
        $response["class_name"] = $className;
    }
    if ($hasInTrash) {
        $response["in_trash"] = $inTrash;
    }

    http_response_code(200);
    echo json_encode($response, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    error_log("update_note.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}