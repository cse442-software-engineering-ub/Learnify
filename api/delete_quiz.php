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
// 3. AUTHENTICATION (CHECK auth_token COOKIE)
// -----------------------------------------------------------------------------
$authToken = $_COOKIE['auth_token'] ?? null;

if ($authToken === null || trim($authToken) === '') {
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. EXTRACT QUIZ ID (Support both query parameters and clean URLs)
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

    $userId = (int)$user['user_id'];

    // -----------------------------------------------------------------------------
    // 6. CHECK IF QUIZ EXISTS & VERIFY AUTHORSHIP
    // -----------------------------------------------------------------------------
    $quizStmt = $pdo->prepare("SELECT quiz_id, author_id FROM `quiz` WHERE quiz_id = :quiz_id");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(404);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    // Verify that the quiz belongs to the authenticated user
    if ((int)$quiz['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized action: you are not the author of this quiz"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. TRANSACTION-BASED SECURE CASCADE DELETION
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    // Fetch all question IDs associated with this quiz
    $qStmt = $pdo->prepare("SELECT question_id FROM `quiz_question` WHERE quiz_id = :quiz_id");
    $qStmt->execute([':quiz_id' => $quizId]);
    $questions = $qStmt->fetchAll();

    if (!empty($questions)) {
        $questionIds = array_column($questions, 'question_id');

        // Delete answers associated with these questions
        $inClause = implode(',', array_fill(0, count($questionIds), '?'));
        $delAnswers = $pdo->prepare("DELETE FROM `quiz_answer` WHERE question_id IN ($inClause)");
        $delAnswers->execute($questionIds);

        // Delete questions associated with the quiz
        $delQuestions = $pdo->prepare("DELETE FROM `quiz_question` WHERE quiz_id = ?");
        $delQuestions->execute([$quizId]);
    }

    // Finally, delete the quiz record itself
    $delQuiz = $pdo->prepare("DELETE FROM `quiz` WHERE quiz_id = :quiz_id");
    $delQuiz->execute([':quiz_id' => $quizId]);

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 8. SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);
    echo json_encode([
        "message" => "Quiz deleted successfully",
        "quiz_id" => $quizId
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();

} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered during deletion.",
        "debug" => $e->getMessage()
    ]);
    exit();
}