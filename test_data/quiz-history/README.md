# Quiz history manual checks

Run `php -l api/submit_quiz.php` where PHP is available before the connected
checks below. No schema migration is required.

The existing schema stores only the latest score per quiz. History totals use
the current question count, and dates use quiz creation time. Separate attempt
records and submission timestamps are outside this fix.

## Connected manual checks

1. Sign in to a test account, create a quiz, answer every question, and submit.
   Open **View quiz history** and verify that its title and score appear.
   Refresh and verify the entry remains. Verify the quiz list shows that score
   as its latest score as well.
2. Retake the same quiz with a different score. Verify one history entry remains
   for the quiz and shows the new score. A score of zero must still appear.
3. Verify submission did not change the quiz's author or creation time.
4. With two test accounts that have completed quizzes, verify each account's
   history contains only its own completed quizzes. Request
   `api/quiz_history.php?attempt_id=<other-account-quiz-id>` and verify HTTP 404.
   The quiz owner's request should return HTTP 200 and the same data as its
   history entry. Submitting to another account's quiz must be rejected.
5. Without an authentication cookie, verify HTTP 401.
6. An account with no completed quizzes should receive `{"attempts":[]}` and see
   **You have not completed any quizzes yet.**
