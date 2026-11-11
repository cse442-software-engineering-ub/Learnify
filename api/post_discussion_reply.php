<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & METHOD CHECK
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

// Test 12: Reject unsupported HTTP method
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION
// -----------------------------------------------------------------------------

//Test 5: Reject a reply without authentication
$authToken = $_COOKIE['auth_token'] ?? null;
if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// Test 2 - Auth token too long
if (strlen($authToken) > 64) {
    http_response_code(400);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. EXTRACT & CHECK INPUT
// -----------------------------------------------------------------------------


$rawBody = $_GET['body'] ?? null;
$rawPostID = $_GET['post_id'] ?? null;

// Test 3: Reject an empty reply
if ($rawBody == "") {
    http_response_code(400);
    echo json_encode(["error" => "Reply cannot be empty"]);
    exit();
}

// Test 11: Reject a Null reply
if ($rawBody === null) {
    http_response_code(400);
    echo json_encode(["error" => "Reply body not provided"]);
    exit();
}

// Test 4: Reject an only-spaces reply
if (trim($rawBody) == "") {
    http_response_code(400);
    echo json_encode(["error" => "Reply cannot be only spaces"]);
    exit();
}

// Test 10: Reject a reply with a missing discussion post ID
if (!$rawPostID) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID not provided"]);
    exit();
}

// Test 13 - Body too long (> 3000 chars)
if (strlen($rawBody) > 3000) {
    http_response_code(400);
    echo json_encode(["error" => "Reply too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$host = 'localhost';
$dbname = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';
$db_pass = '50635573';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed: " . $e->getMessage()]);
    exit();
}

try {

    // Test 6: Reject a reply using an invalid authentication token
    $getUser = $pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");
    $getUser->execute([":auth_token" => $authToken]);
    $user = $getUser->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
        exit();
    }

    // Test 9: Reject a reply to a nonexistent discussion post
    $getPost = $pdo->prepare("SELECT * FROM discussion_post WHERE post_id = :post_id");
    $getPost->execute([":post_id" => $rawPostID]);
    $post = $getPost->fetch();

    $courseId = $post['course_id'];

    $role = $user['role'];
    $userId = $user['user_id'];
    if ($role == 'Student') {

        $memberCheck = $pdo->prepare("SELECT * FROM `course_enrollment` WHERE course_id = :course_id AND user_id = :user_id");
        $memberCheck->execute([':course_id' => $courseId, ':user_id' => $userId]);
        $member = $memberCheck->fetch();

        // Test 7: Reject a reply from a student who has not joined the course yet
        if ($member && !$member['is_enrolled']) {
            http_response_code(403);
            echo json_encode(["error" => "User has not joined course yet"]);
            exit();
        }

        // Test 8: Reject a reply from a student who is not enrolled in the course
        if (!$member) {
            http_response_code(403);
            echo json_encode(["error" => "User is not enrolled in course"]);
            exit();
        }

    }

    if ($role === 'Professor') {
        $profCheck = $pdo->prepare("SELECT 1 FROM `course` WHERE course_id = :course_id AND professor_id = :user_id");
        $profCheck->execute([':course_id' => $courseId, ':user_id' => $userId]);

        // Test 8: Reject a reply from a professor who is not the professor of the course
        if (!$profCheck->fetch()) {
            http_response_code(403);
            echo json_encode(["error" => "User is not professor of course"]);
            exit();
        }
    }

    // Test 9: Reject a reply to a nonexistent discussion post
    if (!$post) {
        http_response_code(404);
        echo json_encode(["error" => "Discussion post does not exist"]);
        exit();
    }

    // Test 1: Successfully create a reply as a student
    // Test 2: Successfully create a reply as a professor
    $createdAt = date('Y-m-d H:i:s');
    $createReply = $pdo->prepare("INSERT INTO discussion_replies VALUES (NULL, :post_id, :user_id, :created_at, :body)");
    $createReply->execute([
        ":post_id" => $rawPostID,
        ":user_id" => $user['user_id'],
        ":created_at" => $createdAt,
        ":body" => $rawBody
    ]);


    http_response_code(200);
    echo json_encode(["message" => "Reply created successfully"]);

    exit();
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}