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
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

if (strlen($authToken) > 64) {
    http_response_code(401);
    echo json_encode(["error" => "Auth token too long"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`post_id`)
// -----------------------------------------------------------------------------
$rawPostID = $_GET['post_id'] ?? null;

if ($rawPostID === null || trim((string) $rawPostID) === '') {
    http_response_code(400);
    echo json_encode(["error" => "No Post ID provided"]);
    exit();
}

if (!is_numeric($rawPostID)) {
    http_response_code(400);
    echo json_encode(["error" => "Post does not exist"]);
    exit();
}

if (strlen($rawPostID) > 19) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID too large"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION LOGIC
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

    // Lookup user by auth_token
    $userStmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $currentUser = $userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with user of Learnify"]);
        exit();
    }

    $get_post_info = $pdo->prepare("SELECT * FROM study_group_post WHERE post_id = :post_id");
    $get_post_info->execute([':post_id' => $rawPostID]);
    $post_info = $get_post_info->fetch();

    $get_membership_stmt = $pdo->prepare("SELECT * FROM study_group_membership WHERE user_id = :user_id AND group_id = :group_id");
    $get_membership_stmt->execute([':user_id' => $currentUser['user_id'], ':group_id' => $post_info['group_id']]);
    $membership_info = $get_membership_stmt->fetch();


    // Check if post exists
    if (!$post_info) {
        http_response_code(404);
        echo json_encode(["error" => "Post does not exist"]);
        exit();
    }

    if (!$membership_info) { // Not member or invited
        http_response_code(403);
        echo json_encode(["error" => "User not member of study group"]);
        exit();
    }

    if ($currentUser['role'] != 'Admin' && (string) $membership_info['is_member'] != "1") {
        http_response_code(403);
        echo json_encode(["error" => "User has not accepted study group invitation. Please check your email!"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. FETCH STUDY GROUP REPLIES
    // -----------------------------------------------------------------------------

    $get_study_group_replies = $pdo->prepare("SELECT * FROM study_group_reply WHERE post_id = :post_id");
    $get_study_group_replies->execute([":post_id" => $rawPostID]);
    $study_group_replies = $get_study_group_replies->fetchAll(PDO::FETCH_ASSOC);


    $response_array = [];
    $replies = [];
    foreach ($study_group_replies as $reply) {
        $replies[(string) $reply['reply_id']] = [
            "post_id" => $reply['post_id'], 
            "user_id" => $reply['user_id'],
            "created_at" => $reply['created_at'],
            "body" => $reply['body']
        ];
    }
    $response_array = ["replies" => (object) $replies];
    $response = json_encode($response_array);
    
    http_response_code(200);
    echo $response;

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}