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

// Test 8 - Wrong Method
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'DELETE') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only DELETE requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

// Test 3 - No auth token
if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT AND VALIDATE INPUT
// -----------------------------------------------------------------------------

$courseID = $_GET['course_id'];

// Test 9 - Course ID not provided
if ($courseID === null) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID not provided"]);
    exit();
}

// Test 4 - Course ID too long
if (strlen($courseID) > 10) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too long"]);
    exit();
}

// Test 5 - Auth token too long
if (strlen($authToken) > 64) {
    http_response_code(400);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION VERIFICATION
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

try {
    // Test 2 - Course doesn't exist
    $getCourse = $pdo->prepare("SELECT * FROM course WHERE course_id = :course_id;");
    $getCourse->execute([":course_id" => $courseID]);
    $course = $getCourse->fetch();

    if (!$course) {
        http_response_code(404);
        echo json_encode(["error" => "Course does not exist"]);
        exit();
    }

    // Test 7 - Auth token invalid
    $userStmt = $pdo->prepare("SELECT * FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
        exit();
    }

    $userID = (int) $user['user_id'];

    // Test 6 - User not professor of course
    $professorID = (int) $course['professor_id'];

    if ($userID != $professorID && $user['role'] != "Admin") {
        http_response_code(403);
        echo json_encode(["error" => "User not professor of course"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. DATABASE DELETION
    // -----------------------------------------------------------------------------

    // Test 1 - Delete course successfully

    // Fetch all question IDs associated with this quiz
    $qStmt = $pdo->prepare("SELECT * FROM `discussion_post` WHERE course_id = :course_id");
    $qStmt->execute([':course_id' => $courseID]);
    $posts = $qStmt->fetchAll();

    if (!empty($posts)) {
        $postIds = array_column($posts, 'post_id');

        // Delete replies
        $inClause = implode(',', array_fill(0, count($postIds), '?'));
        $delReplies = $pdo->prepare("DELETE FROM discussion_replies WHERE post_id IN ($inClause)");
        $delReplies->execute($postIds);

        // Delete posts
        $delPosts = $pdo->prepare("DELETE FROM discussion_post WHERE course_id = ?");
        $delPosts->execute([$courseID]);
    }

    // Delete course enrollments
    $delEnrollments = $pdo->prepare("DELETE FROM course_enrollment WHERE course_id = ?");
    $delEnrollments->execute([$courseID]);


    // Delete board
    $delBoard = $pdo->prepare("DELETE FROM discussion_board WHERE course_id = ?");
    $delBoard->execute([$courseID]);

    // Delete course
    $delCourse = $pdo->prepare("DELETE FROM course WHERE course_id = ?");
    $delCourse->execute([$courseID]);

    // -----------------------------------------------------------------------------
// 7. SUCCESS RESPONSE
// -----------------------------------------------------------------------------

    http_response_code(200);
    echo json_encode([
        "message" => "Course deleted successfully",
    ]);
    exit();
} catch (Exception $e) {
    echo $e;
}