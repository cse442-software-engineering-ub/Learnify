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
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. RETRIEVE & VALIDATE AUTH TOKEN COOKIE
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`post_id`)
// -----------------------------------------------------------------------------
$rawPostID = $_GET['post_id'] ?? null;

if ($rawPostID === null || trim((string) $rawPostID) === '') {
    http_response_code(400);
    echo json_encode(["error" => "No Post ID provided"]);
    exit();
}

if (!is_numeric($rawPostID)) {
    http_response_code(400);
    echo json_encode(["error" => "Post does not exist"]);
    exit();
}

if (strlen($rawPostID) > 19) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID too large"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION LOGIC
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

    // Check if discussion board exists for the course
    $get_post_info = $pdo->prepare("SELECT * FROM discussion_post WHERE post_id = :post_id");
    $get_post_info->execute([':post_id' => $rawPostID]);
    $post_info = $get_post_info->fetch();

    // Check if post exists
    if (!$post_info) {
        http_response_code(403);
        echo json_encode(["error" => "Post does not exist"]);
        exit();
    }

    $courseId = $post_info['course_id'];

    // Role-based membership validation
    if ($role === 'student') {
        $memberCheck = $pdo->prepare("SELECT * FROM `course_enrollment` WHERE course_id = :course_id AND user_id = :user_id");
        $memberCheck->execute([':course_id' => $courseId, ':user_id' => $userId]);
        if (!$memberCheck->fetch()) {
            http_response_code(403);
            echo json_encode(["error" => "Student is not member of discussion board"]);
            exit();
        }
    } elseif ($role === 'professor') {
        $profCheck = $pdo->prepare("SELECT * FROM `course` WHERE course_id = :course_id AND professor_id = :user_id");
        $profCheck->execute([':course_id' => $courseId, ':user_id' => $userId]);
        if (!$profCheck->fetch()) {
            http_response_code(403);
            echo json_encode(["error" => "Professor is not member of discussion board"]);
            exit();
        }
    }
    // Admin bypasses membership restrictions

    // -----------------------------------------------------------------------------
    // 6. FETCH DISCUSSION REPLIES
    // -----------------------------------------------------------------------------

    $get_discussion_replies = $pdo->prepare("SELECT * FROM discussion_replies WHERE post_id = :post_id");
    $get_discussion_replies->execute([":post_id" => $rawPostID]);
    $discussion_replies = $get_discussion_replies->fetchAll(PDO::FETCH_ASSOC);


    $response_array = [];
    $replies = [];
    foreach ($discussion_replies as $reply) {
        $replies[(string) $reply['reply_id']] = [
            "post_id" => $reply['post_id'], 
            "user_id" => $reply['user_id'],
            "created_at" => $reply['created_at'],
            "body" => $reply['body']
        ];
    }
    $response_array = ["replies" => (object) $replies];
    $response = json_encode($response_array);
    
    http_response_code(200);
    echo $response;

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}