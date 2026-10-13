<?php
// Credit to Darren for Sections 1 & 2 -- Robin

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");

// Prevent MIME-sniffing
header("X-Content-Type-Options: nosniff");

// Additional recommended security headers for API endpoints
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// Start session securely for XSRF token handling
if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only DELETE requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;
//echo $query_string['email'];

// Extract parameters
//Input = {course_id, first_name, last_name, email}

$rawCourseID = $input['course_id'] ?? null;
$rawUserID = $input['user_id'] ?? null;

// $xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;

// -----------------------------------------------------------------------------
// 4. XSRF / CSRF PROTECTION CHECK
// -----------------------------------------------------------------------------
// Verify XSRF token against session token (if session exists/initialized)
//if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["message" => htmlspecialchars("Invalid or missing XSRF token.", ENT_QUOTES, 'UTF-8')]);
//    exit();
//}

// -----------------------------------------------------------------------------
// 5. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Check if course ID is a number
if (!ctype_digit($rawCourseID)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid Course ID']);
    exit();
}

// Check if User ID is a number
if (!ctype_digit($rawUserID)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid User ID']);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
// Test 8: Course ID Too Long
if ((strlen($rawCourseID) > 10 && $rawCourseID[0] != "-") || strlen($rawCourseID) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'Course ID too long']);
    exit();
}

// Test 9: User ID too long
if ((strlen($rawUserID) > 10 && $rawUserID[0] != "-") || strlen($rawUserID) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'User ID too long']);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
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
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true); // Need to stringify integer results to receive them as values
} catch (PDOException $e) {
    echo $e;
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

// Test 7: No auth token
$auth_token = $_COOKIE["auth_token"];
//echo "Auth token: " . $_COOKIE["auth_token"];
$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// Test 6: Unauthorized Course Deletion from Student
if ($user['role'] == "Student") {
    http_response_code(403);
    echo json_encode(["error" => "User not authorized"]);
    exit();
}

// Test 7: Unauthorized Registration Deletion (Professor)
if ($user['role'] == "Professor") {
    $get_professor_id_stmt = $pdo->prepare("SELECT professor_id FROM course WHERE course_id = :course_id;");
    $found = $get_professor_id_stmt->execute([":course_id" => $rawCourseID]);
    $professor_id_result = $get_professor_id_stmt->fetch();
    $professor_id = $professor_id_result["professor_id"];

    if ($professor_id != $user["user_id"]) {
        http_response_code(403);
        echo json_encode(["error" => "User not professor of course"]);
        exit();
    }
}

// -----------------------------------------------------------------------------
// 7. DELETE STUDENT REGISTRATION FROM DATABASE
// -----------------------------------------------------------------------------

// Test 4 - Verify that the deleted user exists
$deleted_user_stmt = $pdo->prepare("SELECT * FROM `user` WHERE user_id = :user_id");
$found = $deleted_user_stmt->execute([":user_id" => $rawUserID]);
$deleted_user = $deleted_user_stmt->fetch();

if ($deleted_user == null) {
    http_response_code(400);
    echo json_encode(["error" => "User does not exist"]);
    exit();
}

// Test 5 - Verify that the course exists
$get_course_stmt = $pdo->prepare("SELECT * FROM course WHERE course_id = :course_id");
$found = $get_course_stmt->execute([":course_id" => $rawCourseID]);
$course = $get_course_stmt->fetch();

if ($course == null) {
    http_response_code(400);
    echo json_encode(["error" => "Course does not exist"]);
    exit();
}

// Test 3 - See if the user is enrolled in this course
$get_course_enrollment_stmt = $pdo->prepare("SELECT * FROM course_enrollment WHERE user_id = :user_id AND course_id = :course_id");
$found = $get_course_enrollment_stmt->execute([":user_id" => $rawUserID, ":course_id" => $rawCourseID]);
$course_enrollment = $get_course_enrollment_stmt->fetch();

if ($course_enrollment == null) {
    http_response_code(400);
    echo json_encode(['error' => 'User not enrolled in course']);
    exit();
}

// Tests 1 & 2 - Successfully Delete Course Registration
else { // Everything looks good. Delete from database

    $delete_course_registration_stmt = $pdo->prepare("DELETE FROM course_enrollment WHERE user_id = :user_id AND course_id = :course_id");
    $found = $delete_course_registration_stmt->execute([":user_id" => $rawUserID, ":course_id" => $rawCourseID]);

    echo json_encode(['message' => 'User deleted from course registry']);
    exit();
}
?>