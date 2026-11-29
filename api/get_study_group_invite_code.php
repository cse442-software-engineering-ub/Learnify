<?php
// -----------------------------------------------------------------------------
// GET api/get_study_group_invite_code.php?group_id=<id>
//
// Returns a study group's existing six-digit invite code to an active
// administrator of that group. This endpoint is read-only: it never
// generates, regenerates, or modifies the stored code.
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
// Invite codes change when regenerated, so responses must never be cached.
header("Cache-Control: no-store");

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header("Allow: GET");
    http_response_code(405);
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
        echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
    }
    exit();
}

// -----------------------------------------------------------------------------
// 3. RETRIEVE & VALIDATE AUTH TOKEN COOKIE
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if (!is_string($authToken) || trim($authToken) === '' || strlen($authToken) > 64) {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`group_id`)
// -----------------------------------------------------------------------------
$rawGroupId = $_GET['group_id'] ?? null;

if ($rawGroupId === null || (is_string($rawGroupId) && trim($rawGroupId) === '')) {
    http_response_code(400);
    echo json_encode(["error" => "No Group ID provided"]);
    exit();
}

// Rejects arrays (group_id[]=1), signs (-1), decimals, and non-numeric input.
if (!is_string($rawGroupId) || !ctype_digit($rawGroupId)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Group ID"]);
    exit();
}

// Compare decimal strings before casting so arbitrarily large IDs cannot overflow.
$groupIdStr = ltrim($rawGroupId, '0');
if ($groupIdStr === '') {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Group ID"]);
    exit();
}

$maxGroupId = '2147483647';
if (strlen($groupIdStr) > strlen($maxGroupId)
    || (strlen($groupIdStr) === strlen($maxGroupId) && strcmp($groupIdStr, $maxGroupId) > 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Group ID too large"]);
    exit();
}

$groupId = (int)$groupIdStr;

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION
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

    // -------------------------------------------------------------------------
    // 6. AUTHENTICATE USER
    // -------------------------------------------------------------------------
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token LIMIT 1");
    $userStmt->execute([':token' => $authToken]);
    $currentUser = $userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 7. VERIFY STUDY GROUP EXISTS
    // -------------------------------------------------------------------------
    $groupStmt = $pdo->prepare("SELECT group_id, invite_code FROM `study_group` WHERE group_id = :group_id LIMIT 1");
    $groupStmt->execute([':group_id' => $groupId]);
    $group = $groupStmt->fetch();

    if (!$group) {
        http_response_code(404);
        echo json_encode(["error" => "Study group does not exist"]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 8. VERIFY ACTIVE ADMINISTRATOR OF THIS SPECIFIC GROUP
    // -------------------------------------------------------------------------
    $adminStmt = $pdo->prepare("
        SELECT 1 FROM `study_group_membership`
        WHERE group_id = :group_id
          AND user_id = :user_id
          AND is_member = 1
          AND is_admin = 1
        LIMIT 1
    ");
    $adminStmt->execute([
        ':group_id' => $groupId,
        ':user_id'  => (int)$currentUser['user_id']
    ]);

    if (!$adminStmt->fetch()) {
        http_response_code(403);
        echo json_encode(["error" => "Forbidden: You must be an administrator of this study group"]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 9. RETURN EXISTING INVITE CODE (NEVER GENERATE ONE HERE)
    // -------------------------------------------------------------------------
    $storedCode = $group['invite_code'];
    $inviteCode = null;

    if (is_int($storedCode) || is_string($storedCode)) {
        $storedCode = trim((string)$storedCode);
        // Restore leading zeros in case the column stores the code numerically.
        if ($storedCode !== '' && ctype_digit($storedCode) && strlen($storedCode) <= 6) {
            $inviteCode = str_pad($storedCode, 6, '0', STR_PAD_LEFT);
        }
    }

    if ($inviteCode === null) {
        http_response_code(404);
        echo json_encode(["error" => "No invite code found"]);
        exit();
    }

    http_response_code(200);
    echo json_encode([
        "group_id"    => (int)$group['group_id'],
        "invite_code" => $inviteCode
    ]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}
