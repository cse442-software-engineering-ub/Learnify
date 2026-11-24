<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");

// Prevent MIME-sniffing
header("X-Content-Type-Options: nosniff");

// Additional recommended security headers for API endpoints
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------

// Test 8 - Wrong method
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$inviteCode = $_COOKIE["shared_invite_code"];

// -----------------------------------------------------------------------------
// 5. CHECK HEADERS
// -----------------------------------------------------------------------------

// Test 6 - No invite code provided
if (!$inviteCode) {
    http_response_code(400);
    echo json_encode(["error" => "No invite code provided"]);
    exit();

}

// Test 4 - Invite code too long
if (strlen($inviteCode) > 64) {
    http_response_code(400);
    echo json_encode(["error" => "Invite code is too long"]);
    exit();
}


// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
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
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true); // Need to stringify integer results to receive them as values
} catch (PDOException $e) {
    echo $e;
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}


try {
    // -----------------------------------------------------------------------------
    // 7. VERIFY AUTHENTICATION & AUTHORIZATION
    // -----------------------------------------------------------------------------

    $auth_token = $_COOKIE["auth_token"];
    $stmt = $pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

    $found = $stmt->execute([':auth_token' => $auth_token]);
    $user = $stmt->fetch();

    // Test 10 - Auth token too long
    if (strlen($auth_token) > 64) {
        http_response_code(400);
        echo json_encode(["error" => "Auth token is too long"]);
        exit();
    }

    // Test 5 - No auth token provided
    if (!$auth_token) {
        http_response_code(401);
        echo json_encode(["error" => "No auth token provided"]);
        exit();
    }

    // Test 9 - Auth token not associated with user
    if ($user == null) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
        exit();
    }

    $rawUserID = $user['user_id'];

    // Test 3 - Invite code not in DB

    $getCourse = $pdo->prepare("SELECT * FROM course WHERE shared_invite_code = :invite_code");
    $getCourse->execute([":invite_code" => $inviteCode]);
    $course = $getCourse->fetch();

    if (!$course) {
        http_response_code(404);
        echo json_encode(["error" => "Invite code invalid"]);
        exit();
    }

    // Test 10 - Attempt to join as professor
    // Professors shouldn't be able to join courses since they are not able to view courses they're not professors of
    // Thus, they shouldn't be able to join as a professor 
    if ($user['role'] == 'Professor') {
        http_response_code(400);
        echo json_encode(["error" => "Professors cannot join courses"]);
        exit();
    }


    // -----------------------------------------------------------------------------
    // 7. JOIN DISCUSSION BOARD
    // -----------------------------------------------------------------------------

    // Test 7 - SQL injection is covered by PDO statements

    // Test 1 - Successful registration
    $getCourseEnrollment = $pdo->prepare("SELECT * FROM course_enrollment WHERE course_id = :course_id and user_id = :user_id");
    $getCourseEnrollment->execute([":course_id" => $course['course_id'], ":user_id" => $rawUserID]);
    $courseEnrollment = $getCourseEnrollment->fetch();

    if (!$courseEnrollment) {
        // Generate random invite code because of old join method
        $inviteCode = strval(rand());

        $joinCourse = $pdo->prepare("INSERT INTO course_enrollment VALUES (:course_id, :user_id, :is_enrolled, :invite_code);");
        $joinCourse->execute([
            ":course_id" => $course['course_id'],
            ":user_id" => $rawUserID,
            ":is_enrolled" => 1,
            ":invite_code" => $inviteCode
            ]);
    } else {
        // Test 2 - User already registered -- don't touch anything, pretend like 
        // it's their first time since there's no reason to overcomplicate it
    }

    http_response_code(200);
    echo json_encode([
        "message" => "Joined course successfully",
    ]);

} catch (exception $e) { // Need this because Postman doesn't print error messages normally. Yay :-)
    echo $e;
}
?>