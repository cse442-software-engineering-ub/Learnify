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

    $userId = (int)$user['user_id'];

    // -----------------------------------------------------------------------------
    // 5. EXTRACT OPTIONAL attempt_id (Query param or Clean URL path)
    // -----------------------------------------------------------------------------
    $attemptId = null;

    if (isset($_GET['attempt_id'])) {
        $attemptId = (int)$_GET['attempt_id'];
    } else {
        $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        if (preg_match('/\/quiz-history\/(\d+)/', $uri, $matches)) {
            $attemptId = (int)$matches[1];
        }
    }

    // -----------------------------------------------------------------------------
    // 6. FETCH SINGLE ATTEMPT (If attempt_id is provided)
    // -----------------------------------------------------------------------------
    if ($attemptId !== null && $attemptId > 0) {
        $singleStmt = $pdo->prepare("
            SELECT 
                qa.attempt_id,
                qa.quiz_id,
                q.title,
                qa.score,
                qa.total,
                qa.submitted_at
            FROM `quiz_attempts` qa
            JOIN `quiz` q ON qa.quiz_id = q.quiz_id
            WHERE qa.attempt_id = :attempt_id AND qa.user_id = :user_id
        ");
        $singleStmt->execute([
            ':attempt_id' => $attemptId,
            ':user_id'    => $userId
        ]);
        $attempt = $singleStmt->fetch();

        if (!$attempt) {
            http_response_code(404);
            echo json_encode(["error" => "Quiz attempt not found"]);
            exit();
        }

        http_response_code(200);
        echo json_encode([
            "attempt_id"   => (int)$attempt['attempt_id'],
            "quiz_id"      => (int)$attempt['quiz_id'],
            "title"        => $attempt['title'],
            "score"        => (int)$attempt['score'],
            "total"        => (int)$attempt['total'],
            "submitted_at" => $attempt['submitted_at']
        ]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. FETCH ALL ATTEMPTS FOR LOGGED-IN STUDENT (Data Scoped to $userId)
    // -----------------------------------------------------------------------------
    $historyStmt = $pdo->prepare("
        SELECT 
            qa.attempt_id,
            qa.quiz_id,
            q.title,
            qa.score,
            qa.total,
            qa.submitted_at
        FROM `quiz_attempts` qa
        JOIN `quiz` q ON qa.quiz_id = q.quiz_id
        WHERE qa.user_id = :user_id
        ORDER BY qa.attempt_id ASC
    ");
    $historyStmt->execute([':user_id' => $userId]);
    $records = $historyStmt->fetchAll();

    $attemptsList = [];
    foreach ($records as $row) {
        $attemptsList[] = [
            "attempt_id"   => (int)$row['attempt_id'],
            "quiz_id"      => (int)$row['quiz_id'],
            "title"        => $row['title'],
            "score"        => (int)$row['score'],
            "total"        => (int)$row['total'],
            "submitted_at" => $row['submitted_at']
        ];
    }

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "attempts" => $attemptsList
    ]);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}