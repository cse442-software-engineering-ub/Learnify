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
// 3. DATABASE CONNECTION (db_config.php mapping)
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';

if (!file_exists($configFile)) {
    http_response_code(500);
    echo json_encode(["error" => "db_config.php missing."]);
    exit();
}

require_once $configFile;

// Map configuration variables with legacy fallback defaults
$host   = $dbHost ?? $host ?? 'localhost';
$dbname = $dbName ?? $dbname ?? 'cse442_2026_fall_team_t_db';
$user   = $dbUser ?? $db_user ?? 'jianhuid';
$pass   = $dbPass ?? $db_pass ?? '50635573';

// Construct DSN using the resolved host and dbname
$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    // Primary connection using resolved credentials
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    try {
        // Fallback for local XAMPP environment if primary connection fails
        $localDsn = "mysql:host=127.0.0.1;dbname=$dbname;charset=utf8mb4";
        $pdo = new PDO($localDsn, 'root', '', $options);
    } catch (PDOException $fallbackException) {
        http_response_code(500);
        echo json_encode(["error" => "Database connection failed."]);
        exit();
    }
}

// -----------------------------------------------------------------------------
// 4. VERIFY AUTHENTICATED USER
// -----------------------------------------------------------------------------
try {
    $authStmt =$pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token");
    $authStmt->execute([':token' =>$authToken]);
    $authenticatedUser =$authStmt->fetch(PDO::FETCH_ASSOC);

    // CRITICAL FIX: Explicit check for false / null / empty
    if ($authenticatedUser === false || empty($authenticatedUser)) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized access. Invalid or expired auth_token."]);
        exit(); // Halt execution immediately so it never proceeds to course lookup
    }

    $userId = (int)$authenticatedUser['user_id'];

    // -------------------------------------------------------------------------
    // 5. FETCH ACCEPTED ENROLLMENTS AND THE PROFESSOR'S OWN COURSES
    // -------------------------------------------------------------------------
    $coursesStmt =$pdo->prepare("
        SELECT 
            c.course_id,
            c.name,
            c.code,
            c.professor_id
        FROM `course` c
        WHERE (:is_professor = 1 AND c.professor_id = :professor_id)
            OR EXISTS (
                SELECT 1
                FROM `course_enrollment` ce
                WHERE ce.course_id = c.course_id
                    AND ce.user_id = :user_id
                    AND ce.is_enrolled = 1
            )
        ORDER BY c.course_id ASC
    ");
    $coursesStmt->execute([
        ':is_professor' => $authenticatedUser['role'] === 'Professor' ? 1 : 0,
        ':professor_id' => $userId,
        ':user_id' => $userId
    ]);
    $rawCourses =$coursesStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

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
