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

if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only PATCH requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION
// -----------------------------------------------------------------------------

// Test 7 - User not authenticated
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
$rawCourseID = $_GET['course_id'] ?? null;

// Test 6 - Course ID not provided
if ($rawCourseID === null) {
    http_response_code(400);
    echo json_encode(["error" => "No Course ID provided"]);
    exit();
}

// Test 5 - Course ID too long
if (strlen($rawCourseID) > 19) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too large"]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$host    = 'localhost';
$dbname  = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';
$db_pass = '50635573';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $db_user,$db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);


    // Test 3 - Auth token not associated with user
    $getUser =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");
    $getUser->execute([":auth_token" => $authToken]);
    $user = $getUser->fetch();

    if (!$getUser) {
        http_response_code(400);
        echo json_encode(["error" => "Auth token not associated with user"]);
        exit();
    }

    $getCourseInfo =$pdo->prepare("SELECT * FROM course WHERE course_id = :course_id");
    $getCourseInfo->execute([":course_id" => $rawCourseID]);

    $courseInfo = $getCourseInfo->fetch();

    // Test 8 - Course ID not associated with course
    if (!$courseInfo) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID not associated with course"]);
        exit();
    }

    // Test 4 - User is not professor of course
    if ($user['role'] != "Professor" || $courseInfo['professor_id'] != $user['user_id']) {
        http_response_code(403);
        echo json_encode(["error" => "User is not professor of course"]);
        exit();
    }


    // Regenerate shared_invite_code

    $newInviteCode = hash('sha256', strval(rand()));
    $patchInviteCode = $pdo->prepare("UPDATE course SET shared_invite_code = :new_invite_code WHERE course_id = :course_id");
    $patchInviteCode->execute([":new_invite_code" => $newInviteCode, ":course_id" => $rawCourseID]);


    $getNewInviteCode = $pdo->prepare("SELECT shared_invite_code FROM course WHERE course_id = :course_id");
    $getNewInviteCode->execute([":course_id" => $rawCourseID]);
    $courseInfo = $getNewInviteCode->fetch();

    http_response_code(200);
    echo json_encode(["shared_invite_code" => $courseInfo['shared_invite_code']]);

    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed: " . $e->getMessage()]);
    exit();
}
