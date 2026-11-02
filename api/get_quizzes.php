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
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. DATABASE CONNECTION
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

    // Verify user authentication and retrieve user_id
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 5. FETCH QUIZZES AUTHORED BY THE USER, NEWEST FIRST
    // -----------------------------------------------------------------------------
    $quizStmt = $pdo->prepare("
        SELECT quiz_id, title, course, description, no_questions, is_draft, attempt_score, created_at
        FROM `quiz`
        WHERE author_id = :author_id
        ORDER BY created_at DESC, quiz_id DESC
    ");
    $quizStmt->execute([':author_id' => (int)$user['user_id']]);

    $quizzes = [];
    foreach ($quizStmt->fetchAll() as $row) {
        $quizzes[] = [
            "quiz_id"       => (int)$row['quiz_id'],
            "title"         => $row['title'],
            "course"        => $row['course'],
            "description"   => $row['description'] ?? '',
            "no_questions"  => (int)$row['no_questions'],
            "is_draft"      => (bool)$row['is_draft'],
            "attempt_score" => $row['attempt_score'] === null ? null : (float)$row['attempt_score'],
            "created_at"    => $row['created_at']
        ];
    }

    // -----------------------------------------------------------------------------
    // 6. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode(["quizzes" => $quizzes]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}
