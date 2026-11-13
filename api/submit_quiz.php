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
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only POST requests are accepted."]);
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
    if (preg_match('/\/quizzes\/(\d+)\/submit/', $uri, $matches)) {
        $quizId = (int)$matches[1];
    }
}

if ($quizId === null || $quizId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Quiz ID not provided or invalid"]);
    exit();
}

// -----------------------------------------------------------------------------
// 5. PARSE JSON REQUEST BODY
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true);

if (!is_array($inputData) || !isset($inputData['answers']) || !is_array($inputData['answers'])) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid request body or missing answers array"]);
    exit();
}

$submittedAnswers = $inputData['answers'];

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION & AUTHENTICATION VERIFICATION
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

    $userId = (int)$user['user_id'];

    // Check if the quiz exists and retrieve author details
    $quizStmt = $pdo->prepare("SELECT quiz_id, author_id, no_questions FROM `quiz` WHERE quiz_id = :quiz_id");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(404);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    // AUTHORIZATION CHECK: Ensure the user submitting is the author of the quiz
    if ((int)$quiz['author_id'] !== $userId) {
        http_response_code(401);
        echo json_encode(["error" => "Unauthorized: you cannot submit to this quiz"]);
        exit();
    }

    // Fetch all valid question IDs for this quiz
    $qStmt = $pdo->prepare("SELECT question_id FROM `quiz_question` WHERE quiz_id = :quiz_id");
    $qStmt->execute([':quiz_id' => $quizId]);
    $quizQuestions = $qStmt->fetchAll();

    $validQuestionIds = array_column($quizQuestions, 'question_id');
    $totalQuestions = count($validQuestionIds);

    // -----------------------------------------------------------------------------
    // 7. RIGOROUS VALIDATION (Incomplete, Duplicates, or Mismatched Questions)
    // -----------------------------------------------------------------------------
    if (count($submittedAnswers) !== $totalQuestions) {
        http_response_code(400);
        echo json_encode(["error" => "Incomplete submission: all questions must be answered"]);
        exit();
    }

    $submittedQIds = [];
    foreach ($submittedAnswers as $sub) {
        // Support both 'answer_id' and 'selected_answer_id' keys for compatibility
        $answerKey = isset($sub['selected_answer_id']) ? 'selected_answer_id' : 'answer_id';
        if (!isset($sub['question_id']) || !isset($sub[$answerKey])) {
            http_response_code(400);
            echo json_encode(["error" => "Invalid answer structure"]);
            exit();
        }
        $submittedQIds[] = (int)$sub['question_id'];
    }

    // Block duplicate question IDs in submission
    if (count($submittedQIds) !== count(array_unique($submittedQIds))) {
        http_response_code(400);
        echo json_encode(["error" => "Duplicate or invalid question submission"]);
        exit();
    }

    // Ensure submitted question IDs exactly match the quiz's valid question set
    sort($submittedQIds);
    sort($validQuestionIds);
    if ($submittedQIds !== $validQuestionIds) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid question or answer mapping"]);
        exit();
    }

    $score = 0;
    $evaluatedAnswers = [];

    foreach ($submittedAnswers as $sub) {
        $qId = (int)$sub['question_id'];
        $aId = (int)$sub[isset($sub['selected_answer_id']) ? 'selected_answer_id' : 'answer_id'];

        // Verify that the answer_id belongs to this question_id in the database
        $ansCheck = $pdo->prepare("SELECT answer_id, is_correct FROM `quiz_answer` WHERE answer_id = :answer_id AND question_id = :question_id");
        $ansCheck->execute([':answer_id' => $aId, ':question_id' => $qId]);
        $answerRecord = $ansCheck->fetch();

        if (!$answerRecord) {
            http_response_code(400);
            echo json_encode(["error" => "Invalid question or answer mapping"]);
            exit();
        }

        $isCorrect = ((int)$answerRecord['is_correct'] === 1) ? 1 : 0;
        if ($isCorrect === 1) {
            $score++;
        }

        $evaluatedAnswers[] = [
            'question_id'        => $qId,
            'selected_answer_id' => $aId,
            'is_correct'         => $isCorrect
        ];
    }

    // -----------------------------------------------------------------------------
    // 8. TRANSACTION: PERSIST ATTEMPT & MAPPED ANSWERS (+ LEGACY SCORE UPDATE)
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    try {
        // Insert into quiz_attempts
        $attemptStmt = $pdo->prepare("
            INSERT INTO `quiz_attempts` (`user_id`, `quiz_id`, `score`, `total`, `submitted_at`) 
            VALUES (:user_id, :quiz_id, :score, :total, NOW())
        ");
        $attemptStmt->execute([
            ':user_id' => $userId,
            ':quiz_id' => $quizId,
            ':score'   => $score,
            ':total'   => $totalQuestions
        ]);

        $attemptId = (int)$pdo->lastInsertId();

        // Insert each evaluated answer into attempts_answers
        $answerInsertStmt = $pdo->prepare("
            INSERT INTO `attempts_answers` (`attempt_id`, `question_id`, `selected_answer_id`, `is_correct`) 
            VALUES (:attempt_id, `question_id`, :selected_answer_id, :is_correct)
        ");

        // Corrected parameter binding insert query
        $answerInsertStmt = $pdo->prepare("
            INSERT INTO `attempts_answers` (`attempt_id`, `question_id`, `selected_answer_id`, `is_correct`) 
            VALUES (:attempt_id, :question_id, :selected_answer_id, :is_correct)
        ");

        foreach ($evaluatedAnswers as $ans) {
            $answerInsertStmt->execute([
                ':attempt_id'         => $attemptId,
                ':question_id'        => $ans['question_id'],
                ':selected_answer_id' => $ans['selected_answer_id'],
                ':is_correct'         => $ans['is_correct']
            ]);
        }

        // Update quiz score directly in legacy quiz table (preserving author ownership flow)
        $updateScore = $pdo->prepare("
            UPDATE `quiz` 
            SET attempt_score = :score 
            WHERE quiz_id = :quiz_id
        ");
        $updateScore->execute([
            ':score'   => $score,
            ':quiz_id' => $quizId
        ]);

        $pdo->commit();

    } catch (Exception $txEx) {
        $pdo->rollBack();
        throw $txEx;
    }

    // -----------------------------------------------------------------------------
    // 9. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message"    => "Quiz submitted successfully",
        "attempt_id" => $attemptId,
        "quiz_id"    => $quizId,
        "user_id"    => $userId,
        "score"      => $score,
        "total"      => $totalQuestions
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
//        "debug" => $e->getMessage()
    ]);
    exit();
}