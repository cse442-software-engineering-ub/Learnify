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
// 2. REQUEST METHOD CHECK (Accept PATCH or PUT)
// -----------------------------------------------------------------------------
$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'PATCH' && $method !== 'PUT') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed. Only PATCH/PUT requests are accepted."]);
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
// 5. PARSE JSON REQUEST BODY
// -----------------------------------------------------------------------------
$rawInput = file_get_contents('php://input');
$inputData = json_decode($rawInput, true);

if (!is_array($inputData)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid JSON request body"]);
    exit();
}

// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION & AUTHORIZATION VERIFICATION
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

    // Fetch quiz to verify existence
    $quizStmt = $pdo->prepare("SELECT quiz_id, author_id, title, description, course FROM `quiz` WHERE quiz_id = :quiz_id");
    $quizStmt->execute([':quiz_id' => $quizId]);
    $quiz = $quizStmt->fetch();

    if (!$quiz) {
        http_response_code(404);
        echo json_encode(["error" => "Quiz not found"]);
        exit();
    }

    // STRICT AUTHORIZATION: Only the original quiz author can update it.
    if ((int)$quiz['author_id'] !== $userId) {
        http_response_code(403);
        echo json_encode(["error" => "Unauthorized action: you are not the author of this quiz"]);
        exit();
    }

    // -----------------------------------------------------------------------------
    // 7. VALIDATION OF INPUT FIELDS
    // -----------------------------------------------------------------------------
    if (isset($inputData['title'])) {
        if (trim($inputData['title']) === '') {
            http_response_code(400);
            echo json_encode(["error" => "Required field 'title' cannot be empty"]);
            exit();
        }
    }

    if (isset($inputData['questions']) && is_array($inputData['questions'])) {
        foreach ($inputData['questions'] as $q) {
            if (isset($q['answers'])) {
                if (!is_array($q['answers']) || count($q['answers']) === 0) {
                    http_response_code(400);
                    echo json_encode(["error" => "Each question must include at least one answer choice"]);
                    exit();
                }

                $hasCorrect = false;
                foreach ($q['answers'] as $ans) {
                    if (isset($ans['is_correct']) && (int)$ans['is_correct'] === 1) {
                        $hasCorrect = true;
                        break;
                    }
                }

                if (!$hasCorrect && (!isset($q['question_id']) || $q['question_id'] === null)) {
                    http_response_code(400);
                    echo json_encode(["error" => "Each question must have at least one correct answer selected"]);
                    exit();
                }
            }
        }
    }

    // -----------------------------------------------------------------------------
    // 8. DATABASE TRANSACTION FOR UPDATES
    // -----------------------------------------------------------------------------
    $pdo->beginTransaction();

    $addedQuestions = 0;
    $updatedQuestions = 0;
    $updatedAnswers = 0;

    $newTitle = $quiz['title'];
    $newDesc = $quiz['description'];
    $newCourse = $quiz['course'];

    $metadataUpdated = false;
    $updateFields = [];
    $params = [':quiz_id' => $quizId];

    if (isset($inputData['title'])) {
        $newTitle = trim($inputData['title']);
        $updateFields[] = "title = :title";
        $params[':title'] = $newTitle;
        $metadataUpdated = true;
    }
    if (isset($inputData['description'])) {
        $newDesc = trim($inputData['description']);
        $updateFields[] = "description = :description";
        $params[':description'] = $newDesc;
        $metadataUpdated = true;
    }
    if (isset($inputData['course'])) {
        $newCourse = trim($inputData['course']);
        $updateFields[] = "course = :course";
        $params[':course'] = $newCourse;
        $metadataUpdated = true;
    }

    // NOTE: author_id is explicitly excluded from updates to prevent ownership hijacking
    if (!empty($updateFields)) {
        $sql = "UPDATE `quiz` SET " . implode(", ", $updateFields) . " WHERE quiz_id = :quiz_id";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
    }

    // B. Process Questions and Answers if provided
    if (isset($inputData['questions']) && is_array($inputData['questions'])) {
        foreach ($inputData['questions'] as $qData) {
            $qId = $qData['question_id'] ?? null;
            $qBody = $qData['body'] ?? null;
            $answers = $qData['answers'] ?? [];

            if ($qId === null) {
                // Add New Question
                $maxOrdStmt = $pdo->prepare("SELECT COALESCE(MAX(question_order), 0) + 1 AS next_ord FROM `quiz_question` WHERE quiz_id = :quiz_id");
                $maxOrdStmt->execute([':quiz_id' => $quizId]);
                $nextOrd = $maxOrdStmt->fetch()['next_ord'];

                $insQ = $pdo->prepare("INSERT INTO `quiz_question` (quiz_id, body, question_order) VALUES (:quiz_id, :body, :order)");
                $insQ->execute([
                    ':quiz_id' => $quizId,
                    ':body'    => $qBody ?? 'New Question',
                    ':order'   => $nextOrd
                ]);
                $newQId = $pdo->lastInsertId();
                $addedQuestions++;

                $ansOrder = 1;
                foreach ($answers as $a) {
                    $insA = $pdo->prepare("INSERT INTO `quiz_answer` (question_id, body, is_correct, answer_order) VALUES (:q_id, :body, :is_corr, :order)");
                    $insA->execute([
                        ':q_id'    => $newQId,
                        ':body'    => $a['body'] ?? 'Choice',
                        ':is_corr' => (int)($a['is_correct'] ?? 0),
                        ':order'   => $ansOrder++
                    ]);
                }
            } else {
                // Verify that the existing question belongs to this quiz
                $chkQ = $pdo->prepare("SELECT question_id FROM `quiz_question` WHERE question_id = :q_id AND quiz_id = :quiz_id");
                $chkQ->execute([':q_id' => (int)$qId, ':quiz_id' => $quizId]);
                if (!$chkQ->fetch()) {
                    continue;
                }

                if ($qBody !== null) {
                    $updQ = $pdo->prepare("UPDATE `quiz_question` SET body = :body WHERE question_id = :q_id AND quiz_id = :quiz_id");
                    $updQ->execute([
                        ':body'    => $qBody,
                        ':q_id'    => (int)$qId,
                        ':quiz_id' => $quizId
                    ]);
                    $updatedQuestions++;
                }

                if (!empty($answers)) {
                    foreach ($answers as $a) {
                        $aId = $a['answer_id'] ?? null;
                        if ($aId !== null) {
                            $chkA = $pdo->prepare("SELECT answer_id FROM `quiz_answer` WHERE answer_id = :a_id AND question_id = :q_id");
                            $chkA->execute([':a_id' => (int)$aId, ':q_id' => (int)$qId]);
                            if (!$chkA->fetch()) {
                                continue;
                            }

                            $ansFields = [];
                            $ansParams = [':a_id' => (int)$aId, ':q_id' => (int)$qId];

                            if (isset($a['body'])) {
                                $ansFields[] = "body = :body";
                                $ansParams[':body'] = $a['body'];
                            }
                            if (isset($a['is_correct'])) {
                                $ansFields[] = "is_correct = :is_correct";
                                $ansParams[':is_correct'] = (int)$a['is_correct'];
                            }

                            if (!empty($ansFields)) {
                                $updA = $pdo->prepare("UPDATE `quiz_answer` SET " . implode(", ", $ansFields) . " WHERE answer_id = :a_id AND question_id = :q_id");
                                $updA->execute($ansParams);
                                $updatedAnswers++;
                            }
                        }
                    }
                }
            }
        }
    }

    $countStmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM `quiz_question` WHERE quiz_id = :quiz_id");
    $countStmt->execute([':quiz_id' => $quizId]);
    $totalQ = $countStmt->fetch()['cnt'];

    $updCount = $pdo->prepare("UPDATE `quiz` SET no_questions = :cnt WHERE quiz_id = :quiz_id");
    $updCount->execute([':cnt' => $totalQ, ':quiz_id' => $quizId]);

    $pdo->commit();

    // -----------------------------------------------------------------------------
    // 9. BUILD & RETURN SUCCESS RESPONSE
    // -----------------------------------------------------------------------------
    http_response_code(200);

    if ($metadataUpdated && $addedQuestions === 0 && $updatedQuestions === 0 && $updatedAnswers === 0) {
        echo json_encode([
            "message"     => "Quiz updated successfully",
            "quiz_id"     => (int)$quizId,
            "title"       => $newTitle,
            "description" => $newDesc,
            "course"      => $newCourse
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    } else {
        $response = [
            "message" => "Quiz updated successfully",
            "quiz_id" => (int)$quizId
        ];
        if ($addedQuestions > 0) {
            $response["added_questions"] = $addedQuestions;
        }
        if ($updatedQuestions > 0) {
            $response["updated_questions"] = $updatedQuestions;
        }
        if ($updatedAnswers > 0) {
            $response["updated_answers"] = $updatedAnswers;
        }
        echo json_encode($response, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
    exit();

} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode([
        "error" => "Database error encountered.",
        "debug" => $e->getMessage()
    ]);
    exit();
}