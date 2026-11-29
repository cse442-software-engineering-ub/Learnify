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

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION
// -----------------------------------------------------------------------------
// No authentication done; anyone can use this endpoint

/*$authToken = $_COOKIE['auth_token'] ?? null;
if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}*/

// -----------------------------------------------------------------------------
// 2. EXTRACT & CHECK INPUT
// -----------------------------------------------------------------------------
$rawCourseID = $_GET['course_id'] ?? null;

// Test 5 - Course ID not provided
if ($rawCourseID === null) {
    http_response_code(400);
    echo json_encode(["error" => "No Course ID provided"]);
    exit();
}

// Test 3 - Course ID too long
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


    $getCourseInfo =$pdo->prepare("SELECT * FROM course WHERE course_id = :course_id");
    $getCourseInfo->execute([":course_id" => $rawCourseID]);
    $courseInfo = $getCourseInfo->fetch();

    // Test 2 - Course ID not associated with course
    if (!$courseInfo) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID not associated with course"]);
        exit();
    }

    // Test 4 - No invite code found for course
    if (!$courseInfo['shared_invite_code']) {
        http_response_code(404);
        echo json_encode(["error" => "No invite code found"]);
        exit();
    }

    http_response_code(200);
    // {"shared_invite_code": "80a10ad97a20e2fd03d0ff0e2310fa1d71913fcb0184f723e6f157b8566fa66d"}
    echo json_encode(["shared_invite_code" => $courseInfo['shared_invite_code']]);

    exit();


} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed: " . $e->getMessage()]);
    exit();
}
