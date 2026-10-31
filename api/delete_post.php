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
// 2. REQUEST METHOD CHECK (Test 9)
// -----------------------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'DELETE') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only DELETE requests are accepted."]);
    exit();
}

// -----------------------------------------------------------------------------
// 3. AUTHENTICATION (Tests 5 & 6)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT AND VALIDATE POST ID (Test 8)
// -----------------------------------------------------------------------------
$postId = null;

if (isset($_GET['post_id'])) {
    $rawPostId = $_GET['post_id'];
    // Validate that the ID is strictly numeric and represents a valid positive integer
    if (!is_numeric($rawPostId) || (int)$rawPostId <= 0 || preg_match('/[^0-9]/', $rawPostId)) {
        http_response_code(400);
        echo json_encode(["error" => "Post ID not provided or invalid"]);
        exit();
    }
    $postId = (int)$rawPostId;
} else {
    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (preg_match('/\/posts\/(\d+)/', $uri, $matches)) {
        $postId = (int)$matches[1];
    }
}

if ($postId === null || $postId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Post ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & AUTHORIZATION VERIFICATION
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

    // Verify user authentication via auth_token (Test 6)
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];

    // Fetch discussion post to verify existence (Tests 3 & 7)
    $postStmt = $pdo->prepare("SELECT post_id, author_id FROM `discussion_post` WHERE post_id = :post_id");
    $postStmt->execute([':post_id' => $postId]);
    $post = $postStmt->fetch();

    if (!$post) {
        http_response_code(404);
        echo json_encode(["error" => "Post not found"]);
        exit();
    }

    // STRICT AUTHORIZATION: Only the original post author can delete it (Test 4)
    if ((int)$post['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized action: you are not the author of this post"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. DATABASE DELETION
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    $delStmt = $pdo->prepare("DELETE FROM `discussion_post` WHERE post_id = :post_id");
    $delStmt->execute([':post_id' => $postId]);

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 7. SUCCESS RESPONSE (Tests 1 & 2)
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message" => "Discussion post deleted successfully",
        "post_id" => (int)$postId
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