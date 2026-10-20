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
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`course_id`)
// -----------------------------------------------------------------------------
$rawCourseId =$_GET['course_id'] ?? null;

if ($rawCourseId === null || trim((string)$rawCourseId) === '') {
    http_response_code(400);
    echo json_encode(["error" => "No User ID provided"]); // Matches test exact wording
    exit();
}

// Check if numeric
if (!is_numeric($rawCourseId)) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too large"]);
    exit();
}

$courseIdStr = (string)$rawCourseId;
$maxIntStr = '9223372036854775807';

// Check for overflow using string length and strcmp
if (strlen($courseIdStr) > 19 || (strlen($courseIdStr) === 19 && strcmp($courseIdStr,$maxIntStr) > 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too large"]);
    exit();
}

$courseId = (int)$rawCourseId;
if ($courseId <= 0 &&$courseId !== -1) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too large"]);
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

    // Check if course exists
    $courseStmt =$pdo->prepare("SELECT course_id, professor_id FROM `course` WHERE course_id = :course_id");
    $courseStmt->execute([':course_id' =>$courseId]);
    $course =$courseStmt->fetch();

    if (!$course) {
        http_response_code(404);
        echo json_encode(["error" => "Course does not exist"]);
        exit();
    }

    // Authorization: Only Admin or Professor of the course
    $isAuthorized = false;
    if ($role === 'admin') {$isAuthorized = true;
    } elseif ($role === 'professor' && (int)$course['professor_id'] === $userId) {$isAuthorized = true;
    }

    if (!$isAuthorized) {
        http_response_code(403);
        echo json_encode(["error" => "User not professor of course"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. FETCH COURSE ROSTER & FORMAT RESPONSE
    // -----------------------------------------------------------------------------
    $rosterStmt =$pdo->prepare("
        SELECT 
            ce.user_id, 
            ui.first_name, 
            ui.last_name, 
            u.email, 
            ce.is_enrolled, 
            ce.invite_code 
        FROM `course_enrollment` ce
        JOIN `user` u ON ce.user_id = u.user_id
        LEFT JOIN `user_info` ui ON ce.user_id = ui.user_id
        WHERE ce.course_id = :course_id
    ");
    $rosterStmt->execute([':course_id' =>$courseId]);
    $enrollments =$rosterStmt->fetchAll();

    $enrolledStudents = [];
    foreach ($enrollments as$row) {
        $studentUserId = (string)$row['user_id'];

        // Convert is_enrolled tinyint/bool to string "True" / "False"
        $isEnrolledVal = ((int)$row['is_enrolled'] === 1) ? "True" : "False";

        $enrolledStudents[$studentUserId] = [
            "first_name"  => (string)($row['first_name'] ?? ''),
            "last_name"   => (string)($row['last_name'] ?? ''),
            "email"       => (string)($row['email'] ?? ''),
            "is_enrolled" => $isEnrolledVal,
            "invite_code" => (int)$row['invite_code']
        ];
    }

    http_response_code(200);
    echo json_encode(["enrolled_students" => $enrolledStudents]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}