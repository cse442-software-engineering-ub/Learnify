# Task 234 – Long unbroken text overflows its container task tests

[Back to the README](../README.md)

These tests check that long text with no spaces wraps inside its card or page,
with no horizontal scroll bar, on notes, flashcards, study group posts and the
Home greeting. The saved text must not change. No backend changes are needed.

Site: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login

Login: Email: alex.reply61@example.com Password: TestP@ssword12! (Alex Student)

**Prerequisites:** Alex Student is a member of at least one study group. Run each
test at full desktop width, then again at 375 px wide using the browser's device
toolbar (F12, then the phone icon).

**Test strings** (copy exactly; each is one "word" with no spaces):

- Latin string (100 letters): `WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW`
- Tamil string (150 × U+0BCC): `ௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌ`
- Latin name (50 letters): `WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW`
- Tamil name (16 × U+0BCC): `ௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌௌ`

**Pass for every check:** the text wraps onto more lines inside its box, nothing
sticks out past the right edge of its card or the page, and the page has no
horizontal scroll bar.

## Happy path tests

**Test 1 – Create a note with long text**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Notes**, then **New note**
4. Enter the Latin string as the title
5. In the body, enter the Tamil string, a blank line, then the Latin string
6. Verify that both strings wrap inside the **Preview** box
7. Click **Save Note** and verify that the title and body wrap on the
   **Note created successfully.** screen
8. Repeat steps 6–7 at 375 px wide

**Test 2 – Markdown in a note still renders and wraps**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Notes**, then **New note**
4. Enter the title `Markdown wrap test` and this body, keeping the blank lines
   (replace the parts in angle brackets with the test strings):

   ````
   **Bold heading**

   `<Latin string>`

   ```txt
   <Tamil string>
   ```
   ````
5. Click **Save Note**
6. Verify that **Bold heading** shows in bold
7. Verify that the inline code and the code block both wrap inside the note
8. Copy the code block's text, paste it into any text box, and verify it is
   unchanged: 150 marks with no extra spaces or characters

**Test 3 – View a note with long text**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Notes** and open the note from Test 1
4. Verify that the title and both strings in the body wrap inside the page
5. Click **Home** and verify the note's card in **Recent Notes** wraps inside its card
6. Repeat steps 3–5 at 375 px wide

**Test 4 – Flashcard list and viewer**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Flashcards**, then **Create Flashcard Set**
4. Enter the Latin string as the title
5. Fill in the card with the Tamil string as the question and the Latin string
   as the answer, then click **Create Flashcard Set**
6. Click **Flashcards** and verify the set's title wraps inside its card
7. Open the set and verify the title, question and answer in the card list wrap
8. Verify that the question on the flashcard wraps inside the card
9. Click the flashcard to flip it and verify the answer wraps inside the card
10. Click **Focus review** and repeat steps 8–9
11. Repeat steps 6–10 at 375 px wide

**Test 5 – Study group post**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Study Group** and open a study group Alex belongs to
4. Click **Create Post**. Enter the Latin string as the title, and the Tamil
   string, a new line, then the Latin string as the body. Click **Create Post**
5. Open the post and verify the title, body and author name wrap inside the post card
6. Go back to the study group and verify the post's title wraps in the post list
7. Repeat steps 5–6 at 375 px wide

**Test 6 – Home greeting with a long name**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Settings**, change **First name** to the Latin name and click **Save Changes**
4. Click **Home** and verify **Welcome back,** followed by the name wraps inside the page
5. Change **First name** to the Tamil name, click **Save Changes**, and repeat step 4
6. Repeat step 4 at 375 px wide
7. Change **First name** back to `Alex` and click **Save Changes**. Verify the
   greeting shows **Welcome back, Alex Student** on one line at full width

## Unhappy path tests

**Test 7 – Normal text does not split in the middle of words**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Create a note with the title `Normal text` and the body
   `This sentence has ordinary words that should wrap between words.`
4. At 375 px wide, verify that lines break only between words and no word is
   split in the middle
5. Create a note titled `Tamil text` with the body `தமிழ் கௌ`
6. Verify that the Tamil text shows correctly and its letters are not split apart

**Test 8 – A title over the limit is rejected**
1. Open the Log In page: https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/login
2. Log in with Email: alex.reply61@example.com Password: TestP@ssword12!
3. Click **Notes**, then **New note**
4. Enter the Latin string as the title, then type one more `W` (101 letters)
5. Enter `Limit test` as the body and click **Save Note**
6. Verify that **The title cannot exceed 100 characters.** appears and no note is created
7. Delete the extra `W` and click **Save Note**
8. Verify the note is created and its 100-letter title wraps inside the page
