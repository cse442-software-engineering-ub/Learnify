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
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only POST requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. PARSE JSON REQUEST BODY & VALIDATE FIELDS
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true);

if (!is_array($inputData) || !isset($inputData['group_id']) || !isset($inputData['max_members'])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields 'group_id' or 'max_members'"]);
    exit();
}

$groupId    = (int)$inputData['group_id'];
$maxMembers = (int)$inputData['max_members'];

if ($groupId <= 0 || $maxMembers <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid values provided for group_id or max_members"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & ADMIN AUTHENTICATION VERIFICATION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    = $dbHost ?? 'localhost';
$dbname  = $dbName ?? 'cse442_2026_fall_team_t_db';
$db_user = $dbUser ?? 'jianhuid';
$db_pass = $dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false
    ]);

    // Verify user authentication via auth_token and check Admin role
    $userStmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token LIMIT 1");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    if ($user['role'] !== 'Admin') {
        http_response_code(403);
        echo json_encode(["error" => "Forbidden: Admin privileges required"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // Verify that the admin is associated with the study group via membership
    $membershipStmt = $pdo->prepare("SELECT 1 FROM `study_group_membership` WHERE group_id = :group_id AND user_id = :user_id LIMIT 1");
    $membershipStmt->execute([
        ':group_id' => $groupId,
        ':user_id'  => $userId
    ]);

    if (!$membershipStmt->fetch()) {
        http_response_code(403);
        echo json_encode(["error" => "Forbidden: You are not a member or admin of this study group"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. UPDATE STUDY GROUP MAX MEMBERS
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    $updateStmt = $pdo->prepare("UPDATE `study_group` SET `max_members` = :max_members WHERE `group_id` = :group_id");
    $updateStmt->execute([
        ':max_members' => $maxMembers,
        ':group_id'    => $groupId
    ]);

    if ($updateStmt->rowCount() === 0) {
        // Double-check if the study group actually exists
        $checkGroup = $pdo->prepare("SELECT 1 FROM `study_group` WHERE `group_id` = :group_id LIMIT 1");
        $checkGroup->execute([':group_id' => $groupId]);
        if (!$checkGroup->fetch()) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(["error" => "Study group not found"]);
            exit();
        }
    }

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 7. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message"     => "Study group updated successfully",
        "group_id"    => $groupId,
        "max_members" => $maxMembers
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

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