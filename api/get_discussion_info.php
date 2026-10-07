<?php
header("Content-Type: application/json");

// Database credentials
$host    = 'localhost';$dbname  = 'cse442_2026_fall_team_t_db';
$db_user = 'jianhuid';$db_pass = '50635573';
$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";


try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed"]);
    exit();
}

// Ensure access to global PDO instance
global $pdo;
if (!isset($pdo) && isset($GLOBALS['pdo'])) {
    $pdo =$GLOBALS['pdo'];
}

// 1. Authentication Check (Test 6)
if (!isset($_COOKIE['auth_token']) || empty($_COOKIE['auth_token'])) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

$auth_token =$_COOKIE['auth_token'];

// Fetch user by auth_token
$stmt =$pdo->prepare("SELECT user_id, role FROM user WHERE auth_token = ?");
$stmt->execute([$auth_token]);
$user =$stmt->fetch(PDO_FETCH_ASSOC);

if (!$user) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

$user_id = (int)$user['user_id'];
$user_role =$user['role'];

// 2. Validate GET Query Parameters (Test 8)
if (!isset($_GET['course_id']) || $_GET['course_id'] === '') {
    http_response_code(404);
    echo json_encode(["error" => "No Course ID provided"]);
    exit();
}

$raw_course_id =$_GET['course_id'];

// 3. Validate Course ID Bounds (Test 7)
// Checks if the string exceeds standard PHP max integer limit or string length
if (is_numeric($raw_course_id) && strlen((string)$raw_course_id) > 10) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too large"]);
    exit();
}

$course_id = filter_var($raw_course_id, FILTER_VALIDATE_INT);

// 4. Validate Discussion Board / Course Existence (Test 9)
if ($course_id === false || $course_id <= 0) {
    http_response_code(404);
    echo json_encode(["error" => "Discussion Board does not exist"]);
    exit();
}

// Fetch Course and Professor Details
$course_sql = "
    SELECT 
        c.course_id,
        c.name AS `course name`,
        c.code AS `course code`,
        db.description AS `description`,
        c.professor_id AS `professor_user_id`,
        ui.first_name AS `professor_first`,
        ui.last_name AS `professor_last`
    FROM course c
    LEFT JOIN discussion_board db ON c.course_id = db.course_id
    LEFT JOIN user_info ui ON c.professor_id = ui.user_id
    WHERE c.course_id = ?
";
$stmt = $pdo->prepare($course_sql);
$stmt->execute([$course_id]);
$course =$stmt->fetch(PDO_FETCH_ASSOC);

if (!$course) {
    http_response_code(404);
    echo json_encode(["error" => "Discussion Board does not exist"]);
    exit();
}

// 5. Authorization Checks (Tests 2, 3, 4, 5)
$is_admin = ($user_role === 'Admin');$is_course_professor = ($course['professor_user_id'] ==$user_id);

// Check if user is enrolled in course as student
$enrollment_stmt = $pdo->prepare("SELECT 1 FROM course_enrollment WHERE course_id = ? AND user_id = ?");
$enrollment_stmt->execute([$course_id, $user_id]);
$is_enrolled = (bool)$enrollment_stmt->fetchColumn();

// Authorization Logic Matrix
if ($user_role === 'Student') {
    if (!$is_enrolled) {
        http_response_code(403);
        echo json_encode(["error" => "User not enrolled in course or professor of course"]);
        exit();
    }
} elseif ($user_role === 'Professor') {
    if (!$is_course_professor && !$is_enrolled) {
        http_response_code(403);
        echo json_encode(["error" => "User not professor of course"]);
        exit();
    }
} elseif (!$is_admin && !$is_enrolled && !$is_course_professor) {
    http_response_code(403);
    echo json_encode(["error" => "Access denied"]);
    exit();
}

// 6. Return Discussion Page Info (Tests 1, 4, 5)
http_response_code(200);
echo json_encode([
    "course name"        => $course['course name'],
    "course code"        => $course['course code'],
    "professor_user_id"  => (int)$course['professor_user_id'],
    "professor_first"    => $course['professor_first'],
    "professor_last"     => $course['professor_last']
]);
exit();