<?php

// -----------------------------------------------------------------------------
// 1. CLASSES
// -----------------------------------------------------------------------------
class Quiz {
    public $title;
    public $description;
    public $course;
    public $questions; // Associative array

    public function init() {
        $this->title = null;
        $this->description = null;
        $this->course = null;
        $this->questions = null; 
    }

    public function set($title, $description, $course, $questions, $has_checks) {
        // Test 11 - Quiz title too long (100 chars)
        if ($has_checks && mb_strlen($title, 'UTF-8') > 100) {
            http_response_code(400);
            echo json_encode(['error' => 'Quiz title must not exceed 100 characters']);
            exit();
        }

        // Test 12 - Description too long (150 chars)
        if ($has_checks && mb_strlen($description, 'UTF-8') > 150) {
            http_response_code(400);
            echo json_encode(['error' => 'Quiz description must not exceed 150 characters']);
            exit();
        }


        // Test 13 - Course too long (45 chars)
        if ($has_checks && mb_strlen($course, 'UTF-8') > 45) {
            http_response_code(400);
            echo json_encode(['error' => 'Course name must not exceed 45 characters']);
            exit();
        }

        $this->title = $title;
        $this->description = $description;
        $this->course = $course;
        $this->questions = getQuestions($questions, $has_checks);
    }
}

class Answer {
    public $body;
    public $is_correct; // boolean: 0 or 1

    public function init() {
        $this->body = null;
        $this->is_correct = null;
    }
}

class Question {
    public $body;
    public $answers; // Associative array
    
    public function init() {
        $this->body = null;
        $this->answers = null;
    }
}

// -----------------------------------------------------------------------------
// 2. HELPER FUNCTIONS
// -----------------------------------------------------------------------------
function getAnswers($rawAnswers, $has_checks) {
    $hasCorrect = False;

    $answers = [];
    foreach ($rawAnswers as $rawAnswer) {
        $answer = new Answer();
        $answer->init();
        $answer->body = $rawAnswer['body'];
        $answer->is_correct = $rawAnswer['is_correct'];

        // Task 70 Test 16 - Is_Correct is not boolean
        if ($has_checks && $answer->is_correct != 1 && $answer->is_correct != 0) {
            http_response_code(400);
            echo json_encode(['error' => 'is_correct values for questions must be true or false']);
            exit();
        }

        array_push($answers, $answer);

        // Task 70 Test 15 - Answer body too long
        if ($has_checks && mb_strlen($answer->body, 'UTF-8') > 50) {
            http_response_code(400);
            echo json_encode(['error' => 'Answer body must not exceed 50 characters']);
            exit();
        }

        // Task 70 Test 4 - Reject quiz containing question without correct answer(s)
        if ($has_checks && $answer->is_correct) {
            $hasCorrect = true;
        }
    }

    // Task 70 Test 17 - Reject quiz with missing answers
    if ($has_checks && $rawAnswers == []) {
        http_response_code(400);
        echo json_encode(['error' => 'Questions must have answers']);
        exit();
    }

    // Test 4 - Reject quiz containing question without correct answer(s)
    if ($has_checks && !$hasCorrect) {
        http_response_code(400);
        echo json_encode(['error' => 'Quiz has question(s) without at least one correct answer']);
        exit();
    }

    return $answers;
}


function getQuestions($rawQuestions, $has_checks) {
    $questions = [];
    foreach ($rawQuestions as $rawQuestion) {
        $question = new Question();
        $question->init();
        $question->body = $rawQuestion['question_body'];

        // Task 70 Test 14 - Question body too long
        if ($has_checks && mb_strlen($question->body, 'UTF-8') > 150) {
            http_response_code(400);
            echo json_encode(['error' => 'Question body must not exceed 150 characters']);
            exit();
        }

        // Task 70 Test 5 - Reject quiz with missing fields
        if ($has_checks && is_null($rawQuestion['answers'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Request is missing fields']);
            exit();
        }

        $answers = getAnswers($rawQuestion['answers'], $has_checks);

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
