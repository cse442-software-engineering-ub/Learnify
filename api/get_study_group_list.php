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
    echo json_encode(["error" => htmlspecialchars("Method not allowed. Only GET requests are accepted.", ENT_QUOTES, 'UTF-8')]);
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
$stmt =$pdo->prepare("SELECT * FROM study_group_membership, study_group WHERE user_id = :user_id AND study_group_membership.group_id = study_group.group_id");

$found = $stmt->execute(['user_id' => $rawUserID]);
$study_group = $stmt->fetchAll();

$groups = [];
foreach ($study_group as $group) {

    if ($group['is_member'] === '0') {
        $is_member = false;
    }
    else if ($group['is_member'] === '1') {
        $is_member = true;
    }

    if ($group['name'] === "" || $group['name'] === null) {
        $group_name = "";
    }
    else {
        $group_name = $group['name'];
    }

    if ($group['description'] === "" || $group['description'] === null) {
        $group_description = "";
    }
    else {
        $group_description = $group['description'];
    }


    $stmt = $pdo->prepare("SELECT COUNT(*) FROM study_group_membership WHERE group_id = :group_id");
    $found = $stmt->execute(['group_id' => $group['group_id']]);
    $membership = $stmt->fetch();
    $member_count = $membership['COUNT(*)'];

    array_push($groups, ["group_id" => $group['group_id'], "name" => $group_name, "description" => $group_description, "max_members" => intval($group['max_members']), "member_count" => $member_count, "is_member" => $is_member]);
}
/*
      {
       "group_id": <integer>,
       "name": <string with max 100 characters>,
       "description": <string with 150 characters>,
       "max_members": <integer>,
       "member_count": <integer>,
       "is_member": true
     },
     {
      "group_id": <integer>,
       "name": <string with max 100 characters>,
       "description": <string with 150 characters>,
       "max_members": <integer>,
       "member_count": <integer>,
       "is_member": true
     }]
       */
http_response_code(200);
echo json_encode(["groups" => $groups]);
?>