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
$authToken =$_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`post_id`)
// -----------------------------------------------------------------------------
$rawPostId =$_GET['post_id'] ?? null;

if ($rawPostId === null || trim((string)$rawPostId) === '') {
    http_response_code(400);
    echo json_encode(["error" => "No Post ID provided"]);
    exit();
}

// Check if it's numeric
if (!is_numeric($rawPostId)) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID is non-numeric."]);
    exit();
}

$postIdStr = (string)$rawPostId;
$maxIntStr = '9223372036854775807'; // PHP PHP_INT_MAX on 64-bit

// Check for overflow using standard string length and strcmp (No bcmath required)
if (strlen($postIdStr) > 19 || (strlen($postIdStr) === 19 && strcmp($postIdStr,$maxIntStr) > 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID too large"]);
    exit();
}

$postId = (int)$rawPostId;
if ($postId <= 0 &&$postId !== -1) {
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

$host    =$dbHost ?? 'localhost';
$dbname  =$dbName ?? 'cse442_2026_fall_team_t_db';
$db_user =$dbUser ?? 'jianhuid';
$db_pass =$dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false
    ]);

    // Lookup user by auth_token
    $userStmt =$pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' =>$authToken]);
    $currentUser =$userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$currentUser['user_id'];
    $role   = strtolower(trim($currentUser['role']));

    // Query the requested discussion post along with its course_id
    $postStmt =$pdo->prepare("SELECT post_id, course_id, user_id, created_at, title, body FROM `discussion_post` WHERE post_id = :post_id");
    $postStmt->execute([':post_id' =>$postId]);
    $post =$postStmt->fetch();

    // Test 6: Post Not Found (-1 or non-existent ID)
    if (!$post) {
        http_response_code(404);
        echo json_encode(["error" => "Post not found"]);
        exit();
    }

    $courseId = (int)$post['course_id'];$isAuthorized = false;

    // Authorization Rules: Admin, Professor of the course, or Enrolled Student
    if ($role === 'admin') {$isAuthorized = true;
    } elseif ($role === 'professor') {
        $profStmt =$pdo->prepare("SELECT 1 FROM `course` WHERE course_id = :course_id AND professor_id = :user_id");
        $profStmt->execute([':course_id' => $courseId, ':user_id' =>$userId]);
        if ($profStmt->fetch()) {$isAuthorized = true;
        }
    } else {
        $enrollStmt =$pdo->prepare("SELECT 1 FROM `course_enrollment` WHERE course_id = :course_id AND user_id = :user_id");
        $enrollStmt->execute([':course_id' => $courseId, ':user_id' =>$userId]);
        if ($enrollStmt->fetch()) {$isAuthorized = true;
        }
    }

    // Tests 4 & 5: User not authorized
    if (!$isAuthorized) {
        http_response_code(403);
        echo json_encode(["error" => "User not authorized"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. SUCCESS RESPONSE FORMATTING
    // Expected Format: "post" : {post_id : {course_id, user_id, created_at, title, body}}
    // -----------------------------------------------------------------------------
    $formattedPost = [
        (int)$post['post_id'] => [
            (int)$post['course_id'],
            (int)$post['user_id'],
            (string)$post['created_at'],
            (string)$post['title'],
            (string)$post['body']
        ]
    ];

    http_response_code(200);
    echo json_encode(["post" => $formattedPost]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}