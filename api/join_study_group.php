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
    echo json_encode(["error" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input = $_GET;

$rawGroupID = $input['group_id'] ?? null;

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
if ($rawGroupID == null) {
    http_response_code(400);
    echo json_encode(["error" => "Group ID not provided"]);
    exit();
}

if (strlen($rawGroupID) > 10) {
    http_response_code(400);
    echo json_encode(["error" => "Study group ID is too long"]);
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

$auth_token = $_COOKIE["auth_token"];
$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();

if (strlen($auth_token) > 64) {
    http_response_code(400);
    echo json_encode(["error" => "Auth token is too long"]);
    exit();
}

if (!$auth_token) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
    exit();
}

$rawUserID = $user['user_id'];

// -----------------------------------------------------------------------------
// 7. JOIN STUDY GROUP
// -----------------------------------------------------------------------------

// Check if study group exists
$stmt =$pdo->prepare("SELECT * FROM study_group WHERE group_id = :group_id");

$found = $stmt->execute(['group_id' => $rawGroupID]);
$study_group = $stmt->fetch();
if (!$study_group) {
    http_response_code(400);
    echo json_encode(["error" => "Study group does not exist"]);
    exit();
}

$stmt = $pdo->prepare("SELECT * FROM study_group_membership WHERE user_id = :user_id AND group_id = :group_id");
$found = $stmt->execute(['user_id' => $rawUserID, 'group_id' => $rawGroupID]);
$membership = $stmt->fetch();

if (!$membership) {
    http_response_code(400);
    echo json_encode(["error" => "User not invited to study group"]);
    exit();
}

// All good. Modify user's enrollment information. If they're already enrolled, this won't make a difference 
$stmt = $pdo->prepare("UPDATE study_group_membership SET is_member = 1 WHERE user_id = :user_id AND group_id = :group_id");
$found = $stmt->execute(['user_id' => $rawUserID, 'group_id' => $rawGroupID]);
$membership = $stmt->fetch();

/*  {
     "message": "Study group joined successfully",
     "group_id": 1181,
     "is_member": true,
     "member_count": 4,
     "max_members": 5
   }*/
$stmt = $pdo->prepare("SELECT COUNT(*) FROM study_group_membership WHERE group_id = :group_id");
$found = $stmt->execute(['group_id' => $rawGroupID]);
$membership = $stmt->fetch();
$member_count = $membership['COUNT(*)'];

http_response_code(200);
echo json_encode([
    "message" => "Study group joined successfully",
    "group_id" => intval($rawGroupID),
    "is_member" => true,
    "member_count" => intval($member_count),
    "max_members" => intval($study_group['max_members'])
]);
?>