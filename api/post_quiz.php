<?php
/*
API Input Example:
{
  "title": "<title>",
  "description": "<desc>",
  "course": "<course name>",
  "questions": [
    {
      "question_body": "<question_body>",
      "answers": [
        {
          "body": "<answer_body>",
          "is_correct": true
        },
        {
          "body": "<answer_body>",
          "is_correct": true
        },
        {
          "body": "<answer_body>",
          "is_correct": false
        },
        {
          "body": "<answer_body>",
          "is_correct": false
        }
      ]
    },

    {
      "question_body": "<question_2_body>",
      "answers": [
        {
          "body": "<answer_body>",
          "is_correct": true
        },
        {
          "body": "<answer_body>",
          "is_correct": true
        },
        {
          "body": "<answer_body>",
          "is_correct": false
        },
        {
          "body": "<answer_body>",
          "is_correct": false
        }
      ]
    }
  ]
}
*/

// -----------------------------------------------------------------------------
// 1. HELPER FUNCTIONS
// -----------------------------------------------------------------------------


class Quiz {
    public $title;
    public $description;
    public $course;
    public $questions;

    public function init() {
        $this->title = null;
        $this->description = null;
        $this->course = null;
        $this->questions = null;
    }
}

class Answer {
    public $body;
    public $is_correct;

    public function init() {
        $this->body = null;
        $this->is_correct = null;
    }
}

class Question {
    public $body;
    public $answers;
    
    public function init() {
        $this->body = null;
        $this->answers = null;
    }
}

$quiz = new Quiz();
$quiz->init();
$questions = [];

function getAnswers($rawAnswers) {
    $hasCorrect = False;

    $answers = [];
    foreach ($rawAnswers as $rawAnswer) {
        $answer = new Answer();
        $answer->init();
        $answer->body = $rawAnswer['body'];
        $answer->is_correct = $rawAnswer['is_correct'];

        // Test 16 - Is_Correct is not boolean
        if ($answer->is_correct != "true" && $answer->is_correct != "false") { // JSON is case-sensitive
            http_response_code(400);
            echo json_encode(['error' => 'is_correct values for questions must be true or false']);
            exit();
        }

        array_push($answers, $answer);

        // Test 15 - Answer body too long
        if (strlen($answer->body) > 50) {
            http_response_code(400);
            echo json_encode(['error' => 'Answer body must not exceed 50 characters']);
            exit();
        }

        // Test 4 - Reject quiz containing question without correct answer(s)
        if ($answer->is_correct) {
            $hasCorrect = true;
        }
    }
    // Test 4 - Reject quiz containing question without correct answer(s)
    if (!$hasCorrect) {
        http_response_code(400);
        echo json_encode(['error' => 'Quiz has question(s) without at least one correct answer']);
        exit();
    }

    return $answers;
}

function getQuestions($rawQuestions) {
    $questions = [];
    foreach ($rawQuestions as $rawQuestion) {
        $question = new Question();
        $question->init();
        $question->body = $rawQuestion['question_body'];

        // Test 14 - Question body too long
        if (strlen($question->body) > 150) {
            http_response_code(400);
            echo json_encode(['error' => 'Question body must not exceed 150 characters']);
            exit();
        }

        // Test 5 - Reject quiz with missing fields
        if (is_null($rawQuestion['answers'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Request is missing fields']);
            exit();
        }

        $answers = getAnswers($rawQuestion['answers']);

        $question->answers = $answers;
        $rawQuestion['question_body'];
        array_push($questions, $question);
    }

    return $questions;
}

function printQuizInformation($quiz) {
    echo "TITLE: " . $quiz->title . "\n";
    echo "DESCRIPTION: " . $quiz->description . "\n";
    echo "NUMBER OF QUESTIONS: " . count($quiz->questions) . "\n";
    echo "=== QUESTIONS ===\n";
    foreach (range(0, (count($quiz->questions)) -1) as $i) {
        echo "Question " . $i . " Body: " . $quiz->questions[$i]->body . "\n";

        $q = $quiz->questions[$i];
        foreach(range(0, (count($q->answers)) -1) as $j) {
            echo "\tAnswer " . $j . " Body: " . $q->answers[$j]->body . "\n";
            echo "\tIs correct?: ";

            if (is_null($q->answers[$j]->is_correct)) { // PHP treats false as null so this comes first.
                echo "Null\n";
            }
            elseif ($q->answers[$j]->is_correct === true) {
                echo "True\n";
            }
            else { 
                echo "False\n";
            }

            echo "\n";
        }
    }
}

// -----------------------------------------------------------------------------
// 2. SECURITY HEADERS
// -----------------------------------------------------------------------------
header("Content-Type: application/json; charset=UTF-8");

// Prevent MIME-sniffing
header("X-Content-Type-Options: nosniff");

// Additional recommended security headers for API endpoints
header("X-Frame-Options: DENY");
header("X-XSS-Protection: 1; mode=block");

// Start session securely for XSRF token handling
if (session_status() === PHP_SESSION_NONE) {
    session_start([
        'cookie_httponly' => true,
        'cookie_samesite' => 'Lax'
    ]);
}

// -----------------------------------------------------------------------------
// 3. REQUEST METHOD CHECK
// -----------------------------------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["message" => htmlspecialchars("Method not allowed. Only POST requests are accepted.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 4. PARSE INPUT DATA
// -----------------------------------------------------------------------------

$input =$_POST;
if (empty($input)) {$rawInput = file_get_contents("php://input");
    $input = json_decode($rawInput, true) ?? [];
}

$rawTitle =$input['title'] ?? null;
$rawDescription =$input['description'] ?? null;
$rawCourse =$input['course'] ?? null;
$rawQuestions =$input['questions'] ?? null;

$quiz = new Quiz();
$quiz->title = $rawTitle;
$quiz->description = $rawDescription;
$quiz->course = $rawCourse;
$quiz->questions = getQuestions($rawQuestions);

// -----------------------------------------------------------------------------
// 5. XSRF / CSRF PROTECTION CHECK
// -----------------------------------------------------------------------------
// $xsrfToken = $_SERVER['HTTP_X_XSRF_TOKEN'] ?? $input['csrf_token'] ?? null;

// Verify XSRF token against session token (if session exists/initialized)
//if (!isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], (string)$xsrfToken)) {
//    http_response_code(403);
//    echo json_encode(["message" => htmlspecialchars("Invalid or missing XSRF token.", ENT_QUOTES, 'UTF-8')]);
//    exit();
//}

// -----------------------------------------------------------------------------
// 6. PARAMETER CHECKS
// -----------------------------------------------------------------------------

// Test 10 - Reject completely malformed request
if (!json_validate($rawInput)) {
    http_response_code(400);
    echo json_encode(['error' => 'Input is not valid JSON']);
    exit();
}

// Test 11 - Quiz title too long (100 chars)
if (strlen($quiz->title) > 100) {
    http_response_code(400);
    echo json_encode(['error' => 'Quiz title must not exceed 100 characters']);
    exit();
}

// Test 12 - Description too long (150 chars)
if (strlen($quiz->description) > 150) {
    http_response_code(400);
    echo json_encode(['error' => 'Quiz description must not exceed 150 characters']);
    exit();
}

// Test 13 - Course too long (45 chars)
if (strlen($quiz->course) > 45) {
    http_response_code(400);
    echo json_encode(['error' => 'Course name must not exceed 45 characters']);
    exit();
}

// Test 5 - Reject quiz with missing fields
if ($rawTitle === null || $rawDescription == null || $rawCourse == null || $rawQuestions == null) {
    http_response_code(400);
    echo json_encode(['error' => 'Request is missing fields']);
    exit();
}

// Test 3 - Reject quiz without questions
if ($quiz->questions == []) {
    http_response_code(400);
    echo json_encode(['error' => 'Quiz does not have questions']);
    exit();
}

foreach(range(0, (count($quiz->questions)-1)) as $i) {
    $question = $quiz->questions[$i];

    // Test 17 - Reject quiz with missing answers
    if ($question->answers == []) {
        http_response_code(400);
        echo json_encode(['error' => 'Questions must have answers']);
        exit();
    }

    // Test 5 - Reject quiz with missing fields
    if ($question->answers === null) {
        http_response_code(400);
        echo json_encode(['error' => 'Request is missing fields']);
        exit();
    }
}


// -----------------------------------------------------------------------------
// 6. DATABASE CONNECTION
// -----------------------------------------------------------------------------
$configFile = __DIR__ . '/db_config.php';
if (file_exists($configFile)) {
    require_once $configFile;
}

$host    =$dbHost ?? 'localhost';
$dbname  =$dbName ?? 'cse442_2026_fall_team_t_db';
$db_user =$dbUser ?? 'jianhuid';
$db_pass =$dbPass ?? '50635573';
$dsn     = "mysql:host=$host;dbname=$dbname;charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $db_user,$db_pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false // Native prepared statements
    ]);
    $pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true); // Need to stringify integer results to receive them as values
} catch (PDOException $e) {
    echo $e;
    http_response_code(500);
    echo json_encode(["error" => htmlspecialchars("Database connection error.", ENT_QUOTES, 'UTF-8')]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. VERIFY AUTHENTICATION & AUTHORIZATION
// -----------------------------------------------------------------------------

// Test 7: No auth token
$auth_token = $_COOKIE["auth_token"];
//echo "Auth token: " . $_COOKIE["auth_token"];
$stmt =$pdo->prepare("SELECT * FROM `user` WHERE auth_token = :auth_token");

$found = $stmt->execute([':auth_token' =>$auth_token]);
$user = $stmt->fetch();

if ($user == null) { // User not authenticated
    http_response_code(401);
    echo json_encode(["error" => "User not authenticated"]);
    exit();
}

// -----------------------------------------------------------------------------
// 7. INSERT QUIZ INFO INTO DATABASE
// -----------------------------------------------------------------------------

/* quiz_id integer AUTO_INCREMENT primary key,
  author_id integer,
  created_at datetime not null,
  title varchar(100) not null,
  no_questions integer not null,
  `description` varchar(150),
  is_draft boolean not null,
  attempt_score float(5,2),
  constraint user_creates_quiz foreign key (author_id) references `user` (user_id) */

// User id is $user['user_id']

// Get information needed to insert into quiz
$author_id = $user['user_id'];
date_default_timezone_set("America/New_York");
$created_at = date ('Y-m-d H:i:s');
$title = $quiz->title;
$no_questions = count($quiz->questions);
$descr = $quiz->description;

// Insert the quiz information into the database
$create_quiz_stmt = $pdo->prepare("INSERT INTO quiz (author_id, created_at, title, no_questions, `description`, is_draft) VALUES (:author_id, :created_at, :title, :no_questions, :descr, FALSE);");
$create = $get_user_info_stmt->execute([":author_id" => $author_id, ":created_at" => $created_at, ":title" => $quiz->title, "no_questions" => $no_questions, ":descr" => $quiz->description]);
$created = $create_quiz_stmt->fetch();
echo $created['quiz_id'];

/*
// Get the user info of the user with the provided email
$get_user_info_stmt = $pdo->prepare("SELECT user_info.user_id, user_info.first_name, user_info.last_name, `user`.email FROM user_info JOIN `user` ON user_info.user_id WHERE `user`.user_id = user_info.user_id AND `user`.email = :email;");
$found = $get_user_info_stmt->execute([":email" => $rawEmail]);
$user_info = $get_user_info_stmt->fetch();

// See if the user is already registered for this course
$get_course_enrollment_stmt = $pdo->prepare("SELECT * FROM course_enrollment WHERE user_id = :user_id AND course_id = :course_id");
$found = $get_course_enrollment_stmt->execute([":user_id" => $user_info['user_id'], ":course_id" => $rawCourseID]);
$course_enrollment = $get_course_enrollment_stmt->fetch();

$success = False;
if ($user_info == null) {
    http_response_code(400);
    echo json_encode(["error" => "User not registered on Learnify"]);
}

elseif ($user_info['first_name'] != $rawFirstName || $user_info['last_name'] != $rawLastName) {
    http_response_code(400);
    echo json_encode([["error" => "Name and email do not match records"], 
    ["request_first" => $rawFirstName],
    ["request_last" => $rawLastName],
    ["record_first" => $user_info['first_name']],
    ["record_last" => $user_info['last_name']]
    ]);
}

elseif ($course_enrollment != null) { // User already registered
    http_response_code(400);
    echo json_encode(["error" => "User already registered for course"]);
}

else { // Everything looks good. Add to database
}
*/