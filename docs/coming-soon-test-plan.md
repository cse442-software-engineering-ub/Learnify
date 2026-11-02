# Coming Soon: updated scope and manual tests

## Description

Use one reusable, protected Coming Soon page for the destinations that still
lack an implementation:

| Destination | Entry points |
| --- | --- |
| `/notes` | Notes navigation, Home's + New note, View all notes. |
| `/schedule` | Schedule navigation, Home's Add event / task, View schedule. |
| `/flashcards` | Flashcards navigation. |
| `/view-notes/:id` | Recent Notes' View note and copied sharing link. |
| `/edit-notes/:id` | Recent Notes' Edit. |
| `/study-groups/:groupId/discussion` | A joined study group's name and successful join navigation. |

Every destination must display the heading **Coming Soon**, the message
**This feature is not available yet.**, and a **Back to Home** control that
returns to `/home`. Use the existing student-page sign-in requirement.

The older task card's quiz expectations are superseded: `/quizzes` now displays
the implemented quiz list, `/create-quiz` displays the creation form,
`/take-quiz/:quizId` displays quiz taking, and `/quiz-history` displays completed
attempts. Home's **Create quiz** shortcut opens `/create-quiz`.

## Preparation

- Run the frontend with a working PHP API and database, or use the deployed
  test environment. Vite by itself cannot authenticate the supplied account.
- Use the designated student test account from the task card; do not commit
  its credentials to this document.
- Prepare a note visible under Home's Recent Notes, an accessible quiz, and a
  joined study group. Record their IDs for the parameterized destinations.
- The app uses hash routes. A direct test URL is the app's base URL followed
  by `#/notes`, for example. Replace `:id`, `:quizId`, and `:groupId` with the
  prepared IDs; do not enter the placeholder text literally.

## Task test: unfinished navigation displays Coming Soon

1. Sign in and open Home.
2. Select Notes, Schedule, and Flashcards separately, returning Home between
   selections.
3. For each selection, verify the exact heading, message, and Back to Home
   control specified above.
4. Repeat with Home's + New note, Add event / task, View all notes, and View
   schedule links.
5. Under Recent Notes, select the prepared note's View note and Edit actions
   separately. Verify Coming Soon for both.
6. Copy that note's sharing link, open it in a separate tab using the same
   signed-in browser profile, and verify Coming Soon.
7. Open Study Group and select the prepared joined group's name. Verify Coming
   Soon. If a separate joinable group is available, join it and verify that
   successful join navigation also displays Coming Soon.

## Task test: direct links and refresh retain Coming Soon

1. While signed in, open each of the six destinations in the scope table
   directly using its hash URL and prepared IDs where required.
2. Verify the exact heading, message, and Back to Home control on every page.
3. Refresh each destination and verify that the same Coming Soon content
   remains visible after the session check completes.
4. Where the host supports direct-path fallback, repeat with bare paths such
   as `<app-base>/notes` and `<app-base>/view-notes/<note-id>`; verify that the
   app opens the corresponding Coming Soon route and survives refresh.

## Task test: students can return without losing their session

1. From Home, select Notes, then Back to Home.
2. Verify that Home appears, the student remains signed in, and its navigation
   works.
3. From Home, select Schedule, then use the browser's Back button.
4. Verify that Home appears and remains usable without signing in again.
5. Repeat Back to Home from the note, flashcard, and study group discussion
   destinations.

## Task test: implemented pages remain accessible

1. Open Home, Discussion, Study Group, and Settings separately. Verify that
   each displays its existing page.
2. Open `/study-groups/create` and `/join-course` directly. Verify that their
   existing forms appear.
3. Select Quizzes in the navigation. Verify that the quiz list appears with
   its quiz cards, Create Quiz control, and Quiz history link.
4. Select Create Quiz from the quiz list, then return Home and select Create
   quiz. Verify that both display the same creation form at `/create-quiz`.
5. Open the prepared quiz from the quiz list or directly at
   `#/take-quiz/<quiz-id>`. Verify that the existing quiz page appears.
6. Open Quiz history and verify that the existing history page appears.
7. Verify that none of these implemented pages displays Coming Soon.

## Task test: Coming Soon remains protected

1. Sign out and directly open `#/notes`.
2. Verify that Login appears after the session check and that Coming Soon
   content is not shown to the signed-out student.
3. Repeat for every destination in the scope table, including the note's
   copied sharing link and the study group discussion URL.
4. Sign in again and reopen a Coming Soon destination. Verify that it appears
   and Back to Home returns to a signed-in Home page.
