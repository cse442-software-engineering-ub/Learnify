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
// 4. EXTRACT QUIZ ID
// -----------------------------------------------------------------------------
$quizId = null;

if (isset($_GET['quiz_id'])) {
    $quizId = (int)$_GET['quiz_id'];
} else {
    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (preg_match('/\/quizzes\/(\d+)/', $uri, $matches)) {
        $quizId = (int)$matches[1];
    }
}

if ($quizId === null || $quizId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Quiz ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION & FETCHING QUIZ DATA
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

    // Verify user authentication
    $userStmt = $pdo->prepare("SELECT user_id FROM `user` WHERE auth_token = :token");
    $userStmt->execute([':token' => $authToken]);
    if (!$userStmt->fetch()) {
        http_response_code(401);
        echo json_encode(["error" => "User not authenticated"]);
        exit();
    }

    // Fetch Quiz record
    $quizStmt = $pdo->prepare("SELECT quiz_id, title, course, description, no_questions FROM `quiz` WHERE quiz_id = :quiz_id");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(400);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    // Fetch Questions ordered by question_order (using schema column 'body')
    $qStmt = $pdo->prepare("SELECT question_id, question_order, body FROM `quiz_question` WHERE quiz_id = :quiz_id ORDER BY question_order ASC");
    $qStmt->execute([':quiz_id' => $quizId]);
    $questions = $qStmt->fetchAll();

    $formattedQuestions = [];

    foreach ($questions as $question) {
        $qId = (int)$question['question_id'];

        // Fetch Answer Choices ordered by answer_order (explicitly omitting 'is_correct')
        $aStmt = $pdo->prepare("SELECT answer_id, answer_order, body FROM `quiz_answer` WHERE question_id = :question_id ORDER BY answer_order ASC");
        $aStmt->execute([':question_id' => $qId]);
        $answers = $aStmt->fetchAll();

        $formattedAnswers = [];
        foreach ($answers as $answer) {
            $formattedAnswers[] = [
                "answer_id"    => (int)$answer['answer_id'],
                "answer_order" => (int)$answer['answer_order'],
                "body"         => $answer['body']
            ];
        }

        $formattedQuestions[] = [
            "question_id"    => $qId,
            "question_order" => (int)$question['question_order'],
            "body"           => $question['body'],
            "answers"        => $formattedAnswers
        ];
    }

    // -----------------------------------------------------------------------------
    // 6. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "quiz_id"      => (int)$quiz['quiz_id'],
        "title"        => $quiz['title'],
        "course"       => $quiz['course'],
        "description"  => $quiz['description'],
        "no_questions" => (int)$quiz['no_questions'],
        "questions"    => $formattedQuestions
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