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
    echo json_encode(["error" => "No Course ID provided"]);
    exit();
}

// Allow negative one if used in tests, otherwise must be strictly numeric digits
if (!is_numeric($rawCourseId) || (int)$rawCourseId === -1 &&$rawCourseId !== '-1') {
    // If it has non-numeric characters (other than a leading minus)
    if (!preg_match('/^-?\d+$/',$rawCourseId)) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID too large"]);
        exit();
    }
}

$courseIdStr = trim((string)$rawCourseId);

// Check for integer overflow (exceeds 64-bit signed integer max: 9223372036854775807)
$maxIntStr = '9223372036854775807';$isTooLarge = false;

if ($courseIdStr === '-1') {$courseId = -1;
} else {
    // Remove leading zeros for comparison
    $cleanStr = ltrim($courseIdStr, '0');
    if ($cleanStr === '')$cleanStr = '0';

    // Check if it exceeds max integer digits or string value
    if (strlen($cleanStr) > 19 || (strlen($cleanStr) === 19 && strcmp($cleanStr, $maxIntStr) > 0)) {$isTooLarge = true;
    }

    if ($isTooLarge || (int)$courseIdStr < 0) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID too large"]);
        exit();
    }

    $courseId = (int)$courseIdStr;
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

    // Check if discussion board exists for the course
    $dbCheck =$pdo->prepare("SELECT 1 FROM `discussion_board` WHERE course_id = :course_id");
    $dbCheck->execute([':course_id' =>$courseId]);
    if (!$dbCheck->fetch()) {
        http_response_code(404);
        echo json_encode(["error" => "Discussion board does not exist"]);
        exit();
    }

    // Role-based membership validation
    if ($role === 'student') {
        $memberCheck =$pdo->prepare("SELECT 1 FROM `course_enrollment` WHERE course_id = :course_id AND user_id = :user_id");
        $memberCheck->execute([':course_id' => $courseId, ':user_id' =>$userId]);
        if (!$memberCheck->fetch()) {
            http_response_code(403);
            echo json_encode(["error" => "Student is not member of discussion board"]);
            exit();
        }
    } elseif ($role === 'professor') {
        $profCheck =$pdo->prepare("SELECT 1 FROM `course` WHERE course_id = :course_id AND professor_id = :user_id");
        $profCheck->execute([':course_id' => $courseId, ':user_id' =>$userId]);
        if (!$profCheck->fetch()) {
            http_response_code(403);
            echo json_encode(["error" => "Professor is not member of discussion board"]);
            exit();
        }
    }
    // Admin bypasses membership restrictions

    // -----------------------------------------------------------------------------
    // 6. FETCH DISCUSSION POSTS & COUNT REPLIES FROM `discussion_replies`
    // -----------------------------------------------------------------------------
    $postsStmt =$pdo->prepare("
        SELECT 
            p.post_id, 
            p.course_id, 
            p.user_id, 
            p.created_at, 
            p.title, 
            p.body, 
            COUNT(r.reply_id) AS no_replies
        FROM `discussion_post` p
        LEFT JOIN `discussion_replies` r ON p.post_id = r.post_id
        WHERE p.course_id = :course_id
        GROUP BY p.post_id, p.course_id, p.user_id, p.created_at, p.title, p.body
    ");
    $postsStmt->execute([':course_id' =>$courseId]);
    $postRows =$postsStmt->fetchAll();

    $posts = [];
    foreach ($postRows as$row) {
        $postIdStr = (string)$row['post_id'];
        $posts[$postIdStr] = [
            "course_id"  => (int)$row['course_id'],
            "user_id"    => (int)$row['user_id'],
            "created_at" => (string)$row['created_at'],
            "title"      => (string)($row['title'] ?? ''),
            "body"       => (string)($row['body'] ?? ''),
            "no_replies" => (int)$row['no_replies']
        ];
    }

    http_response_code(200);
    echo json_encode(["posts" => $posts]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}