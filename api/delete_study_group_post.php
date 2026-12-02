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
if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only DELETE requests are accepted."]);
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

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS
// -----------------------------------------------------------------------------
$rawPostId = $_GET['post_id'] ?? null;

if ($rawPostId === null || trim((string) $rawPostId) === '') {
    http_response_code(400);
    echo json_encode(["error" => "No Post ID provided"]);
    exit();
}

$postIdStr = trim((string) $rawPostId);

// Check for integer overflow (exceeds 64-bit signed integer max: 9223372036854775807)
$maxIntStr = '9223372036854775807';
$isTooLarge = false;

if ($postIdStr === '-1') {
    $postId = -1;
} else {
    // Remove leading zeros for comparison
    $cleanStr = ltrim($postIdStr, '0');
    if ($cleanStr === '') {
        $cleanStr = '0';
    }

    // Check if it exceeds max integer digits or string value
    if (strlen($cleanStr) > 19 || (strlen($cleanStr) === 19 && strcmp($cleanStr, $maxIntStr) > 0)) {
        $isTooLarge = true;
    }

    if ($isTooLarge || (int) $postIdStr < 0) {
        http_response_code(400);
        echo json_encode(["error" => "Post ID too large"]);
        exit();
    }

    $postId = (int) $postIdStr;
}

if ($postId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid Post ID"]);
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
    $userStmt = $pdo->prepare("SELECT user_id, role FROM `user` WHERE auth_token = :token LIMIT 1");
    $userStmt->execute([':token' => $authToken]);
    $currentUser = $userStmt->fetch();

    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "Auth token not associated with Learnify user"]);
        exit();
    }

    $userId = (int) $currentUser['user_id'];

    // Fetch post details and verify existence
    $getPostInfoStmt = $pdo->prepare("SELECT * FROM `study_group_post` WHERE post_id = :post_id LIMIT 1");
    $getPostInfoStmt->execute([":post_id" => $postId]);
    $post = $getPostInfoStmt->fetch();

    if (!$post) {
        http_response_code(404);
        echo json_encode(["error" => "Post does not exist"]);
        exit();
    }

    // Only the owner of the post may delete it and its replies
    if ((int) $post['user_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Post not created by user"]);
        exit();
    }

    $groupId = (int) $post['group_id'];

    $getMembershipStmt = $pdo->prepare("
        SELECT * FROM `study_group_membership`
        WHERE group_id = :group_id AND user_id = :user_id
        LIMIT 1
    ");
    $getMembershipStmt->execute([':group_id' => $groupId, ':user_id' => $userId]);
    $found = $getMembershipStmt->fetch();

    if (!$found) {
        // Test 4 - Attempt to delete my own post in a group I'm no longer a member of
        http_response_code(403);
        echo json_encode(["error" => "User is not member of study group"]);
        exit();
    }

    if (!$found['is_member']) {
        // Test 5 - Attempt to delete my own post in a group I'm invited to
        http_response_code(403);
        echo json_encode(["error" => "User has not accepted study group invitation. Please check your email!"]);
        exit();
    }

    // -------------------------------------------------------------------------
    // 6. DELETE ASSOCIATED REPLIES & STUDY GROUP POST
    // -------------------------------------------------------------------------
    $pdo->beginTransaction();

    try {
        $deleteRepliesStmt = $pdo->prepare("DELETE FROM `study_group_reply` WHERE post_id = :post_id");
        $deleteRepliesStmt->execute([':post_id' => $postId]);

        $deletePostStmt = $pdo->prepare("DELETE FROM `study_group_post` WHERE post_id = :post_id AND user_id = :user_id");
        $deletePostStmt->execute([
            ':post_id' => $postId,
            ':user_id' => $userId
        ]);

        $pdo->commit();
    } catch (Throwable $txError) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $txError;
    }

    http_response_code(200);
    echo json_encode(["message" => "Post deleted successfully"]);
    exit();

} catch (PDOException $e) {
    error_log("delete_study_group_post.php PDO error: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}