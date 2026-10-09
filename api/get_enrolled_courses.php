<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS & METHOD CHECK
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 2. AUTHENTICATION (Header, Native Cookie, or Raw Cookie Parsing)
// -----------------------------------------------------------------------------
$headers = getallheaders();

// A. Direct header extraction (handles case variations)
$authToken =$headers['auth_token'] ?? $headers['Auth_Token'] ?? $headers['AUTH_TOKEN'] ?? null;

// B. Native $_COOKIE fallback
if (!$authToken && isset($_COOKIE['auth_token'])) {
    $authToken =$_COOKIE['auth_token'];
}

// C. Raw Cookie string fallback (handles custom cookie headers / proxies)
if (!$authToken && (isset($headers['Cookie']) || isset($headers['cookie']))) {$rawCookie = $headers['Cookie'] ?? $headers['cookie'];
    if (preg_match('/auth_token=([^;\s]+)/', $rawCookie,$matches)) {
        $authToken =$matches[1];
    }
}

if (!$authToken || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "Unauthorized access. Missing auth_token in headers or cookies."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. DATABASE CONNECTION (Via db_config.php)
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';

if (!file_exists($configFile)) {
    http_response_code(500);
    echo json_encode(["error" => "db_config.php missing."]);
    exit();
}

require_once $configFile;

try {
    $pdo = getDbConnection();

    // -------------------------------------------------------------------------
    // 4. VERIFY AUTHENTICATED USER
    // -------------------------------------------------------------------------
    $authStmt =$pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $authStmt->execute([':token' =>$authToken]);
    $authenticatedUser =$authStmt->fetch();

    if (!$authenticatedUser) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized access. Invalid or expired auth_token."]);
        exit();
    }

    $userId = (int)$authenticatedUser['user_id'];

    // -------------------------------------------------------------------------
    // 5. FETCH ENROLLED COURSES (ce.is_enrolled = 1 ONLY)
    // -------------------------------------------------------------------------
    $coursesStmt =$pdo->prepare("
        SELECT 
            c.course_id,
            c.name,
            c.code,
            c.professor_id
        FROM `course_enrollment` ce
        JOIN `course` c ON ce.course_id = c.course_id
        WHERE ce.user_id = :user_id AND ce.is_enrolled = 1
        ORDER BY c.course_id ASC
    ");
    $coursesStmt->execute([':user_id' =>$userId]);
    $rawCourses =$coursesStmt->fetchAll() ?: [];

    // Format course output to match schema and strict task test key types
    $formattedCourses = [];
    foreach ($rawCourses as $row) {$formattedCourses[] = [
        "course_id"    => (int)$row['course_id'],
        "name"         => (string)$row['name'],
        "code"         => (string)$row['code'],
        "professor_id" => $row['professor_id'] !== null ? (int)$row['professor_id'] : null
    ];
    }

    // -------------------------------------------------------------------------
    // 6. RETURN RESPONSE
    // -------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "course_enrollment" => $formattedCourses
    ]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database query failed."]);
    exit();
}