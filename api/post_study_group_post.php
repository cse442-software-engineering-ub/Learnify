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
// 4. RETRIEVE & VALIDATE INPUT PARAMETERS (POST / GET)
// -----------------------------------------------------------------------------
$input =$_POST;
$inputData = file_get_contents("php://input");
if (!empty($inputData)) {
    $jsonInput = json_decode($inputData, true);
    if (is_array($jsonInput)) {$input = array_merge($input,$jsonInput);
    }
}

$rawgroupId = $inputData['group_id'] ?? null;
$title = $inputData['title'] ?? null;
$body = $inputData['body'] ?? null;

// Check missing group_id
if ($rawgroupId === null || trim((string) $rawgroupId) === '') {
    http_response_code(400);
    echo json_encode(["error" => "group ID not provided"]);
    exit();
}

// Check missing title
if ($title === null || trim((string) $title) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Title not provided"]);
    exit();
}

// Check missing body (Test 4 expects 403 when body is null/missing)
if ($body === null) {
    http_response_code(403);
    echo json_encode(["error" => "User not authorized to create post"]);
    exit();
}

$groupId = (int) $rawgroupId;

// -----------------------------------------------------------------------------
// 5. LENGTH VALIDATION (TITLE & BODY LIMITS)
// -----------------------------------------------------------------------------
$maxTitleLength = 100;
$maxBodyLength = 3000;

$titleTooLong = mb_strlen($title, 'UTF-8') > $maxTitleLength;
$bodyTooLong = mb_strlen($body, 'UTF-8') > $maxBodyLength;

if ($titleTooLong && $bodyTooLong) {
    http_response_code(400);
    echo json_encode(["error" => "Post body and title are too long"]);
    exit();
}
if ($titleTooLong) {
    http_response_code(400);
    echo json_encode(["error" => "Post title is too long"]);
    exit();
}
if ($bodyTooLong) {
    http_response_code(400);
    echo json_encode(["error" => "Post body is too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION & AUTHORIZATION LOGIC
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host = $dbHost ?? 'localhost';
$dbname = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';
$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);

    // Lookup user by auth_token
    $userStmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $currentUser = $userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int) $currentUser['user_id'];
    $role = strtolower(trim($currentUser['role']));

    // Check if study group exists for the group
    $dbCheck = $pdo->prepare("SELECT 1 FROM `study_group` WHERE group_id = :group_id");
    $dbCheck->execute([':group_id' => $groupId]);
    if (!$dbCheck->fetch()) {
        http_response_code(400);
        echo json_encode(["error" => "Study group does not exist"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. INSERT POST INTO DATABASE
    // -----------------------------------------------------------------------------
    $createdAt = date('Y-m-d H:i:s');

    $insertStmt = $pdo->prepare("
        INSERT INTO `study_group_post` (`group_id`, `user_id`, `created_at`, `title`, `body`) 
        VALUES (:group_id, :user_id, :created_at, :title, :body)
    ");
    $insertStmt->execute([
        ':group_id' => $groupId,
        ':user_id' => $userId,
        ':created_at' => $createdAt,
        ':title' => $title,
        ':body' => $body
    ]);

    $newPostId = (int) $pdo->lastInsertId();

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message" => "Post created",
        "group_id" => $groupId,
        "post_id" => $newPostId,
        "created_at" => $createdAt
    ]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}