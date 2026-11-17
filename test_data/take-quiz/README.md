# Task 77 – Take Quiz frontend task tests

These tests check the Take Quiz page using Chrome or Edge network overrides.
Each JSON file in this folder is a `get_quiz.php` response to paste into the override.
No backend changes or database data are needed.

**Setting the override** (used by every test):

1. Open Developer Tools (F12), go to the **Network** panel and reload the page.
2. Right-click the `get_quiz.php?quiz_id=500` request and choose **Override content**.
   If DevTools asks for a folder for overrides, choose any empty folder and click **Allow**.
3. Replace the override's contents with the named file from this folder, then save it (Ctrl+S).
4. Reload the page.

Start each test in a **new tab** and remove the override when finished. The page saves
answers for the open tab, so reusing a tab can carry answers between tests.

Log in with the student account `UserStory26@gmail.com` and the password `UserStory26Password!`.
Every test uses this link:
https://cattle.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/take-quiz/500

## Happy path tests

**Test 1 – Display quiz taking page**
1. Log in, then open the link.
2. Set the network override for `get_quiz.php` using `quiz_two_questions.json`.
3. Verify the page shows a purple **QUIZ IN PROGRESS** label, an **Exit quiz** button, the title **Two Question Quiz**,
   and **Question 1 of 2** with **0 of 2 answered**.
4. Verify that the question card is headed **Question 1**. It shows the question
   *Which organelle is primarily responsible for cellular respiration?* and the choices
   Mitochondrion, Nucleus, Ribosome and Golgi apparatus, each with an empty radio button.
5. Click **Next question**. Verify the card is headed **Question 2**. It shows
   *Which planet is closest to the sun?* and the choices Venus, Mercury, Earth and Mars.
6. Verify that the **Your progress** area shows buttons 1 and 2 and a purple, clickable **Submit quiz** button.

**Test 2 – Select answers for multiple questions**
1. Log in, open the link, and override `get_quiz.php` with `quiz_two_questions.json`.
2. Select **Mitochondrion**, click **Next question** and select **Mercury**.
3. Click **Previous**. Verify that only **Mitochondrion** is selected.
4. Click **Next question**. Verify that only **Mercury** is selected and the page shows **2 of 2 answered**.

## Alternate path tests

**Test 3 – Change selected answer**
1. Log in, open the link, and override `get_quiz.php` with `quiz_single_question.json`.
2. Select **Nucleus**, then select **Mitochondrion**.
3. Verify that only **Mitochondrion** is selected, **Nucleus** is not, and the page shows **1 of 1 answered**.

**Test 4 – Different answer counts**
1. Log in, open the link, and override `get_quiz.php` with `quiz_different_answer_counts.json`.
2. Using the **Your progress** buttons 1–4, verify each question shows exactly these choices and no others:
   - Question 1: True, False
   - Question 2: mRNA, tRNA, rRNA
   - Question 3: Yeast, E. coli, Amoeba, Algae, Mushroom
   - Question 4: 1, 4, 6, 8, 9, 10, 12, 13

**Test 5 – Leave a question unanswered**
1. Log in, open the link, and override `get_quiz.php` with `quiz_two_questions.json`.
2. Select **Mitochondrion** for Question 1. Leave Question 2 unanswered.
3. Click button **2**, then button **1** in **Your progress**.
4. Verify that **Mitochondrion** is still selected, button 1 is filled purple and button 2 is white.
   Verify that the page shows **1 answered · 1 remaining** and every button still responds.

**Test 6 – Refresh before answering**
1. Log in, open the link, and override `get_quiz.php` with `quiz_two_questions.json`.
2. Without selecting an answer, reload the page.
3. Verify that the page loads without an error and shows the same title and questions as Test 1, steps 3–5,
   with no answers selected.

## Boundary tests

**Test 7 – Submit with an unanswered question sends nothing**
1. Log in, open the link, and override `get_quiz.php` with `quiz_two_questions.json`.
2. Select **Mitochondrion** for Question 1 only, then click **Submit quiz**.
3. Verify that a yellow box appears with the text **You have 1 unanswered question.** and
   **Unanswered: Question 2.** Verify that no `submit_quiz.php` request appears in the Network panel.

**Test 8 – Empty quiz**
1. Log in, open the link, and override `get_quiz.php` with `quiz_empty.json`.
2. Verify that the title **Empty Quiz** appears with the text **This quiz has no questions yet.** and no **Submit quiz** button.

**Test 9 – Many questions**
1. Log in, open the link, and override `get_quiz.php` with `quiz_many_questions.json`.
2. Verify that **Your progress** shows buttons 1–12. Click **12**. Verify that the page shows
   **Question 12 of 12**, the question *What is 12 + 12?* and the choices 24, 25, 23, 0.
   Verify that the button next to Previous now says **Submit quiz**.

**Test 10 – Maximum length text**
1. Log in, open the link, and override `get_quiz.php` with `quiz_max_length_text.json`.
2. Verify that the 100-character title, the 150-character question and all four 50-character
   choices appear in full, wrapping onto new lines with nothing cut off. Check this both at full width and with the
   window narrowed to phone width.

**Test 11 – Missing data from the server**
1. Log in, open the link, and override `get_quiz.php` with `quiz_missing_answers.json`.
2. Verify that a red box appears with the text **The quiz service returned an invalid quiz.**
   and the page shows a **Try again** button and a **Back to home** button.
