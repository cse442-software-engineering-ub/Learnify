<?php
// -----------------------------------------------------------------------------
// 1. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");

// -----------------------------------------------------------------------------
// 2. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header("Allow: GET");
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only GET requests are accepted."]);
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
// 5. DATABASE CONNECTION & AUTHORIZATION LOGIC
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
        PDO::ATTR_EMULATE_PREPARES    => false
    ]);

    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $currentUser = $userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $groupCheck = $pdo->prepare("SELECT 1 FROM `study_group` WHERE group_id = :group_id");
    $groupCheck->execute([':group_id' => $groupId]);
    if (!$groupCheck->fetch()) {
        http_response_code(404);
        echo json_encode(["error" => "Study group does not exist"]);
        exit();
    }

    // Every role must have accepted membership in this specific study group.
    $memberCheck = $pdo->prepare("
        SELECT 1 FROM `study_group_membership`
        WHERE group_id = :group_id AND user_id = :user_id AND is_member = 1
    ");
    $memberCheck->execute([':group_id' => $groupId, ':user_id' => (int)$currentUser['user_id']]);
    if (!$memberCheck->fetch()) {
        http_response_code(403);
        echo json_encode(["error" => "User is not member of study group"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. FETCH STUDY GROUP POSTS & COUNT REPLIES FROM `study_group_reply`
    // -----------------------------------------------------------------------------
    $postsStmt = $pdo->prepare("
        SELECT
            p.post_id,
            p.group_id,
            p.user_id,
            p.created_at,
            p.title,
            p.body,
            p.is_edited,
            COUNT(r.reply_id) AS no_replies
        FROM `study_group_post` p
        LEFT JOIN `study_group_reply` r ON p.post_id = r.post_id
        WHERE p.group_id = :group_id
        GROUP BY p.post_id, p.group_id, p.user_id, p.created_at, p.title, p.body, p.is_edited
    ");
    $postsStmt->execute([':group_id' => $groupId]);
    $postRows = $postsStmt->fetchAll();

    $posts = [];
    foreach ($postRows as $row) {
        $postIdStr = (string)$row['post_id'];
        $posts[$postIdStr] = [
            "group_id"   => (int)$row['group_id'],
            "user_id"    => (int)$row['user_id'],
            "created_at" => (string)$row['created_at'],
            "title"      => (string)$row['title'],
            "body"       => (string)($row['body'] ?? ''),
            "is_edited"  => (bool)$row['is_edited'],
            "no_replies" => (int)$row['no_replies']
        ];
    }

    http_response_code(200);
    echo json_encode(["posts" => (object)$posts]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}
