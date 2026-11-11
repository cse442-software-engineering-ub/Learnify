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
$rawDescription = $input['description'] ?? null;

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
if ($rawGroupName == null) {
    http_response_code(400);
    echo json_encode(["error" => "Group name not provided"]);
    exit();
}

if ($rawMaxMembers == null) {
    http_response_code(400);
    echo json_encode(["error" => "Max members not provided"]);
    exit();
}

if ($rawDescription == null) {
    http_response_code(400);
    echo json_encode(["error" => "Description not provided"]);
    exit();
}

// Invalid params
if ($rawGroupName == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Group name is required"]);
    exit();
}

if ($rawMaxMembers == "null") {
    http_response_code(400);
    echo json_encode(["error" => "Max members is required"]);
    exit();
}

if (!ctype_digit($rawMaxMembers)) {
    http_response_code(400);
    echo json_encode(["error" => "Max members is invalid"]);
}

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

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

// Test 5: No auth token
$auth_token = $_COOKIE["auth_token"];
$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

$rawUserID = $user['user_id'];

// -----------------------------------------------------------------------------
// 7. CREATE STUDY GROUP
// -----------------------------------------------------------------------------

// Test 3 - Verify user is not a member of a group with this name

//echo "USER ID: " . $rawUserID . "\n";
//echo "GROUP NAME: " . $rawGroupName . "\n";
$stmt = $pdo->prepare("SELECT study_group_membership.user_id FROM study_group JOIN study_group_membership ON study_group.name= :group_name AND study_group_membership.user_id= :user_id;");
$found = $stmt->execute([':user_id' => $rawUserID, ':group_name' => $rawGroupName]);
$firstUser = $stmt->fetch();

if ($firstUser != null) {
    http_response_code(400);
    echo json_encode(["error" => "User already member of group with this name"]);
    exit();
}

// Test 1 - Create study group
$stmt = $pdo->prepare("INSERT INTO `study_group` (`group_id`, `name`, `description`, `max_members`) VALUES (NULL, :group_name, :descript, :max_members);");
$created = $stmt->execute([':group_name' => $rawGroupName, ':descript' => $rawDescription, ':max_members' => $rawMaxMembers]);

// Get the new group ID
$stmt = $pdo->prepare("SELECT MAX(group_id) FROM study_group WHERE `name` = :group_name;");
$found = $stmt->execute([':group_name' => $rawGroupName]);
$newGroup = $stmt->fetch();
$newGroupID = $newGroup['MAX(group_id)'];
//var_dump($newGroup);

// Register the creator as an accepted member and administrator of this group.
$invite_code = rand(0, 2147483647);

$stmt = $pdo->prepare("INSERT INTO `study_group_membership` (`group_id`, `user_id`, `is_member`, `is_admin`, `invite_code`) VALUES (:group_id, :user_id, 1, 1, :invite_code);");
$created = $stmt->execute([':group_id' => $newGroupID, ':user_id' => $rawUserID, ':invite_code' => $invite_code]);

http_response_code(200);
echo json_encode([
    "message" => "Study group created",
    "group_id" => intval($newGroupID),
]);

?>
