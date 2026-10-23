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
// 4. EXTRACT QUIZ ID
// -----------------------------------------------------------------------------
$rawQuizId = $_GET['quiz_id'] ?? null;

if (!is_string($rawQuizId) || !ctype_digit($rawQuizId) || strlen($rawQuizId) > 10 || (int)$rawQuizId <= 0) {
    http_response_code(400);
    echo json_encode(["error" => "Quiz ID not provided or invalid"]);
    exit();
}
$quizId = (int)$rawQuizId;

// -----------------------------------------------------------------------------
// 5. DATABASE CONNECTION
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

    // Only the author may delete a quiz
    $quizStmt = $pdo->prepare("SELECT author_id FROM `quiz` WHERE quiz_id = :quiz_id");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(404);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    if ((int)$quiz['author_id'] !== (int)$user['user_id']) {
        http_response_code(403);
        echo json_encode(["error" => "You can only delete quizzes you created"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 6. DELETE ANSWERS, QUESTIONS, THEN THE QUIZ (foreign keys have no cascade)
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    $pdo->prepare("
        DELETE quiz_answer FROM quiz_answer
        JOIN quiz_question ON quiz_answer.question_id = quiz_question.question_id
        WHERE quiz_question.quiz_id = :quiz_id
    ")->execute([':quiz_id' => $quizId]);
    $pdo->prepare("DELETE FROM quiz_question WHERE quiz_id = :quiz_id")->execute([':quiz_id' => $quizId]);
    $pdo->prepare("DELETE FROM quiz WHERE quiz_id = :quiz_id")->execute([':quiz_id' => $quizId]);

    $pdo->commit();

    http_response_code(200);
    echo json_encode(["message" => "Quiz deleted successfully", "quiz_id" => $quizId]);
    exit();

} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["error" => "Database error encountered."]);
    exit();
}
