# Task 139 – Add questions to an existing quiz (frontend) task tests

These tests check the Edit Quiz page against the deployed backend
(`get_quiz_edit.php`, `update_quiz.php` and `get_quizzes.php`). Test 5 also uses
Chrome or Edge DevTools to make the save request fail. No backend changes are needed.

Site: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login

**Prerequisites:** two student accounts. Student A owns at least one quiz with one
or more questions; Student B owns a separate quiz. Note the ID of Student B's quiz:
log in as Student B, open **Quizzes**, click **…** on the quiz, choose **Edit**, and
read the number at the end of the address (`#/edit-quiz/<id>`).

**Opening the editor** (used by Tests 1–3 and 5): log in as Student A, click
**Quizzes** in the sidebar, click the **…** button on Student A's quiz and choose **Edit**.

## Happy path tests

**Test 1 – Successfully add one question**
1. Open the editor. Note how many questions the quiz has (N).
2. Click **Add Question**. Verify a new card **Question N+1** appears with an
   **Unsaved** label, an empty question field and four empty options.
3. Enter the question `What is 2 + 2?` and the options `3`, `4`, `5`, `6`.
4. Select the radio button beside `4`. Verify only `4` shows the green **CORRECT** badge.
5. Click **Save Changes**. Verify the green message
   **Quiz saved. 1 new question was added.** appears and the **Unsaved** label is gone.
6. Go back to **Quizzes**, click **…** on the quiz and choose **Edit**.
   Verify **Question N+1** shows `What is 2 + 2?` with `4` marked **CORRECT**.

**Test 2 – Successfully add multiple questions**
1. Open the editor. Note the number of questions (N).
2. Click **Add Question**. Enter `What color is the sky?` with options `Blue`, `Green`,
   `Red`, `Yellow` and select `Blue`.
3. Click **Add Question** again. Enter `How many legs does a spider have?` with options
   `6`, `8`, `10`, `4` and select `8`.
4. Verify **Question N+1** still shows `Blue` as **CORRECT** and **Question N+2** shows `8`.
5. Click **Save Changes**. Verify **Quiz saved. 2 new questions were added.** appears.
6. Reopen the quiz through **Quizzes** → **…** → **Edit**. Verify both questions are
   present in that order with their answers and correct choices.

## Alternate path tests

**Test 3 – Add a question without required information**
1. Open the editor and note the number of questions (N).
2. Click **Add Question**. Leave the question text empty.
3. Enter the options `A`, `B`, `C`, `D` and select `A`.
4. Click **Save Changes**. Verify the red message
   **Fix the highlighted fields before saving the quiz.** appears at the top, the empty
   question field has a red border, and **Enter a question.** appears beneath it.
5. Verify no green confirmation appears.
6. Reload the page (F5). Verify the quiz still has N questions.

**Test 4 – Attempt to edit another student's quiz**
1. Log in as Student A and click **Quizzes**. Verify Student B's quiz is not listed,
   so there is no **…** menu or **Edit** action for it.
2. Open `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/edit-quiz/<Student B's quiz ID>`.
3. Verify the page shows **You can only edit quizzes you created.** and an
   **All quizzes** button, with no quiz fields, **Add Question** or **Save Changes** buttons.

**Test 5 – Backend save failure**
1. Open the editor and note the number of questions (N).
2. Click **Add Question**. Enter `Retry question?` with options `Yes`, `No`, `Maybe`,
   `Never` and select `Yes`.
3. Press F12, open the **Network** panel, press Ctrl+Shift+P, type `Show Network
   request blocking`, press Enter, click **+** in the panel that opens, enter
   `update_quiz.php` and click **Add**.
4. Click **Save Changes**. Verify the red message
   **Unable to reach the quiz service. Check your connection and try again.** appears
   and no green confirmation appears.
5. Verify `Retry question?`, its four options and the `Yes` **CORRECT** badge are still
   shown with the **Unsaved** label.
6. In **Network request blocking**, untick `update_quiz.php`.
7. Click **Save Changes** again without changing anything. Verify
   **Quiz saved. 1 new question was added.** appears.
8. Reload the page. Verify the quiz has N+1 questions and `Retry question?` appears once.

**Cleanup:** the backend cannot delete single questions. Remove the questions added
by these tests by deleting the test quiz (**Quizzes** → **…** → **Delete**) and
recreating it, or ask the database owner to remove only those rows.
