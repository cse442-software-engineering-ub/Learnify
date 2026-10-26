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
// 4. EXTRACT QUIZ ID FROM URL
// -----------------------------------------------------------------------------
$quizId = null;

if (isset($_GET['quiz_id'])) {
    $quizId = (int)$_GET['quiz_id'];
} else {
    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (preg_match('/\/quizzes\/(\d+)\/edit/', $uri, $matches)) {
        $quizId = (int)$matches[1];
    }
}

if ($quizId === null || $quizId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Quiz ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & VERIFICATION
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
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    $user = $userStmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. FETCH QUIZ METADATA
    // -----------------------------------------------------------------------------
    $quizStmt = $pdo->prepare("
        SELECT quiz_id, title, description, course 
        FROM `quiz` 
        WHERE quiz_id = :quiz_id
    ");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(404);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. FETCH QUESTIONS & ASSOCIATED ANSWERS (Ordered)
    // -----------------------------------------------------------------------------
    $qStmt = $pdo->prepare("
        SELECT question_id, body, question_order 
        FROM `quiz_question` 
        WHERE quiz_id = :quiz_id 
        ORDER BY question_order ASC, question_id ASC
    ");
    $qStmt->execute([':quiz_id' => $quizId]);
    $questionsData = $qStmt->fetchAll();

    $questions = [];

    foreach ($questionsData as $q) {
        // Fetch answers for each question ordered correctly
        $aStmt = $pdo->prepare("
            SELECT answer_id, body, is_correct, answer_order 
            FROM `quiz_answer` 
            WHERE question_id = :question_id 
            ORDER BY answer_order ASC, answer_id ASC
        ");
        $aStmt->execute([':question_id' => $q['question_id']]);
        $answersData = $aStmt->fetchAll();

        $answers = [];
        foreach ($answersData as $a) {
            $answers[] = [
                "answer_id"    => (int)$a['answer_id'],
                "body"         => $a['body'],
                "is_correct"   => (int)$a['is_correct'],
                "answer_order" => (int)$a['answer_order']
            ];
        }

        $questions[] = [
            "question_id"    => (int)$q['question_id'],
            "body"           => $q['body'],
            "question_order" => (int)$q['question_order'],
            "answers"        => $answers
        ];
    }

    // -----------------------------------------------------------------------------
    // 8. BUILD & RETURN STRUCTURED JSON RESPONSE
    // -----------------------------------------------------------------------------
    $response = [
        "quiz_id"     => (int)$quiz['quiz_id'],
        "title"       => $quiz['title'],
        "description" => $quiz['description'],
        "course"      => $quiz['course'],
        "questions"   => $questions
    ];

    http_response_code(200);
    echo json_encode($response, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}