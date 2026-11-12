<?php
// Credit to Darren for Sections 1 & 2 -- Robin
// NOTE: No test for email being invalid. This is implied by test 3. If the email is invalid and 
// they were registered properly, an account shouldn't exist for their email.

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

$rawGroupName = $input['name'] ?? null;
$rawMaxMembers = $input['max_members'] ?? null;
$rawDescription = $input['description'] ?? '';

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

// Missing params
if ($rawGroupName === null || $rawGroupName === '') {
    http_response_code(400);
    echo json_encode(["error" => "Group name not provided"]);
    exit();
}

if ($rawMaxMembers === null || $rawMaxMembers === '') {
    http_response_code(400);
    echo json_encode(["error" => "Max members not provided"]);
    exit();
}

if (!is_string($rawDescription)) {
    http_response_code(400);
    echo json_encode(["error" => "Description is invalid"]);
    exit();
}

// Invalid params
if (!is_string($rawGroupName) || trim($rawGroupName) === '' || $rawGroupName === "null") {
    http_response_code(400);
    echo json_encode(["error" => "Group name is required"]);
    exit();
}

if ($rawMaxMembers === "null") {
    http_response_code(400);
    echo json_encode(["error" => "Max members is required"]);
    exit();
}

if (!is_string($rawMaxMembers) || !ctype_digit($rawMaxMembers)) {
    http_response_code(400);
    echo json_encode(["error" => "Max members is invalid"]);
    exit();
}

$rawGroupName = trim($rawGroupName);
$rawDescription = trim($rawDescription);

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------

// Group name too long
if (strlen($rawGroupName) > 100) {
    http_response_code(400);
    echo json_encode(['error' => 'Group name too long']);
    exit();
}

// User ID too long
// Max members too long
if ((strlen($rawMaxMembers) > 10 && $rawMaxMembers[0] != "-") || strlen($rawMaxMembers) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'Max members too long']);
    exit();
}

// Description
if (strlen($rawDescription) > 150) {
    http_response_code(400);
    echo json_encode(['error' => 'Description too long']);
    exit();
}

$maxMembers = (int)$rawMaxMembers;
if ($maxMembers < 2 || $maxMembers > 100) {
    http_response_code(400);
    echo json_encode(["error" => "Group size must be a whole number between 2 and 100."]);
    exit();
}

$auth_token = $_COOKIE["auth_token"] ?? null;
if (!is_string($auth_token) || trim($auth_token) === '' || strlen($auth_token) > 64) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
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
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

try {
    $stmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :auth_token");
    $stmt->execute([':auth_token' => $auth_token]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    // Names are display labels; different groups may use the same name.
    // Save the group and creator together so a failure cannot leave an empty group.
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("INSERT INTO `study_group` (`name`, `description`, `max_members`) VALUES (:group_name, :descript, :max_members)");
    $stmt->execute([':group_name' => $rawGroupName, ':descript' => $rawDescription, ':max_members' => $maxMembers]);
    $newGroupID = (int)$pdo->lastInsertId();

    // The creator is already a member and admin. Invite codes stay NULL until
    // the admin generates a shared code through generate_invite_code.php.
    $stmt = $pdo->prepare("INSERT INTO `study_group_membership` (`group_id`, `user_id`, `is_member`, `is_admin`, `invite_code`) VALUES (:group_id, :user_id, 1, 1, NULL)");
    $stmt->execute([':group_id' => $newGroupID, ':user_id' => $user['user_id']]);
    $pdo->commit();

    http_response_code(200);
    echo json_encode([
        "message" => "Study group created",
        "group_id" => $newGroupID,
    ]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Study group creation failed: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(["error" => "Study group creation failed. Please try again."]);
}
?>
