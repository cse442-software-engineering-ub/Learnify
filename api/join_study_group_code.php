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
// 4. PARSE JSON REQUEST BODY & VALIDATE INVITE CODE FORMAT
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true);

if (!is_array($inputData) || !isset($inputData['invite_code']) || trim($inputData['invite_code']) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Study Group Link"]);
    exit();
}

$inviteCode = trim($inputData['invite_code']);

// Enforce strict 6-character length and format required for global study group invite codes
if (mb_strlen($inviteCode, 'UTF-8') !== 6) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Study Group Link"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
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

    // Verify user authentication via auth_token
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // -----------------------------------------------------------------------------
    // 6. LOOK UP STUDY GROUP BY INVITE CODE
    // -----------------------------------------------------------------------------
    $groupStmt = $pdo->prepare("SELECT group_id, name, max_members FROM `study_group` WHERE invite_code = :invite_code LIMIT 1");
    $groupStmt->execute([':invite_code' => $inviteCode]);
    $group = $groupStmt->fetch();

    if (!$group) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid Study Group Link"]);
        exit();
    }

    $groupId   = (int)$group['group_id'];
    $groupName = $group['name'];

    // -----------------------------------------------------------------------------
    // 7. CHECK MEMBERSHIP & CAPACITY / PROCESS JOIN TRANSACTION
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    // Check if the user is already a member of this study group
    $memberCheck = $pdo->prepare("SELECT 1 FROM `study_group_membership` WHERE group_id = :group_id AND user_id = :user_id LIMIT 1");
    $memberCheck->execute([
        ':group_id' => $groupId,
        ':user_id'  => $userId
    ]);

    if (!$memberCheck->fetch()) {
        // Check current member count against max_members capacity
        $countStmt = $pdo->prepare("SELECT COUNT(*) as current_count FROM `study_group_membership` WHERE group_id = :group_id");
        $countStmt->execute([':group_id' => $groupId]);
        $countResult = $countStmt->fetch();
        $currentCount = (int)($countResult['current_count'] ?? 0);

        if ($currentCount >= (int)$group['max_members']) {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode(["error" => "Study group has reached maximum capacity"]);
            exit();
        }

        // Insert membership record linking user to study group (is_member = 1, is_admin = 0 for regular join)
        $insertStmt = $pdo->prepare("INSERT INTO `study_group_membership` (group_id, user_id, is_member, is_admin) VALUES (:group_id, :user_id, 1, 0)");
        $insertStmt->execute([
            ':group_id' => $groupId,
            ':user_id'  => $userId
        ]);
    }

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message"    => "Successfully Joined a Study Group",
        "group_id"   => $groupId,
        "group_name" => $groupName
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
