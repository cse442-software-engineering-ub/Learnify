# Task 141 – Quiz deletion (frontend) task tests

These tests check quiz deletion against the deployed backend (`delete_quiz.php`,
`get_quiz.php` and `get_quizzes.php`). Test 5 also uses Chrome or Edge DevTools to
take the page offline so the delete request fails. No backend changes are needed.

Site: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login

**Prerequisites:** two student accounts. Student A owns three quizzes created for
these tests: `Delete this quiz`, `Delete this other quiz` and `Keep this quiz`
(each with at least one question). Student B owns one quiz. Note the ID of Student
B's quiz: log in as Student B, open **Quizzes**, click the quiz's title or
**Start Quiz**, and read the number at the end of the address (`#/take-quiz/<id>`).

**Opening a quiz:** on the **Quizzes** page, click the quiz's title (or its
**Start Quiz** button). The quiz page shows **QUIZ IN PROGRESS**, the quiz title and,
for quizzes you created, a red-outlined **Delete quiz** button beside **Exit quiz**.

## Happy path tests

**Test 1 – Successfully delete a quiz**
1. Log in as Student A and click **Quizzes** in the sidebar.
2. Open `Delete this quiz`.
3. Click **Delete quiz**. Verify a dialog titled **Delete Delete this quiz?** appears
   with **Cancel** and **Delete quiz** buttons.
4. Click **Delete quiz** in the dialog. Verify the button briefly reads **Deleting…**.
5. Verify the **Quizzes** page opens with the message **"Delete this quiz" was deleted.**
6. Verify `Delete this quiz` is no longer listed. Reload the page (F5) and verify it
   is still not listed.

## Alternate path tests

**Test 2 – Cancel quiz deletion**
1. Log in as Student A, click **Quizzes** and open `Keep this quiz`. Note its questions
   (use **Next question** to see each one).
2. Click **Delete quiz**. Verify the confirmation dialog appears.
3. Click **Cancel**. Verify the dialog closes and the quiz page is still shown.
4. Click **Quizzes** in the sidebar. Verify `Keep this quiz` is still listed.
5. Open `Keep this quiz` again. Verify it has the same questions as in step 1.

**Test 3 – Attempt to delete another student's quiz**
1. Log in as Student A and click **Quizzes**. Verify Student B's quiz is not listed.
2. Open `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/take-quiz/<Student B's quiz ID>`.
3. Verify the quiz loads and the only button beside the title is **Exit quiz**:
   there is no **Delete quiz** button, so no deletion dialog can be opened.

**Test 4 – Attempt to delete an already deleted quiz**
1. Log in as Student A, click **Quizzes** and open `Delete this other quiz`.
2. Copy the address from the address bar, open a new tab and paste it there.
   Both tabs now show the quiz.
3. In the new tab, click **Delete quiz**, then **Delete quiz** in the dialog. Verify the
   **Quizzes** page opens with **"Delete this other quiz" was deleted.** and the quiz is
   not listed.
4. Switch to the first tab. Verify it now shows the **Quizzes** page with the message
   **"Delete this other quiz" was deleted in another tab or window.**, the quiz is not
   listed, and no red error message is shown.
5. Reload both tabs. Verify `Delete this other quiz` does not reappear.

**Test 5 – Backend deletion failure**
1. Log in as Student A, click **Quizzes** and open `Keep this quiz`.
2. Press F12 and open the **Network** panel. In its toolbar, change the throttling
   dropdown (it shows **No throttling**) to **Offline**.
3. Click **Delete quiz**, then **Delete quiz** in the dialog.
4. Verify the dialog stays open and shows the red message
   **Unable to reach the quiz service. Check your connection and try again.**, the
   red button now reads **Try again**, and no "was deleted" message appears.
5. Change the throttling dropdown back to **No throttling**.
6. Click **Cancel**. Click **Quizzes** in the sidebar and verify `Keep this quiz` is
   still listed (the backend did not delete it).
7. To retry: open `Keep this quiz`, click **Delete quiz** and confirm. Verify the
   **Quizzes** page shows **"Keep this quiz" was deleted.** (Skip this step if the quiz
   is still needed.)

**Cleanup:** Tests 1, 4 and 5 delete only the quizzes created for them. Delete any of
the three test quizzes that remain from **Quizzes** → **…** → **Delete**.
