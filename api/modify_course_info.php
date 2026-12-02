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

// Test 14 - Wrong Method
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'PATCH') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only PATCH requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

// Test 9 - No auth token
if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT AND VALIDATE INPUT
// -----------------------------------------------------------------------------

$courseID = $_GET['course_id'];
$field = $_GET['field'];
$newInfo = $_GET['new_info'];

// Test 15 - Missing fields
if ($courseID === null) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID not provided"]);
    exit();
}

if ($field === null) {
    http_response_code(400);
    echo json_encode(["error" => "Field not provided"]);
    exit();
}

if ($newInfo === null && $field != "description") {
    http_response_code(400);
    echo json_encode(["error" => "New info not provided"]);
    exit();
}

// Test 10 - Course ID too long
if (strlen($courseID) > 10) {
    http_response_code(400);
    echo json_encode(["error" => "Course ID too long"]);
    exit();
}

// Test 11 - Auth token too long
if (strlen($authToken) > 64) {
    http_response_code(400);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}


// Test 7 - Long course fields
if ($field == "code" && mb_strlen($newInfo, 'UTF-8') > 10) {
    http_response_code(400);
    echo json_encode(["error" => "Course code too long"]);
    exit();
}

if ($field == "name" && mb_strlen($newInfo, 'UTF-8') > 45) {
    http_response_code(400);
    echo json_encode(["error" => "Course name too long"]);
    exit();
}

if ($field == "description" && mb_strlen($newInfo, 'UTF-8') > 100) {
    http_response_code(400);
    echo json_encode(["error" => "Course description too long"]);
    exit();
}

// Test 4 - Empty course code
if ($field == "code" && ($newInfo === null || strlen(trim($newInfo)) == 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Course code cannot be empty"]);
    exit();
}

// Test 5 - Empty course name
if ($field == "name" && ($newInfo === null || strlen(trim($newInfo)) == 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Course name cannot be empty"]);
    exit();
}

// Test 6 - Empty course description
if ($field == "description" && ($newInfo === null || strlen(trim($newInfo)) == 0)) {
    $newInfo = null;    
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION VERIFICATION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host = $dbHost ?? 'localhost';
$dbname = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';
$dsn = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}

try {

    // Test 8 - Course doesn't exist
    $getCourse = $pdo->prepare("SELECT * FROM course WHERE course_id = :course_id;");
    $getCourse->execute([":course_id" => $courseID]);
    $course = $getCourse->fetch();

    if (!$course) {
        http_response_code(404);
        echo json_encode(["error" => "Course does not exist"]);
        exit();
    }

    // Test 13 - Auth token invalid
    $userStmt = $pdo->prepare("SELECT * FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
        exit();
    }

    $userID = (int) $user['user_id'];

    // Test 12 - User not professor of course
    $professorID = (int) $course['professor_id'];

    if ($userID != $professorID && $user['role' != 'Admin']) {
        http_response_code(403);
        echo json_encode(["error" => "User not professor of course"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. MODIFY COURSE INFO & SUCCESS RESPONSE
    // -----------------------------------------------------------------------------

    $getBoard = $pdo->prepare("SELECT * FROM discussion_board WHERE course_id = :course_id;");
    $getBoard->execute([":course_id" => $courseID]);
    $discussionBoard = $getBoard->fetch();

    $previousCode = $course['code'];
    $previousName = $course['name'];
    $previousDescription = $discussionBoard['description'];

    // Test 1 - Modify course code successfully
    if ($field == "code") {
        $newCode = $newInfo;
        $modifyCode = $pdo->prepare("UPDATE course SET code = :newCode WHERE course_id = :courseID;");
        $modifyCode->execute([":newCode" => $newCode, ":courseID" => $courseID]);

        http_response_code(200);
        echo json_encode([
            "message" => "Course info modified successfully",
            "previous_code" => $previousCode,
            "new_code" => $newCode
        ]);
        exit();
    }

    // Test 2 - Modify course name successfully
    elseif ($field == "name") {
        $newName = $newInfo;
        $modifyName = $pdo->prepare("UPDATE course SET `name` = :new_name WHERE course_id = :courseID;");
        $modifyName->execute([":new_name" => $newName, ":courseID" => $courseID]);

        http_response_code(200);
        echo json_encode([
            "message" => "Course info modified successfully",
            "previous_name" => $previousName,
            "new_name" => $newName
        ]);
        exit();
    }

    // Test 3 - Modify course description successfully
    elseif ($field == "description") {
        $newDescription = $newInfo;
        $newCode = $newInfo;
        $modifyDescription = $pdo->prepare("UPDATE discussion_board SET `description` = :newDescription WHERE course_id = :courseID;");
        $modifyDescription->execute([":newDescription" => $newDescription, ":courseID" => $courseID]);

        if ($newDescription == "") {
            $newDescription = null;
        }

        http_response_code(200);
        echo json_encode([
            "message" => "Course info modified successfully",
            "previous_description" => $previousDescription,
            "new_description" => $newDescription
        ]);
        exit();
    }

    else { // Test 16 - Invalid field value
        http_response_code(400);
        echo json_encode([
            "error" => "Invalid field value",
        ]);
        exit();
    }


} catch (Exception $e) {
    echo $e;
    http_response_code(500);
    exit();
}
