<?php
// Credit to Darren for Sections 1 & 2 -- Robin
// NOTE: No test for email being invalid. This is implied by test 3. If the email is invalid and 
// they were registered properly, an account shouldn't exist for their email.

// Credit to the developers of PHPMailer for the PHP Mailer code. Their repository is located at: https://github.com/PHPMailer/PHPMailer
// PHPMailer is licensed under GNU Lesser General Public License v2.1

//Import PHPMailer classes into the global namespace
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
require '../vendor/autoload.php';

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
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;
//echo $query_string['email'];

// Extract parameters
//Input = {course_id, first_name, last_name, email}

/* "name": "Intermediate SQL"
"code": "CSE 305"
"professor_id": 1000
"description": null*/

$rawCourseName = $input['name'] ?? null;
$rawCode = $input['code'] ?? null;
$rawProfessorID = $input['professor_id'] ?? null;
$rawDescription = $input['description'] ?? null;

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

// Test 13: Missing params
if ($rawCourseName == null || $rawCode == null || $rawProfessorID == null || $rawDescription == null) {
    http_response_code(400);
    echo json_encode(["error" => "Missing fields"]);
    exit();
}

// Test 14: Invalid params (professor)
if ($rawCourseName == "null" || trim($rawCourseName) == '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid name"]);
    exit();
}

if ($rawCode == "null" || trim($rawCode) == '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid code"]);
    exit();
}

if ($rawProfessorID == "null" || trim($rawProfessorID) == '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid professor ID"]);
    exit();
}

if (!ctype_digit($rawProfessorID)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid professor ID"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------

// Test 9 - Course name too long
if (mb_strlen($rawCourseName, 'UTF-8') > 45) {
    http_response_code(400);
    echo json_encode(['error' => 'Course name too large']);
    exit();
}

// Test 10 - Course code too long
if (mb_strlen($rawCode, 'UTF-8') > 10) {
    http_response_code(400);
    echo json_encode(['error' => 'Course code too large']);
    exit();
}

// Test 11 - Description too long
if (mb_strlen($rawDescription, 'UTF-8') > 100) {
    http_response_code(400);
    echo json_encode(['error' => 'Description too large']);
    exit();
}

// Test 12 - Professor ID too long
if ((strlen($rawProfessorID) > 10 && $rawProfessorID[0] != "-") || strlen($rawProfessorID) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'Professor ID too large']);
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

// Test 5: No auth token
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

// Test 4: Attempt to Create Discussion Page (Student)
if ($user['role'] == "Student") {
    http_response_code(403);
    echo json_encode(["error" => "User not authorized"]);
    exit();
}

// Tests 6-7: Professor_ID must be associated with professor

$stmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE user_id = :professor_id");
$found = $stmt->execute([':professor_id' => $rawProfessorID]);
$assignedProfessor = $stmt->fetch();

if ($assignedProfessor['role'] != 'Professor') {
    http_response_code(403);
    echo json_encode(['error' => 'User ID not associated with Professor']);
    exit();
}

if ($assignedProfessor['user_id'] != $user['user_id'] && $user['role'] != 'Admin') {
    http_response_code(403);
    echo json_encode(['error' => 'Professor ID not associated with Authentication Token']);
    exit();
}

// -----------------------------------------------------------------------------
// 7. CREATE DISCUSSION PAGE
// -----------------------------------------------------------------------------
//$stmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE user_id = :professor_id");

$stmt = $pdo->prepare("INSERT INTO course VALUES (0, :course_name, :course_code, :professor_id, NULL);");
$inserted = $stmt->execute([
    ':course_name' => $rawCourseName,
    ':course_code' => $rawCode,
    ':professor_id' => $rawProfessorID
]);

$stmt = $pdo->prepare("SELECT MAX(course_id) FROM course WHERE `name` = :course_name AND code = :course_code AND professor_id = :professor_id");
$inserted = $stmt->execute([
    ':course_name' => $rawCourseName,
    ':course_code' => $rawCode,
    ':professor_id' => $rawProfessorID
]);

$course_id = $stmt->fetch();
$course_id = $course_id['MAX(course_id)'];

if ($rawDescription == "null") {
    $stmt = $pdo->prepare("INSERT INTO discussion_board VALUES (:course_id, null);");
    $inserted = $stmt->execute([
        ':course_id' => $course_id
    ]);
}


else {
    $stmt = $pdo->prepare("INSERT INTO discussion_board VALUES (:course_id, :description);");
    $inserted = $stmt->execute([
        ':course_id' => $course_id,
        ':description' => $rawDescription
    ]);
}

http_response_code(200);
echo json_encode([
    "message" => "Course created",
    "course_id" => intval($course_id),
]);

?>
