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

    // Authenticate user dynamically and get their user_id
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    $userId = (int)$user['user_id'];
    $attemptIdParam = $_GET['attempt_id'] ?? null;

    // -----------------------------------------------------------------------------
    // 5. DYNAMIC & ISOLATED DATABASE QUERY (Single Attempt with Answers & History List)
    // -----------------------------------------------------------------------------
    if ($attemptIdParam !== null) {
        $attemptIdParam = (int)$attemptIdParam;

        // Query the dedicated quiz_attempts table joined with quiz metadata
        $stmt = $pdo->prepare("
            SELECT qa.attempt_id, qa.quiz_id, q.title, qa.score, qa.total, qa.submitted_at
            FROM `quiz_attempts` qa
            JOIN `quiz` q ON qa.quiz_id = q.quiz_id
            WHERE qa.user_id = :user_id AND qa.attempt_id = :attempt_id
            LIMIT 1
        ");
        $stmt->execute([
            ':user_id'    => $userId,
            ':attempt_id' => $attemptIdParam
        ]);
        $attempt = $stmt->fetch();

        if (!$attempt) {
            http_response_code(404);
            echo json_encode(["error" => "Attempt not found"]);
            exit();
        }

        // Query attempt answers joined with question body and selected answer text
        $answersStmt = $pdo->prepare("
            SELECT 
                aa.question_id,
                qq.body AS body,
                aa.selected_answer_id,
                qans.body AS selected_answer_body,
                aa.is_correct
            FROM `attempts_answers` aa
            JOIN `quiz_question` qq ON aa.question_id = qq.question_id
            JOIN `quiz_answer` qans ON aa.selected_answer_id = qans.answer_id
            WHERE aa.attempt_id = :attempt_id
        ");
        $answersStmt->execute([':attempt_id' => $attemptIdParam]);
        $rawAnswers = $answersStmt->fetchAll();

        $formattedAnswers = [];
        foreach ($rawAnswers as $ans) {
            $formattedAnswers[] = [
                "question_id"          => (int)$ans['question_id'],
                "body"                 => $ans['body'],
                "selected_answer_id"   => (int)$ans['selected_answer_id'],
                "selected_answer_body" => $ans['selected_answer_body'],
                "is_correct"           => (int)$ans['is_correct']
            ];
        }

        http_response_code(200);
        echo json_encode([
            "attempt_id"   => (int)$attempt['attempt_id'],
            "quiz_id"      => (int)$attempt['quiz_id'],
            "score"        => (int)$attempt['score'],
            "total"        => (int)$attempt['total'],
            "submitted_at" => $attempt['submitted_at'] ?? date('Y-m-d H:i:s'),
            "answers"      => $formattedAnswers
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit();
    }

    // Fetch history list filtered strictly by the authenticated user's ID using `quiz_attempts`
    $historyStmt = $pdo->prepare("
        SELECT qa.attempt_id, qa.quiz_id, q.title, qa.score, qa.total, qa.submitted_at
        FROM `quiz_attempts` qa
        JOIN `quiz` q ON qa.quiz_id = q.quiz_id
        WHERE qa.user_id = :user_id
        ORDER BY qa.submitted_at DESC, qa.attempt_id DESC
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
            "submitted_at" => $row['submitted_at'] ?? date('Y-m-d H:i:s')
        ];
    }

    // -----------------------------------------------------------------------------
    // 6. SUCCESS RESPONSE (LIST)
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "attempts" => $attemptsList
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}