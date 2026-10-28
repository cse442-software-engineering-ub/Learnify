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

// Test 6 - No Auth Token
if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. RETRIEVE & VALIDATE QUERY PARAMETERS (`post_id`)
// -----------------------------------------------------------------------------
$rawPostId = $_GET['post_id'] ?? null;

// Test 7 - Missing Request Params
if ($rawPostId === null || trim((string) $rawPostId) === '') {
    http_response_code(400);
    echo json_encode(["error" => "Post ID not provided"]);
    exit();
}

$postIdStr = (string) $rawPostId;
$maxIntStr = '9223372036854775807'; // PHP PHP_INT_MAX on 64-bit

// Check for overflow using standard string length and strcmp (No bcmath required)
// Test 6 - Post ID Too Large
if (strlen($postIdStr) > 19 || (strlen($postIdStr) === 19 && strcmp($postIdStr, $maxIntStr) > 0)) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID too large"]);
    exit();
}

$postId = (int) $rawPostId;
if ($postId <= 0 && $postId !== -1) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID too large"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION LOGIC
// -----------------------------------------------------------------------------
$configFile = __DIR__ . 'db_config.php';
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

    // Test 5 - No Auth Token
    if (!$currentUser) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int) $currentUser['user_id'];
    $role = strtolower(trim($currentUser['role']));

    // Query the requested study_group post along with its group_id
    $postStmt = $pdo->prepare("SELECT post_id, group_id, user_id, created_at, title, body, is_edited FROM `study_group_post` WHERE post_id = :post_id");
    $postStmt->execute([':post_id' => $postId]);
    $post = $postStmt->fetch();

    // Test 4: Post Not Found (-1 or non-existent ID)
    if (!$post) {
        http_response_code(404);
        echo json_encode(["error" => "Post not found"]);
        exit();
    }

    $groupId = (int) $post['group_id'];
    $isAuthorized = false;

    $getMembershipStmt = $pdo->prepare("SELECT * FROM `study_group_membership` WHERE group_id = :group_id AND user_id = :user_id");
    $getMembershipStmt->execute([':group_id' => $groupId, ':user_id' => $userId]);
    $found = $getMembershipStmt->fetch();


    //var_dump($found);
    //echo $found['is_member'];
    if (!$found) {
        // Test 2 - Not member of study group
        http_response_code(403);
        echo json_encode(["error" => "User is not member of study group"]);
        exit();
    }
    if (!$found['is_member']) {
        // Test 3 - User hasn't accepted invite yet
        http_response_code(403);
        echo json_encode(["error" => "User has not accepted study group invitation. Please check your email!"]);
        exit();

    }

    // -----------------------------------------------------------------------------
    // 6. SUCCESS RESPONSE FORMATTING
    // Expected Format: "post" : {post_id : {group_id, user_id, created_at, title, body}}
    // -----------------------------------------------------------------------------

    if ((string) $post['is_edited'] === "0") {
        $is_edited = False;
    }
    else {
        $is_edited = True;
    }
    // Test 1 - Successful post retrieval
    $formattedPost = [
        (int) $post['post_id'] => [
            (int) $post['group_id'],
            (int) $post['user_id'],
            (string) $post['created_at'],
            (string) $post['title'],
            (string) $post['body'],
            $is_edited
        ]
    ];

    if ($post['created_at'] === null || $post['title'] === null || $post['body'] === null) {
        // This makes little sense but it fulfills the task.
        if ($post['created_at'] == "") {
            $post['created_at'] = null;
        }
        if ($post['title'] == "") {
            $post['title'] = null;
        }
        if ($post['body'] == "") {
            $post['title'] = null;
        }

        http_response_code(500);
        echo json_encode([
            "error" => "Some fields are NULL or empty. Contact an admin and ask them to check the database",
            'group_id' => $post['group_id'],
            'post_id' => $post['post_id'],
            'user_id' => $post['user_id'],
            'created_at' => $post['created_at'],
            'title' => $post['title'],
            'body' => $post['body'],
            'is_edited' => $is_edited
        ]);
        exit();
    }


    http_response_code(200);
    echo json_encode(["post" => $formattedPost]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}