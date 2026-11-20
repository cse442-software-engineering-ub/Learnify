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
// 4. PARSE JSON REQUEST BODY & VALIDATE FIELDS
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true);

if (!is_array($inputData) || !isset($inputData['title']) || trim($inputData['title']) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Required field 'title' cannot be empty"]);
    exit();
}

$rawTitle  = $inputData['title'];
$body      = $inputData['body'] ?? '';
$className = $inputData['class_name'] ?? null; // Optional class name if provided

// -----------------------------------------------------------------------------
// 5. SANITIZE TITLE & CHECK FIELD LENGTH CONSTRAINTS (Overload Prevention)
// -----------------------------------------------------------------------------
// Relax the strict regex strip to only trim excessive whitespace or unwanted control characters
$cleanTitle = trim($rawTitle);
$cleanTitle = preg_replace('/\s+/', ' ', $cleanTitle); // Normalize spaces

if ($cleanTitle === '') {
    http_response_code(400);
    echo json_encode(["error" => "Required field 'title' cannot be empty"]);
    exit();
}

// Enforce schema character limits (title: 100, class_name: 45, body: 4000)
if (mb_strlen($cleanTitle, 'UTF-8') > 100) {
    http_response_code(400);
    echo json_encode(["error" => "Title exceeds maximum allowed length of 100 characters"]);
    exit();
}

if ($className !== null && mb_strlen($className, 'UTF-8') > 45) {
    http_response_code(400);
    echo json_encode(["error" => "Class name exceeds maximum allowed length of 45 characters"]);
    exit();
}

if (mb_strlen($body, 'UTF-8') > 4000) {
    http_response_code(400);
    echo json_encode(["error" => "Body exceeds maximum allowed length of 4000 characters"]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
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

    // -----------------------------------------------------------------------------
    // 7. INSERT NOTE INTO DATABASE (`note` table with `author_id` and `in_trash`)
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        INSERT INTO `note` (author_id, title, class_name, body, in_trash) 
        VALUES (:author_id, :title, :class_name, :body, 0)
    ");
    $stmt->execute([
        ':author_id'  => $userId,
        ':title'      => $cleanTitle,
        ':class_name' => $className,
        ':body'       => $body
    ]);

    $noteId = (int)$pdo->lastInsertId();

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(201);
    echo json_encode([
        "message"    => "Note created successfully",
        "note_id"    => $noteId,
        "title"      => $cleanTitle,
        "class_name" => $className,
        "body"       => $body
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}
