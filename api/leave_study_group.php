<?php
// Credit to Darren for Sections 1 & 2 -- Robin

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

// Test 7: Wrong Method
if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only DELETE requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input =$_POST;
$rawInput = file_get_contents("php://input");
if (!empty($rawInput)) {
    $jsonInput = json_decode($rawInput, true);
    if (is_array($jsonInput)) {$input = array_merge($input,$jsonInput);
    }
}

// Test 11: Check if Group ID is null
if ($input['group_id'] == null) {
    http_response_code(400);
    echo json_encode(['error' => 'Group ID cannot be null']);
    exit();

}

$rawGroupID   =$input['group_id'] ?? null;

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

// Test 10: Check if JSON is empty
if ($input === []) {
    http_response_code(400);
    echo json_encode(['error' => 'Group ID not provided']);
    exit();
}

// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------

// Test 8: Group ID Too Long
if (strlen($rawGroupID) > 10) {
    http_response_code(400);
    echo json_encode(['error' => 'Group ID too long']);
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

if ($auth_token === null) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// Test 9: Auth token too long
if (strlen($auth_token) > 64) {
    http_response_code(401);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}


$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");
$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();
$userID = $user['user_id'];

// Test 6: Authentication token not associated with user
if ($user == null) {
    http_response_code(401);
    echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. DELETE MEMBERSHIP FROM DATABASE
// -----------------------------------------------------------------------------

// Test 4 - Group doesn't exist
$get_group_stmt = $pdo->prepare("SELECT * FROM study_group WHERE group_id = :group_id");
$found = $get_group_stmt->execute([":group_id" => $rawGroupID]);
$group = $get_group_stmt->fetch();

if ($group == null) {
    http_response_code(400);
    echo json_encode(["error" => "Study group not found"]);
    exit();
}

// Test 3 - See if the user is member of this group
$get_study_group_membership_stmt = $pdo->prepare("SELECT * FROM study_group_membership WHERE user_id = :user_id AND group_id = :group_id");
$found = $get_study_group_membership_stmt->execute([":user_id" => $userID, ":group_id" => $rawGroupID]);
$study_group_membership = $get_study_group_membership_stmt->fetch();

if ($study_group_membership == null) {
    http_response_code(400);
    echo json_encode(['error' => 'User is not a member of this study group']);
    exit();
}

else { // Everything looks good. Delete from database
    // Tests 1 & 2 - Successfully Delete Group Membership
    $delete_group_registration_stmt = $pdo->prepare("DELETE FROM study_group_membership WHERE user_id = :user_id AND group_id = :group_id");
    $deleted = $delete_group_registration_stmt->execute([":user_id" => $userID, ":group_id" => $rawGroupID]);

    // Test 12 - Remove study group from DB if no members left
    $get_study_group_members_stmt = $pdo->prepare("SELECT COUNT(*) FROM study_group_membership WHERE group_id = :group_id");
    $found = $get_study_group_members_stmt->execute(['group_id' => $rawGroupID]);
    $member_count = $get_study_group_members_stmt->fetch()['COUNT(*)'];

    if ($member_count == 0) { // Delete from study group
        $get_study_group_posts_stmt = $pdo->prepare("SELECT post_id FROM study_group_post WHERE group_id = :group_id");
        $found = $get_study_group_posts_stmt->execute(["group_id" => $rawGroupID]);
        $posts = $get_study_group_posts_stmt->fetchAll();
        $post_ids = [];
        foreach ($posts as $post) {
            echo 'a';
            array_push($post_ids, $post['post_id']);
        }

        foreach($post_ids as $post_id) {
            $delete_study_group_replies_stmt = $pdo->prepare("DELETE FROM study_group_reply WHERE post_id = :post_id");
            $deleted = $delete_study_group_replies_stmt->execute([':post_id' => $post_id]);
        }
        
        $delete_study_group_posts_stmt = $pdo->prepare("DELETE FROM study_group_post WHERE group_id = :group_id");
        $deleted = $delete_study_group_posts_stmt->execute([':group_id' => $rawGroupID]);
        echo "z";
        
        $delete_study_group_stmt = $pdo->prepare("DELETE FROM study_group WHERE group_id = :group_id");
        $deleted = $delete_study_group_stmt->execute(['group_id' => $rawGroupID]);
    }

    echo json_encode(['message' => 'Group left successfully', 'group_id' => $rawGroupID, 'member_count' => (int) $member_count, 'max_members' => (int) $group['max_members']]);
    exit();
}
?>