<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------

// Test 5 - Wrong method
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only GET requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;
$rawInviteCode = $input['shared_invite_code'] ?? null;

// -----------------------------------------------------------------------------
// 5. JSON PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Test 6 - Missing invite code
if ($rawInviteCode == null) {
    http_response_code(400);
    echo json_encode(["error" => "Invite code not provided"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------

// Test 3 - Invite code is too long
if (strlen($rawInviteCode) > 64) {
    http_response_code(400);
    echo json_encode(['error' => 'Invite code too long']);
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

try {
    // Test 2 - Invite code not associated with course
    $getCourse = $pdo->prepare("SELECT * FROM course WHERE shared_invite_code = :invite_code");
    $getCourse->execute([":invite_code" => $rawInviteCode]);
    $course = $getCourse->fetch();

    if (!$course) {
        http_response_code(200);
        echo json_encode(["is_valid" => false]);
        exit();
    }

    // Test 4 - SQL Injection test (is covered by PDO statements)

    // Invite code is valid. Get course and professor info for response
    $getProfessor = $pdo->prepare("SELECT * FROM `user_info` WHERE user_id = :professor_id");
    $getProfessor->execute([":professor_id" => $course['professor_id']]);
    $professor = $getProfessor->fetch();

    http_response_code(200);
    echo json_encode([
        "is_valid" => true,
        "professor_first" => $professor['first_name'],
        "professor_last" => $professor['last_name'],
        "course_code" => $course['code'],
        "course_name" => $course['name']
    ]);
}

catch (exception $e){
    echo $e;
}