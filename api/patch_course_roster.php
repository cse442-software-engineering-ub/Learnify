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
if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only PATCH requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. RETRIEVE & VALIDATE AUTH TOKEN COOKIE
// -----------------------------------------------------------------------------
$authToken =$_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authorized"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. PARSE & VALIDATE REQUEST PARAMETERS INLINE
// -----------------------------------------------------------------------------
$inputParams =$_GET;
if (empty($inputParams)) {
    parse_str(file_get_contents('php://input'), $bodyParams);
    //var_dump(array_keys($bodyParams));
    $bodyParams = array_keys($bodyParams)[0];

    $bodyParams = json_decode($bodyParams, true);

    $inputParams = (!empty($bodyParams) ? $bodyParams :$_POST);
}

$rawCourseId   =$inputParams['course_id'] ?? null;
$rawUserId     =$inputParams['user_id'] ?? null;
$isEnrolled    =$inputParams['is_enrolled'] ?? null;
$rawInviteCode =$inputParams['invite_code'] ?? null;

$courseId        = null;
$userId          = null;
$inviteCodeParam = null;
$maxIntStr       = '9223372036854775807';

// --- Inline course_id validation ---
if ($rawCourseId !== null && trim((string)$rawCourseId) !== '') {
    if (!is_numeric($rawCourseId)) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID too large"]);
        exit();
    }
    $idStr = (string)$rawCourseId;
    if (strlen($idStr) > 19 || (strlen($idStr) === 19 && strcmp($idStr,$maxIntStr) > 0)) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID too large"]);
        exit();
    }
    $val = (int)$rawCourseId;
    if ($val <= 0 &&$val !== -1) {
        http_response_code(400);
        echo json_encode(["error" => "Course ID too large"]);
        exit();
    }
    $courseId =$val;
}

// --- Inline user_id validation ---
if ($rawUserId !== null && trim((string)$rawUserId) !== '') {
    if (!is_numeric($rawUserId)) {
        http_response_code(400);
        echo json_encode(["error" => "User ID too large"]);
        exit();
    }
    $idStr = (string)$rawUserId;
    if (strlen($idStr) > 19 || (strlen($idStr) === 19 && strcmp($idStr,$maxIntStr) > 0)) {
        http_response_code(400);
        echo json_encode(["error" => "User ID too large"]);
        exit();
    }
    $val = (int)$rawUserId;
    if ($val <= 0 &&$val !== -1) {
        http_response_code(400);
        echo json_encode(["error" => "User ID too large"]);
        exit();
    }
    $userId =$val;
}

// --- Inline invite_code validation ---
if ($rawInviteCode !== null && trim((string)$rawInviteCode) !== '') {
    if (!is_numeric($rawInviteCode)) {
        http_response_code(400);
        echo json_encode(["error" => "Invite code too large"]);
        exit();
    }
    $idStr = (string)$rawInviteCode;
    if (strlen($idStr) > 19 || (strlen($idStr) === 19 && strcmp($idStr,$maxIntStr) > 0)) {
        http_response_code(400);
        echo json_encode(["error" => "Invite code too large"]);
        exit();
    }
    $val = (int)$rawInviteCode;
    if ($val < 0) {
        http_response_code(400);
        echo json_encode(["error" => "Invite code too large"]);
        exit();
    }
    $inviteCodeParam =$val;
}

// Missing Field Validation (Test 11 & 12)
if ($courseId === null ||$userId === null) {
    http_response_code(400);
    echo json_encode(["error" => "Missing Required Information"]);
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

    // Lookup current user by auth_token
    $userStmt =$pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' =>$authToken]);
    $currentUser =$userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authorized"]);
        exit();
    }

    $currentUserId = (int)$currentUser['user_id'];
    $role = strtolower(trim($currentUser['role']));

    // 1. Check if course exists first (Test 13)
    $courseStmt =$pdo->prepare("SELECT 1 FROM `course` WHERE course_id = :course_id");
    $courseStmt->execute([':course_id' =>$courseId]);
    if (!$courseStmt->fetch()) {
        http_response_code(400);
        echo json_encode(["error" => "Course does not exist"]);
        exit();
    }

    // 2. Check role authorization (Admin or Professor of the course)
    $isAuthorized = false;
    if ($role === 'admin') {$isAuthorized = true;
    } elseif ($role === 'professor') {
        $profCheck =$pdo->prepare("SELECT 1 FROM `course` WHERE course_id = :course_id AND professor_id = :user_id");
        $profCheck->execute([':course_id' => $courseId, ':user_id' =>$currentUserId]);
        if ($profCheck->fetch()) {$isAuthorized = true;
        }
    }

    if (!$isAuthorized) {
        http_response_code(403);
        echo json_encode(["error" => "User not authorized"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. ENTITY EXISTENCE & ROSTER VALIDATION
    // -----------------------------------------------------------------------------
    // Check if target user exists
    $targetUserStmt =$pdo->prepare("SELECT 1 FROM `user` WHERE user_id = :user_id");
    $targetUserStmt->execute([':user_id' =>$userId]);
    if (!$targetUserStmt->fetch()) {
        http_response_code(400);
        echo json_encode(["error" => "User does not exist"]);
        exit();
    }

    // Check if student is in course roster
    $rosterCheck =$pdo->prepare("SELECT is_enrolled, invite_code FROM `course_enrollment` WHERE course_id = :course_id AND user_id = :user_id");
    $rosterCheck->execute([':course_id' => $courseId, ':user_id' =>$userId]);
    $enrollmentRecord =$rosterCheck->fetch();

    if (!$enrollmentRecord) {
        http_response_code(400);
        echo json_encode(["error" => "Student not enrolled in course"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. PERFORM UPDATE
    // -----------------------------------------------------------------------------
    $newInviteCode = random_int(0, 2147483647);

    if ($isEnrolled !== null) {
        $isEnrolledStr = (strtolower((string)$isEnrolled) === 'true' || $isEnrolled === '1' ||$isEnrolled === true) ? "True" : "False";
        $isEnrolledInt = ($isEnrolledStr === "True") ? 1 : 0;

        $updateStmt =$pdo->prepare("UPDATE `course_enrollment` SET is_enrolled = :is_enrolled, invite_code = :invite_code WHERE course_id = :course_id AND user_id = :user_id");
        $updateStmt->execute([
            ':is_enrolled' => $isEnrolledInt,
            ':invite_code' => $newInviteCode,
            ':course_id'   => $courseId,
            ':user_id'     => $userId
        ]);

        http_response_code(200);
        echo json_encode([
            "message"     => "Course enrollment set",
            "course_id"   => $courseId,
            "user_id"     => $userId,
            "is_enrolled" => $isEnrolledStr,
            "invite_code" => $newInviteCode
        ]);
        exit();

    } else {
        $updateStmt =$pdo->prepare("UPDATE `course_enrollment` SET invite_code = :invite_code WHERE course_id = :course_id AND user_id = :user_id");
        $updateStmt->execute([
            ':invite_code' => $newInviteCode,
            ':course_id'   => $courseId,
            ':user_id'     => $userId
        ]);

        http_response_code(200);
        echo json_encode([
            "message"     => "Course code regenerated",
            "course_id"   => $courseId,
            "user_id"     => $userId,
            "invite_code" => $newInviteCode
        ]);
        exit();
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}