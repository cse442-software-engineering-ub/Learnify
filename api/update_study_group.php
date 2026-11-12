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
// 4. PARSE JSON REQUEST BODY & VALIDATE FIELDS (Using JSON_BIGINT_AS_STRING)
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true, 512, JSON_BIGINT_AS_STRING);

if (!is_array($inputData) || !isset($inputData['group_id']) || !isset($inputData['max_members'])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields 'group_id' or 'max_members'"]);
    exit();
}

$groupId = (int)$inputData['group_id'];
$rawMaxMembers = trim((string)$inputData['max_members']);

// FIXED: Removed the trailing comma inside the regex string
if ($groupId <= 0 || !preg_match('/^\d+$/', $rawMaxMembers)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid values provided for group_id or max_members"]);
    exit();
}

// Compare as a string so values near the BIGINT limit are checked exactly
// (casting to float would round 9223372036854775807 up to 2^63).
$bigintMax = '9223372036854775807'; // MySQL BIGINT max, sent by the frontend for "MAX"
$rawMaxMembers = ltrim($rawMaxMembers, '0') ?: '0';

if ($rawMaxMembers === '0' || strlen($rawMaxMembers) > strlen($bigintMax)
    || (strlen($rawMaxMembers) === strlen($bigintMax) && strcmp($rawMaxMembers, $bigintMax) > 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Max members must be between 1 and 9223372036854775807"]);
    exit();
}

// Exact on 64-bit PHP, where PHP_INT_MAX equals the BIGINT max.
$maxMembers = (int)$rawMaxMembers;

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & GROUP ADMIN VERIFICATION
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

    // Verify that the user is specifically an ADMIN for this study group
    $membershipStmt = $pdo->prepare("
        SELECT 1 FROM `study_group_membership` 
        WHERE group_id = :group_id 
          AND user_id = :user_id 
          AND is_admin = 1 
        LIMIT 1
    ");
    $membershipStmt->execute([
        ':group_id' => $groupId,
        ':user_id'  => $userId
    ]);

    if (!$membershipStmt->fetch()) {
        http_response_code(403);
        echo json_encode(["error" => "Forbidden: You must be an administrator of this study group"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. CHECK CURRENT MEMBER COUNT AGAINST NEW MAX MEMBERS LIMIT
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    // Verify group exists and check current active member count
    $countStmt = $pdo->prepare("
        SELECT COUNT(m.user_id) as current_count 
        FROM `study_group` g 
        LEFT JOIN `study_group_membership` m ON g.group_id = m.group_id 
        WHERE g.group_id = :group_id
    ");
    $countStmt->execute([':group_id' => $groupId]);
    $result = $countStmt->fetch();

    if (!$result) {
        $pdo->rollBack();
        http_response_code(404);
        echo json_encode(["error" => "Study group not found"]);
        exit();
    }

    $currentCount = (int)$result['current_count'];

    // Prevent lowering max_members below the number of currently enrolled members
    if ($maxMembers < $currentCount) {
        $pdo->rollBack();
        http_response_code(400);
        echo json_encode(["error" => "Cannot set max members lower than current member count"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. UPDATE STUDY GROUP MAX MEMBERS
    // -----------------------------------------------------------------------------
    $updateStmt = $pdo->prepare("UPDATE `study_group` SET `max_members` = :max_members WHERE `group_id` = :group_id");
    $updateStmt->execute([
        ':max_members' => $maxMembers,
        ':group_id'    => $groupId
    ]);

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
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
    ]);
    exit();
}