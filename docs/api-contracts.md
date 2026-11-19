# Frontend API contracts and integration notes

[Back to the README](../README.md)

This reference describes the requests the current frontend sends, the responses
it accepts, and the integration work that remains. Endpoint availability below
means a PHP file exists in this checkout; it does not confirm that the file is
deployed or that its database, email, or session behavior works on the live server.

## Shared request conventions

API URLs use `import.meta.env.BASE_URL` followed by `api/<endpoint>.php`.
Requests use `credentials: 'include'` so the browser sends the authentication
cookie when its host, path, and security rules permit it. The frontend does not
read the HttpOnly cookie, store the login token, or send an `auth_token` header.

Request formats vary by endpoint. Several PHP handlers read query parameters
even for POST requests; do not replace these with JSON without aligning the
handler. Feature adapters validate responses and display failures instead of
claiming a mutation succeeded.

`npm run dev` serves the frontend only; it does not execute PHP, start a database,
or proxy API requests by default. Login and protected pages require PHP hosting
alongside the frontend, or a configured local proxy, plus the database.

## Authentication and sessions

Source: [AuthContext.jsx](../src/AuthContext.jsx),
[login-api.js](../src/login-api.js), and
[Navbar.jsx](../src/components/layout/navbar/Navbar.jsx).

| Endpoint | Frontend request | Expected behavior |
| --- | --- | --- |
| `get_user_info.php` | GET, no body or `user_id` for the current session | JSON `{ "user_info": { "user_id": 1, "role", "first_name", "last_name", "pronouns", "university", "username", "email" } }`; `user_id` must be a positive safe integer. Nullable profile text is returned as `""`. `email` is present only for the signed-in user's own account and is omitted (not null) for other users. HTTP 401 means signed out. |
| `login.php` | POST JSON `{ "email": "student@example.com", "password": "...", "remember_me": false }` | Successful HTTP status and a JSON object without an error. Then refresh the shared profile. |
| `logout.php` | POST with no body | Successful HTTP status or 401, followed by a profile request returning 401 before clearing local session state. |

All three handlers exist in [api/](../api/). The local
[logout handler](../api/logout.php) invalidates the database token and expires
the `auth_token` cookie. Failed logout or a still-active profile retains the
authenticated state and displays an error.

The Remember me checkbox defaults to unchecked. The local
[login handler](../api/login.php) sets a session cookie by default and a cookie
lasting 30 days when `remember_me` is true. Passwords and tokens are not saved
in browser storage; the response's token is not used by the frontend.

`AuthProvider` owns the profile used by Navbar, Login, and Home. The startup
check restores authentication from the HttpOnly cookie; an initial failure shows
a retry screen. Focus, page show, and visibility changes trigger background
checks while the page is visible. These preserve the current page and form input
while pending or on request failure; a confirmed profile HTTP 401 clears the
session. There is no periodic polling. Profile checks do not renew the cookie,
and protected APIs validate authentication on their own requests. Protected
routes wait for session resolution and redirect signed-out users to `/login`.
Home data loaders and supported mutation flows also expire the shared session
on HTTP 401.

Home uses the shared profile for its welcome message. A blank or missing first
name shows **Welcome back!**; an optional surname is appended when present.

### Account settings update

Source: [AccountSettings.jsx](../src/pages/AccountSettings.jsx).

[patch_user_info.php](../api/patch_user_info.php) replaces `patch_email.php`
and `patch_personal_information.php`. The account settings page prefills first
name, last name, username, and email from the shared profile, shows a live
count against each field's limit, and sends only the trimmed fields that differ
from the saved account. Per-field `errors` from 400 and 409 responses are shown
under the matching inputs; a 401 expires the session.

Send `PATCH` with `Content-Type: application/json` and a JSON object containing
any of `first_name`, `last_name`, `email`, and `username`. The auth cookie always
selects the account; query parameters are ignored. Omitted fields are kept, and
`{}` or unchanged values succeed without changes. Values are trimmed and all
supplied fields are saved together in one transaction or not at all.

| Status | Body |
| --- | --- |
| 200 | `{ "message": "Account information updated successfully.", "user_info": { ...same shape as get_user_info for the signed-in user } }` |
| 400 | `{ "message": "Fix the highlighted fields before saving changes.", "errors": { "<field>": "<message>" } }` with one entry per invalid field; `{ "message": "Unsupported account fields.", "errors": { ... } }` for any other key; `Invalid JSON request body.` or `Request body must be a JSON object.` |
| 401 | `{ "message": "User not authenticated." }` |
| 405 | Non-PATCH methods, with `Allow: PATCH` |
| 409 | `{ "message": "Account information conflicts with another account.", "errors": { "email": "Email already in use.", "username": "Username already in use." } }` (only the conflicting fields) |
| 415 | `{ "message": "Content-Type must be application/json." }` |
| 500 | `{ "message": "Unable to update account information." }` |

Rules: first name required, last name may be empty, each name at most 50
characters; username required, at most 20 characters; email required, at most
254 bytes, and accepted by PHP's `FILTER_VALIDATE_EMAIL` (the same check as
login). Names and usernames reject C0/C1 control characters, U+200B, and Unicode
bidirectional controls such as U+202E. Each field reports only its first failing
check, in this order: type, controls, required/length, format.

### Password change

[patch_password.php](../api/patch_password.php) changes the signed-in user's
password from Settings. Send `PATCH` with `Content-Type: application/json` and
`{ "current_password": "...", "new_password": "...", "confirm_password": "..." }`.
The auth cookie (or `auth_token` header) selects the account.

On success the new password is stored as a bcrypt hash and the account's
`auth_token` is cleared, which signs out every session, including the one that
sent the request. The response also expires the `auth_token` cookie. The
frontend should treat a 200 as a logout and send the user to the login page to
sign in with the new password. Rejected requests change nothing, and the
current session stays valid.

| Status | Body |
| --- | --- |
| 200 | `{ "message": "Password changed successfully" }` |
| 400 | `Please enter your current password`, `Please enter a new password`, `Please confirm your new password`, `New passwords do not match`, `New password must be between 6 and 60 characters`, `Current password is incorrect`, `Invalid JSON request body.`, or `Request body must be a JSON object.` |
| 401 | `{ "message": "User not authenticated." }` for a missing, invalid, or already-revoked token |
| 405 | Non-PATCH methods, with `Allow: PATCH` |
| 415 | `{ "message": "Content-Type must be application/json." }` |
| 500 | `{ "message": "Unable to change password." }` |

Every 400 body has the shape `{ "message": "..." }`. Checks run in this order and
the first failure is returned: each field is present (a missing, non-string, or
blank value counts as absent), the confirmation matches, the new password is
6–60 bytes, and the current password is correct.

### Password recovery

Source: [password-reset-api.js](../src/password-reset-api.js) and
[password-recovery/](../src/pages/password-recovery/).

| Endpoint | Request | Valid response |
| --- | --- | --- |
| `forgot_password.php` | POST with query parameter `email` | `{ "message": "Password reset email sent successfully" }` |
| `check_reset_token.php` | POST with query parameter `reset_token` | `{ "is_valid": "True" }` |
| `reset_password.php` | POST JSON `{ "reset_token": "...", "password": "..." }` | `{ "message": "Password reset" }` |

These handlers exist locally. The adapter enforces a maximum of 254 UTF-8 bytes
for email, 64 bytes for reset tokens, and 6–60 bytes for passwords. Empty values
and the literal `null` sentinel are invalid. Invalid-token responses produce the
request-a-new-link message. The form requires matching password confirmation and
redirects to Login with a success notice after reset.

Current reset emails use `/#/reset-password?reset-token=...`.
[main.jsx](../src/main.jsx) also normalizes older plain recovery URLs; those
URLs require server fallback support such as [public/.htaccess](../public/.htaccess).
Real reset emails and password changes require the configured PHP, database,
and SMTP services.

## Recent notes

Source: [recent-notes.js](../src/pages/home/recent-notes/recent-notes.js) and
[recent-notes/](../src/pages/home/recent-notes/).

`GET api/get_recent_notes.php` expects the singular top-level `note` array:

```json
{
  "note": [
    { "note_id": 12, "title": "Lecture notes", "body": "Study material" }
  ]
}
```

IDs must be positive integers; titles and bodies must be strings. Blank bodies
are valid, but bodies containing carriage returns or newlines are rejected per
record. Only the first six response entries are considered; invalid entries are
skipped without backfilling from later entries. The loader reports the number
of rejected entries. A malformed response shows the empty state and
**Error: Failed to load notes**.

Previews count Unicode code points. Bodies with at least 100 characters show
the first 100 followed by the literal suffix ` ...`, including at exactly 100.

Default View and Edit actions link to `/view-notes/:note_id` and
`/edit-notes/:note_id`; both routes display the shared Coming Soon page and
require the same sign-in check as other student pages. The share dialog copies
an absolute URL ending in `#/view-notes/:note_id`, with visible success/failure
feedback. Close, Escape, and the backdrop dismiss it. Callers can override
default card actions through callbacks.

## Discussion course list and board

Source: [discussion-pages.js](../src/pages/discussion/overview/discussion-pages.js),
[DiscussionPages.jsx](../src/pages/discussion/overview/DiscussionPages.jsx), and
[discussion/board/](../src/pages/discussion/board/).

`GET api/get_enrolled_courses.php` expects:

```json
{
  "course_enrollment": [
    { "course_id": 1131, "code": "CSE 300", "name": "Software Engineering", "professor_id": 3001 }
  ]
}
```

The local handler includes accepted enrollments and courses owned by the
authenticated professor, without duplicates and ordered by `course_id`.
Pending enrollments are excluded. The frontend preserves response order and
displays course codes. IDs must be unique positive safe integers; codes must be
nonblank single-line strings of at most 10 Unicode code points. Invalid entries
are skipped with an error count. Empty/failed lists show invite-code guidance.

The parser also accepts the legacy `courses` array and flat keys such as
`"courses[0].course_id"`, `"courses[0].code"`, and `"courses[0].name"`.
Home initially shows four links with View More; `/discussion` shows the full
list. Join a Course opens a demo registration popup whose submit action reports
that joining is coming soon.

Board links use `/discussion_pages/:course_id`; `/discussion_posts/:course_id`
is an alias. The board loads course details and posts. **New Post** links to
`/#/discussion_pages/:course_id/create_post.html` under the configured app base.
Course-info fields from `get_discussion_info.php?course_id=...` are:

```json
{
  "course code": "CSE 442",
  "course name": "Software Engineering",
  "description": "Course discussion",
  "professor_user_id": 3001,
  "professor_first": "Alex",
  "professor_last": "Rivera"
}
```

### Discussion posts

The list loader expects `GET get_discussion_post_list.php?course_id=...`
to return a `posts` object keyed by post ID. Each record needs matching
`course_id`, positive `user_id`, nonblank `title`, valid `created_at`, and a
nonnegative integer `no_replies`; `body` may be a string or null. Duplicate
post keys, invalid records, and failed author-profile lookups are excluded with
an error count. Authors are loaded with `get_user_info.php?user_id=...`.
Course details remain visible if the posts request fails.

An empty `posts` object or empty array displays the empty-board message. Populated
arrays and malformed records remain invalid. The deletion adapter sends DELETE
JSON `{ "post_id": 12 }` to `delete_post.php`, which is absent locally.

### Discussion post replies

Source: [discussion/post/](../src/pages/discussion/post/). Test plan:
[reply-discussion-post-test-plan.md](reply-discussion-post-test-plan.md) (user story 61).

`POST api/post_discussion_reply.php` uses
`Content-Type: application/x-www-form-urlencoded;charset=UTF-8`, with fields
`post_id` and `body`, matching `post_discussion_post.php`. The auth cookie
identifies the author; the frontend does not send a user ID. The body must
contain non-space text and is limited to 3000 Unicode code points (the
`discussion_replies.body` column). The frontend sends the text as typed.

**This handler is absent locally.** The backend should check the same course
membership as `get_discussion_replies.php` (enrolled student, the course's
professor, or admin), insert into `discussion_replies` with `created_at = NOW()`,
and return HTTP 200/201 JSON such as
`{ "message": "Reply created", "reply_id": 101, "post_id": 12, "created_at": "..." }`.
Errors use `{ "error": "..." }`: 400 for a missing/blank/too-long body, 401
`User not authenticated`, 403 when the user is not in the course, and 404
`Post not found` for a missing post.

The frontend treats any non-error JSON object as success, then reloads the post
and replies instead of trusting the response body. HTTP 401 expires the session
and redirects to Login; 404 `Post not found` returns to the course board with
that message; other failures keep the typed reply and show an error.

### Discussion post creation

Source: [discussion/post-creation/](../src/pages/discussion/post-creation/).

The protected creation page uses the hash route
`/#/discussion_pages/:courseId/create_post.html`; `/discussion_posts/:courseId/create_post.html`
is an alias. It loads course details before enabling submission.

`POST api/post_discussion_post.php` uses
`Content-Type: application/x-www-form-urlencoded;charset=UTF-8`, with fields
`course_id`, `title`, and `body`. The local PHP handler reads form fields rather
than JSON. The authenticated user's cookie determines the author; the frontend
does not send a user ID. The course ID must be a positive signed 32-bit integer.

Title is required and limited to 100 Unicode code points; the optional body is
limited to 3000, matching the backend's maximum and the database column capacity.
Inputs truncate at those frontend limits, and the request adapter rejects longer
values before sending a request. A blank body is sent as a present empty string (`body=`), never
omitted or sent as null, because the local handler rejects a missing/null body.
Nonblank text is preserved and encoded safely as form values.

Acceptance tests that require a JSON request body need backend JSON parsing
support; changing the frontend to send JSON alone would break post creation.

The local handler's success response is HTTP 200 with `message: "Post created"`,
`course_id`, `post_id`, and `created_at`. After success, the page returns to the
course board and shows **Post created successfully.** Controls lock while
submitting; failures keep the entered values and show an error. HTTP 401 expires
the shared session and redirects to Login. The backend enforces board membership
or professor ownership.

Frontend checks with mocked responses verify request encoding, validation,
navigation, and error handling. They do not establish live persistence or the
deployed server's cookie, authorization, and database behavior.

## Discussion settings

Source: [DiscussionSettings.jsx](../src/pages/discussion/settings/DiscussionSettings.jsx)
and [discussion-settings-api.js](../src/pages/discussion/settings/discussion-settings-api.js).

Only the course's professor or an Admin can access settings. Students are
redirected before either settings request. For other professors, course ownership
is checked using `professor_user_id` before requesting the roster. HTTP 401
expires the shared session; access-denied responses return to the board.
Backend endpoints must also enforce authorization.

Course information uses the response above. The roster request is
`GET get_course_roster.php?course_id=...` and expects:

```json
{
  "enrolled_students": {
    "800": {
      "first_name": "Sam",
      "last_name": null,
      "email": "sam@example.com",
      "is_enrolled": "False",
      "invite_code": 12345
    }
  }
}
```

Both accepted and pending students are displayed; `"False"` displays Pending.
The parser also accepts boolean and 0/1 enrollment values and numeric-ID records
beside the wrapper. IDs must fit positive signed 32-bit integers; invite codes
must be nonnegative signed 32-bit integers. Null surnames display as empty text.
Malformed JSON or invalid records clear the roster and show a load error while
retaining valid course info. Names and descriptions render as literal text.

An empty object roster keeps the add-student controls. The local
[get_course_roster.php](../api/get_course_roster.php) currently serializes an empty
roster as `"enrolled_students": []`, which the frontend rejects. This needs
alignment before empty-roster behavior works with that handler.

### Shared course invite (story 177)

The settings header offers **Share Invite** after course ownership is verified.
The modal retrieves the shared code when opened, generates it only on the
specified missing-code response, and offers **Regenerate** and **Copy**.
The read-only link selects completely on click. Copy uses the Clipboard API
with the same selected-text fallback as note sharing. Pending requests disable
the actions; errors allow retry. Close, Escape, and backdrop dismissal abort
pending requests, and reopening retrieves the current code again.

| Operation | Request | Expected response |
| --- | --- | --- |
| Retrieve shared invite | GET `get_invite_code.php?course_id=1781` | `{ "shared_invite_code": "<64 hexadecimal characters>" }` |
| No shared invite yet | Same GET | HTTP 404 with `{ "error": "No invite code found" }`; automatically PATCH to generate |
| Generate or regenerate | PATCH `patch_invite_code.php?course_id=1781`, no body | `{ "shared_invite_code": "<64 hexadecimal characters>" }` |

For manual task tests using Chrome Local Overrides, the exact GET payload
`{ "error": "No invite code found" }` also triggers automatic generation with
HTTP 200, since content overrides serve the replacement body with that status.
The real API's HTTP 404 response remains supported. Other error payloads and
HTTP failures still display retrieval errors. Capture the GET by opening the
dialog and the PATCH by clicking Regenerate once the initial request finishes;
configure both overrides, refresh, then reopen Share Invite to test generation.

Initial generation disables Regenerate until it finishes. Task test 3 must wait
for **Invite code generated successfully!** before clicking Regenerate to start
the separate regeneration check. An already loaded code does not keep showing
**Generating invite code...**; remove that expectation from task test 5. Brief
loading states may require network throttling to inspect manually.

Both requests include the authentication cookie and bypass cached codes. Each
request times out after 9 seconds. Other HTTP failures, invalid JSON, and invalid
codes display errors. HTTP 401 expires the shared session; HTTP 403 returns to
the board. Generation displays **Invite code generated successfully!** and normal
regeneration displays **Invite code regenerated successfully!**. A successful
regeneration retry after the specified network error uses **Invite code generated
successfully!** to match task test 5. The copy success message replaces any prior
feedback.

The copied URL uses the current origin and the application's configured base:
`https://<current-host>/CSE442/2026-Fall/cse-442t/#/join-course?shared_invite_code=<code>`.
In local development the base is `/`. Direct `/join-course?shared_invite_code=...`
URLs under the configured application base are also normalized into hash routes.
Styling follows the task tests and UI feedback:
**Regenerate** uses a lighter purple with white text, and **Copy** uses the same
purple as **Share Invite**. Both buttons keep their purple appearance while
disabled (including during **Regenerating...** and initial generation); they are
only made non-clickable. While a code is being generated or regenerated, Regenerate
shows a spinning indicator beside its label so the disabled state is clear. Hover colors apply only to enabled actions.

Both PHP endpoints are present in this checkout. Their deployment and database
configuration still need to be verified for connected use. The public shared-link
destination and its enrollment handoff are implemented in the frontend. Numeric
student-specific registration remains available in the Discussion page dialog.

### Accept a shared course invitation (story 180 / task 189)

| Operation | Frontend request | Expected response |
| --- | --- | --- |
| Public invitation lookup | GET `check_invite_code.php?shared_invite_code=<code>` | `{ "is_valid": true, "professor_first": "Mariah", "professor_last": "El", "course_code": "CSE 200", "course_name": "Intro to Computer Science" }` |
| Invalid invitation | Same GET | `{ "is_valid": false }` |
| Invite code too long | Same GET | `{ "error": "Invite code too long" }` displays **Invalid Invite Link** with length-specific guidance. |
| Missing invite code | No request when the URL has no code; same GET if the service reports it | `{ "error": "Invite code not provided" }` displays **No Invite Code** with missing-code guidance. |
| Accept invitation after authentication | POST `join_discussion_shared_invite.php`, JSON `{ "shared_invite_code": "<code>" }` | `{ "message": "Joined course successfully" }` or `{ "message": "User already member of course" }` |
| Invalidated invitation during acceptance | Same POST | `{ "error": "Invite code is invalid" }` |
| Refresh accepted enrollments | GET `get_enrolled_courses.php` after acceptance settles | Existing `course_enrollment` array contract |

Lookup and join include cookies, bypass cached responses, and time out after
8 seconds each. Both application errors in HTTP 200 override fixtures and HTTP
failures are handled. HTTP 401 returns the user to login while retaining the
pending invitation; HTTP 403 displays an account-permission error.
Validation errors are handled with either HTTP 200 override fixtures or HTTP
error responses. Missing codes use the story's **No Invite Code** message;
task test 11 repeats the too-long message and is treated as a test-copy error.

Viewing an invitation does not enroll or store its code. **Yes** or **No, Create
Account** saves a seven-day `shared_invite_code` cookie, replacing any previously
accepted invitation. It survives login, signup, refresh, and tab closure.
Account creation with a pending invitation signs in and continues to Home;
ordinary signup retains its existing success-and-login flow.

Home checks the cookie only after the session user is available. While checking
and joining it displays **One moment, please. Joining course...** instead of the
empty-course text. Success and existing membership clear the cookie and reload
courses. Invalid codes are cleared, with the specified red error retained in
session storage per user so it survives refresh. Network errors retain the
cookie for **Try Again**, reload, or automatic retry on the browser's `online`
event. Existing enrolled courses remain available after a failed invitation.

`check_invite_code.php` and `join_discussion_shared_invite.php` are both present
in this checkout. Their deployment and database configuration still need to be
verified for connected use.

### Mutation requests and current gaps

These are the frontend's current request shapes:

| Operation | Frontend request | Local handler status |
| --- | --- | --- |
| Edit course field | PATCH JSON `{ "course_id": 442, "code": "CSE 442" }`, or `name`/`description` | `patch_discussion_page.php` is absent; proposed contract needs backend agreement. |
| Add student | POST query parameters `course_id`, `first_name`, `last_name`, `email` | `post_roster.php` exists and reads query parameters. Blank surname sends the literal string `null`. |
| Remove student | DELETE JSON `{ "course_id": 442, "user_id": 800 }` | `delete_course_roster.php` exists but currently reads query parameters, not JSON. |
| Regenerate invite | PATCH JSON `{ "course_id": 442, "user_id": 800 }` | `patch_course_roster.php` exists but currently reads query/form parameters, not JSON. |
| Delete course | DELETE JSON `{ "course_id": 442 }` | `delete_discussion_page.php` is absent. |

Existing roster-removal and invite-regeneration handlers therefore still need
request-format alignment with the frontend. Their presence alone does not mean
the current actions will succeed. Failed requests display errors; successful
mutations refetch settings, and successful course deletion returns to Home.
Removal, invite regeneration, and course deletion require confirmation.

Settings validation limits course code/name/description to 10/45/100 Unicode
code points, names to 50, and email to 254 characters. The add-roster PHP handler
also counts Unicode characters; other existing handlers may still use UTF-8 bytes.
The add-roster handler treats the `null` surname sentinel as a missing surname
when matching accounts. An SMTP failure can append text to its JSON response;
the frontend reports such malformed responses as failures.

## Discussion board creation

Source: [discussion/creation/](../src/pages/discussion/creation/).

`/discussion/create` uses the shared profile and allows only a `Professor` to
submit. Course name and course code are required; description and roster are
optional. Course fields have live character counters and cap input at 45/10/100
characters respectively. Separate first and last name fields each allow 50
characters; email allows 254. First name and email are required for every added
student; last name is optional. Invalid emails show inline errors while editing,
and duplicate roster emails are rejected case-insensitively. The creation and
roster PHP endpoints count Unicode characters, matching the form and the
database's `varchar` limits rather than rejecting shorter non-ASCII text by byte length.

`post_discussion_page.php` receives POST query parameters `name`, `code`,
`professor_id`, and `description`. The professor ID comes from the authenticated
profile; blank description sends the literal string `null`. Success requires
`{ "message": "Course created", "course_id": 442 }` with a positive valid ID.

The adapter then registers each student through `post_roster.php` using the new
course ID. First and last names are sent separately, preserving compound names;
a blank last name sends the existing `last_name=null` sentinel. Registration success requires
`{ "message": "User added to course roster", "course_id": 442, ... }`.

Creation redirects to the board with success and per-student registration
results. Registration failures never repeat course creation. Controls lock while
processing. A lost or invalid creation response can follow a successful database
insert; the UI directs the user to check their courses before trying again and
provides a board link when the course ID is available. The roster SMTP
limitation described above also applies here.

Run the creation validation and request-contract regression tests with
`node --test src/pages/discussion/creation/discussion-creation-api.test.js`.

## Quiz creation

Source: [CreateQuiz.jsx](../src/pages/quizzes/creation/CreateQuiz.jsx),
[create-quiz.js](../src/pages/quizzes/creation/create-quiz.js), and
[quiz-creation-api.js](../src/pages/quizzes/creation/quiz-creation-api.js).

`/#/create-quiz` validates and submits a multiple choice quiz through the
`createQuiz` adapter by default. The [app route](../src/App.jsx) does not need
to supply a save callback. The sidebar opens the [quiz list](#quiz-list) at
`/quizzes`; its Create Quiz button and Home's Create quiz quick action open
`/create-quiz`.

Title and course are required; description is optional. Each question requires
text, at least two completed answer choices, and at least one correct answer.
Checkboxes permit multiple correct answers. New questions start with four
choices; the UI permits two to eight choices and keeps at least one question.
Private quizzes and short answer questions have no controls because the supplied
creation contract does not define them.

| Field | Maximum length |
| --- | --- |
| Title | 100 |
| Description | 150 |
| Course | 45 |
| Question | 150 |
| Answer | 50 |

The current form uses browser `maxLength` and JavaScript string length, which
count UTF-16 code units. Submitted text is trimmed. Question and answer order is
preserved; UI IDs, counts, visibility, types, and ordering metadata are omitted:

```json
{
  "title": "Review quiz",
  "description": "",
  "course": "CSE 442",
  "questions": [{
    "question_body": "Select all correct answers",
    "answers": [
      { "body": "First answer", "is_correct": true },
      { "body": "Second answer", "is_correct": true }
    ]
  }]
}
```

An empty optional description is `""`; `is_correct` is a JSON boolean.
The adapter sends POST JSON to `api/post_quiz.php`. It accepts only the current
PHP success format: HTTP 200 with a nonblank `message` and a positive
decimal-string `quiz_id` within JavaScript's safe-integer range. IDs remain
strings, including when the page validates the adapter result again. HTTP 201
and numeric IDs are rejected. JSON `{ "error": "..." }` failures are surfaced.
The supplied backend test specification expects HTTP 201 and a numeric ID;
those expectations differ from the current backend and frontend contract.
The PHP endpoint is included in this checkout; saving requires a configured
PHP/database environment.

The route uses `<CreateQuiz />` to submit through the default adapter, which
uses `import.meta.env.BASE_URL`. A custom save handler can still be injected:

```jsx
import CreateQuiz from './pages/quizzes/creation/CreateQuiz'
import { createQuiz } from './pages/quizzes/creation/quiz-creation-api'

<CreateQuiz onCreate={(payload) =>
  createQuiz(payload, { baseUrl: import.meta.env.BASE_URL })
} />
```

The form labels answer choices as "Answers", locks while saving, and prevents
duplicate pending submissions. After a valid save, it immediately redirects to
`/#/take-quiz/<quiz_id>` using the returned quiz ID and replaces the creation
entry in browser history; see [Quiz taking](#quiz-taking-and-history). Service errors keep entered values in the form and
do not redirect.
HTTP 401 follows the shared
authentication flow back to Login when the auth provider is present.
Endpoint deployment, actual persistence, and live
cookie/database behavior still require verification against the deployed API.

## Quiz taking and history

Source: [taking/](../src/pages/quizzes/taking/) and
[history/](../src/pages/quizzes/history/).

`/#/take-quiz/:quizId` loads `GET api/get_quiz.php?quiz_id=...` and shows one
question at a time with Previous/Next, a progress grid, and a Submit quiz button
that is always visible. Quiz and answer IDs must be unique positive integers;
backend question and answer order is preserved. Each question holds one selected
answer, so a new choice replaces the previous one. Selected answers and the
current question are kept in `sessionStorage` and survive a refresh in the same
tab. Successful submission and Exit quiz clear them.

Submitting with unanswered questions shows a warning that lists them, and sends
no request, because the backend rejects incomplete submissions. Otherwise the
page sends POST JSON to `api/submit_quiz.php?quiz_id=...`:

```json
{ "answers": [{ "question_id": 201, "answer_id": 301 }] }
```

It accepts `{ "score": 2, "total": 3, ... }` and shows the score on a result
view. `/#/quiz-history` loads `GET api/quiz_history.php` and lists
`attempts[]` entries (`attempt_id`, `quiz_id`, `title`, `score`, `total`,
`submitted_at`), with a Retake link for each. It is linked from the result view
and the Quizzes page. HTTP 401 expires the shared session. Exit quiz returns
to `/#/quizzes`.

Submission updates `quiz.attempt_score`, which history and the quiz list read.
The existing schema stores one latest score per owned quiz; a retake replaces
that score. History uses the quiz ID as `attempt_id`, the current question count
as `total`, and the quiz's `created_at` as `submitted_at`. It therefore does not
store separate attempts, submission dates, or historical question counts.
Submitting preserves quiz authorship and creation time. No additional table or
migration is required. Manual verification steps are in
[test_data/quiz-history/](../test_data/quiz-history/README.md).

## Quiz list

Source: [list/](../src/pages/quizzes/list/).

`/#/quizzes` is the Quizzes landing page. It links to Create Quiz and lists the
signed-in user's quizzes from `GET api/get_quizzes.php`, newest first:

```json
{ "quizzes": [{ "quiz_id": 101, "title": "Midterm", "course": "BIO 101",
  "description": "", "no_questions": 24, "is_draft": false,
  "attempt_score": 20, "created_at": "2026-10-22 14:05:00" }] }
```

`attempt_score` is `null` until the quiz is taken; the card shows it as a
percentage of `no_questions`. The page shows the full quiz list without filter
tabs. Quizzes that are not drafts have a Start Quiz link to `/#/take-quiz/<quiz_id>`;
cards do not show an Active badge. The options menu offers Edit (opens
[Quiz editing](#quiz-editing)) and Delete, which confirms and then sends
`DELETE api/delete_quiz.php?quiz_id=...`. Only the author can delete (HTTP 403
otherwise); answers, questions and the quiz are removed in one transaction.
Invalid list entries are skipped and counted. HTTP 401 expires the shared
session. The list only contains the user's own quizzes, so every card offers
Edit. Each quiz's title links to its quiz page unless it is a draft.

### Quiz deletion

Source: [DeleteQuizDialog.jsx](../src/pages/quizzes/list/DeleteQuizDialog.jsx)
and [quiz-deletion.js](../src/pages/quizzes/list/quiz-deletion.js). Task tests
are in [test_data/delete-quiz/](../test_data/delete-quiz/README.md).

Delete is offered in the list's options menu and as a **Delete quiz** button on
the quiz page (`/#/take-quiz/:quizId`). The quiz page shows the button only when
the quiz is in the user's `get_quizzes.php` list, because `get_quiz.php` does
not identify the author and the page is reachable through direct links. Both use
the same confirmation dialog. While a request is pending its buttons are
disabled and further confirms are ignored, so only one DELETE is sent. Errors
stay in the dialog, with a **Try again** button, and nothing is removed.

`delete_quiz.php` returns HTTP 404 once a quiz is gone; the frontend treats that
as already deleted, not as an error. After a deletion the quiz page redirects to
`/#/quizzes` (replacing the history entry) and passes the confirmation as
router state, which the list shows once. Other open tabs are told through a
`BroadcastChannel`: lists drop the quiz, and quiz or edit pages for it redirect
to `/#/quizzes` with a "deleted in another tab or window" note. A quiz page also
re-checks `get_quiz.php` when its tab becomes visible, in case the browser
paused it and the message was missed.

## Quiz editing

Source: [editing/](../src/pages/quizzes/editing/).

`/#/edit-quiz/:quizId` loads `GET api/get_quiz_edit.php?quiz_id=...`
(`{ quiz_id, title, description, course, questions: [{ question_id, body,
answers: [{ answer_id, body, is_correct }] }] }`, `is_correct` is `0`/`1`) into
editable fields. Checkboxes allow multiple correct answers per question;
at least one must be selected. Add Question appends a new
question with four choices. Validation and length limits match
[Quiz creation](#quiz-creation); errors appear after the first save attempt and
no request is sent while any remain.

Save Changes sends PATCH JSON to `api/update_quiz.php?quiz_id=...`. Saved rows
keep their IDs; new questions use `question_id: null` and omit answer IDs:

```json
{
  "title": "Midterm", "description": "", "course": "BIO 101",
  "questions": [
    { "question_id": 201, "body": "Edited question",
      "answers": [{ "answer_id": 301, "body": "A", "is_correct": true }] },
    { "question_id": null, "body": "New question",
      "answers": [{ "body": "A", "is_correct": true }, { "body": "B", "is_correct": false }] }
  ]
}
```

A HTTP 200 response with a nonblank `message` shows a success notice (with the
number of questions added, if any), and the page reloads the quiz so new
questions get their IDs (saving them again would otherwise insert duplicates).
If that reload fails, the form is replaced by a "saved, but could not be
reloaded" message instead of staying savable. A failed save keeps everything
entered so the student can retry. `update_quiz.php` cannot delete questions or
answers, or add answers to a saved question, so saved questions have no
Delete, Add Option or remove-option controls; questions added before saving
do. HTTP 401 expires the shared session.

`get_quiz_edit.php` returns any quiz, so the page also loads
`get_quizzes.php` and shows "You can only edit quizzes you created." without
the form when the quiz is not in the user's list. `update_quiz.php` rejects
non-authors with HTTP 403 as well. Task tests are in
[test_data/edit-quiz/](../test_data/edit-quiz/README.md).

Frontend task tests use DevTools network overrides of `get_quiz.php`; the
response files and steps are in [test_data/take-quiz/](../test_data/take-quiz/README.md).

## Study group creation

Source: [post_study_group.php](../api/post_study_group.php) and
[study-groups.js](../src/study-groups.js).

Send a credentialed POST to `post_study_group.php` with a JSON body:

| Parameter | Validation |
| --- | --- |
| `name` | Required nonblank string, at most 100 bytes after trimming. Names may be reused by the same user or other users. |
| `max_members` | Required whole number (string of digits) of at least 2. The frontend allows 2 to 100, or sends `"9223372036854775807"` (the MySQL `BIGINT` maximum) when the user picks MAX. |
| `description` | Optional string, at most 150 bytes after trimming. Missing, empty, and whitespace-only descriptions are stored as an empty string. |

Success returns HTTP 200 with
`{ "message": "Study group created", "group_id": 123 }`.
The ID comes from the inserted row, so same-name groups remain distinct.
The creator is saved with `is_member = 1` and `is_admin = 1`.
The existing frontend membership-acceptance request is compatible with a creator
who is already a member.

Both invite-code columns start as NULL. The current live schema supports
nullable `varchar(6)` invite codes in `study_group` and
`study_group_membership`; the older schema dump's required integer membership
code does not describe this deployment. Creation does not generate a membership
invite code. `generate_invite_code.php` generates the group's shared six-digit
code when an administrator requests one.

The group and creator membership are inserted in one transaction. A membership
insert failure rolls back the new group and returns a JSON error with HTTP 500.
Invalid parameters return JSON errors with HTTP 400, and missing or invalid
authentication returns HTTP 401. Database exceptions are not included in the
response body.
