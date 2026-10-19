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
    //var_dump($rawAnswers);
    $answers = [];
    foreach ($rawAnswers as $rawAnswer) {
        $answer = new Answer();
        $answer->init();
        $answer->body = $rawAnswer['body'];
        $answer->is_correct = $rawAnswer['is_correct'];
        array_push($answers, $answer);
    }
    return $answers;
}

function getQuestions($rawQuestions) {
    $questions = [];
    foreach ($rawQuestions as $rawQuestion) {
        $question = new Question();
        $question->init();
        $question->body = $rawQuestion['question_body'];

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

//printQuizInformation($quiz);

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

/*foreach ($quiz->questions as $question) {
    var_dump($question);

    if (is_null($question->answers) || $question->answers == []) {
        echo "It's empty";
    }
}*/


// -----------------------------------------------------------------------------
// 5. LENGTH CHECKS
// -----------------------------------------------------------------------------
// Test 8: Course ID Too Long
if ((strlen($rawCourseID) > 10 && $rawCourseID[0] != "-") || strlen($rawCourseID) > 11) {
    http_response_code(400);
    echo json_encode(['error' => 'Course ID too long']);
    exit();
}

// Test 9: First name too long
if (strlen($rawFirstName) > 50) {
    http_response_code(400);
    echo json_encode(['error' => 'First name too long']);
    exit();
}

// Test 10: Last name too long
if (strlen($rawLastName) > 50) {
    http_response_code(400);
    echo json_encode(['error' => 'Last name too long']);
    exit();
}

// Test 11: Email too long
if (strlen($rawEmail) > 254) {
    http_response_code(400);
    echo json_encode(['error' => 'Email too long']);
    exit();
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

// Test 6: Unauthorized Course Registration from Student
if ($user['role'] == "Student") {
    http_response_code(403);
    echo json_encode(["error" => "User not authorized"]);
    exit();
}

// Test 13: Unauthorized Course Registration (Professor)
if ($user['role'] == "Professor") {
    http_response_code(403);
    $get_professor_id_stmt = $pdo->prepare("SELECT professor_id FROM course WHERE course_id = :course_id;");
    $found = $get_professor_id_stmt->execute([":course_id" => $rawCourseID]);
    $professor_id_result = $get_professor_id_stmt->fetch();
    $professor_id = $professor_id_result["professor_id"];

    if ($professor_id != $user["user_id"]) {
        echo json_encode(["error" => "User not authorized"]);
        exit();
    }
}

// -----------------------------------------------------------------------------
// 7. ADD STUDENT REGISTRATION TO DATABASE
// -----------------------------------------------------------------------------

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
