# Learnify

Learnify is a study app built with React, Vite, and Tailwind CSS.

## Run locally

### Requirements

- Node.js 22.12 or newer and npm.
- A local copy of this repository.

### Start the development server

From the project root (the folder containing `package.json`), install dependencies:

```sh
npm ci
```

Start the development server:

```sh
npm run dev
```

Open the local URL printed in the terminal, usually **http://localhost:5173/**.
Vite uses another port if 5173 is already in use. Changes to the source files
update the page while the server is running.

Press **Ctrl+C** in the terminal to stop the server.

## What the development app currently displays

The app opens the **landing page** at `/`. The available routes are:

- `/`: Landing page.
- `/forgot-password`: Request a password reset email.
- `/reset-password?reset-token=...`: Choose a new password using an emailed link.
- `/home`: Home dashboard.
- `/discussion`: All enrolled discussion boards, reached from the Discussion sidebar button.
- `/discussion/create`: Professor-only course and discussion board creation.
- `/discussion_pages/:courseId`: Discussion post list (also accepts `/discussion_posts/:courseId`).
- `/discussion_posts/:courseId/:postId`: A single discussion post, its replies, and a comment text box. Existing `/discussion_pages/:courseId/post/:postId` links also work.
- `/discussion_pages/:courseId/settings.html`: Course settings (also accepts `/discussion_posts/:courseId/settings.html`).
- `/test`: Existing test screen.
- `/test2`: Second test screen with links to Home and the first test.

Navigation uses React Router's `HashRouter` in `src/App.jsx`. Share URLs with the
hash included, such as **http://localhost:5173/#/home**,
**http://localhost:5173/#/test**, and **http://localhost:5173/#/test2**. Internal
links use route paths such as `to="/home"`; the deployment directory is not a
router `basename`. Sidebar selection follows `useLocation().pathname`.

The landing page reuses the logo, schedule sample, study photo, and quiz image in
`public/images`. It uses the existing shared Navbar. On desktop, feature text and
images appear side by side. Below 701px, the features stack vertically.
Its component and styles live in `src/pages/landing-page/`. Shared PageLayout,
Navbar, and Sidebar code lives in `src/components/layout/`, with Navbar and
Sidebar in their own subfolders.

The **Home dashboard** at `/home` includes:

- A black header with the Learnify logo and account links reflecting the shared
  authentication state.
- Navigation for Home, Notes, Quizzes, Discussion, Schedule, Flashcards,
  Study Group, and Settings.
- A welcome message using the user's first name and optional surname from
  `api/get_user_info.php`, with **Welcome back!** as the fallback.
- A lavender quick action bar with **+ New note**, **Create quiz**, and
  **Add event / task** links. The links turn light lavender on hover.

- Up to six recent notes fetched from `api/get_recent_notes.php`, with View note,
  Edit, and more options buttons.
- Upcoming tasks and events supplied through Home's props, with a View schedule button.
- Discussion Boards fetched from `api/get_enrolled_courses.php`, with four course
  codes initially and a View More button to reveal the remaining courses.


The dashboard code is grouped under `src/pages/home/`: `Home.jsx`,
`upcoming/` for Upcoming and UpcomingCard, and `quick-actions/` for QuickActions.

On desktop, navigation appears in a left sidebar and the dashboard uses columns.
On smaller screens (below 701px), navigation moves to the bottom, dashboard
sections stack, and all fetched recent notes remain visible.

### Current functionality

The welcome message, recent notes, and discussion pages load from their APIs
using the existing authentication cookie. The welcome request uses GET without
a `user_id` parameter to retrieve the current user's profile. A missing or blank
first name displays **Welcome back!**. Home uses the profile from the shared
session instead of making a separate welcome request. An invalid or failed
initial session check shows a retry screen; a failed background check retains
the authenticated user and their previous profile.
Upcoming receives its items from the caller through `upcomingProps` and displays
its empty message when no items are supplied.

`AuthContext.jsx` owns shared session state for Navbar, Login, and Home. It checks
`get_user_info.php` with the existing cookie when the app starts. Login updates
this same state. API requests send the HttpOnly authentication cookie with
`credentials: 'include'`; the frontend does not retain a copy of the login token
or send a custom authentication header. Navbar shows Account Settings and Logout for authenticated
users, and the logo links to `/home`. Signed-out users see Login/Create Account
and the logo links to the landing page. PageLayout, Home, and StudyGroups allow
Navbar to read the context instead of forcing a default authentication value.
Home and Study Group routes wait for the initial session check and redirect
signed-out users to `/login`.

Login's **Remember me** checkbox is unchecked by default. Checked logins send
`remember_me: true` to `login.php`, which keeps the HttpOnly authentication cookie
for 30 days. Unchecked logins use a session cookie. The checkbox is disabled
while login is pending, and passwords and tokens are not saved in browser storage.

The profile is checked when the app regains focus, becomes visible, and every
30 seconds while visible. A profile HTTP 401 clears the shared session; other
request failures retain an already authenticated session. These checks keep the
Navbar account links and logo destination in sync with the session. HTTP 401
from either Home data loader or Study Group creation also clears the shared
session immediately, causing the protected route to redirect to Login.

Logout sends a credentialed POST to `api/logout.php`, then checks that
`get_user_info.php` returns 401 before clearing the shared state and redirecting
to Login. The backend team still needs to provide `logout.php`; it must revoke
the stored token and expire the HttpOnly `auth_token` cookie. Until then, Logout
shows an error and keeps the current authentication state.

The Home implementation restored on this branch is documented in
`HOME_PAGE_CHANGES.md`, including API contracts, local validation, remaining
work, and the original restoration patch.

Quick actions link to `/notes`, `/quizzes`, and `/schedule`. Navigation and account
links also have destination URLs. Notes, Quizzes, Schedule, and the other
navigation destinations still need page components and routes. A link alone does
not implement a destination page. Recent note actions navigate to
`/view-notes/:note_id` and `/edit-notes/:note_id`; those destination pages still
need routes and components.

`npm run dev` starts the React frontend only. It does not run the PHP endpoints in
`api/` or start a database. Recent notes will show a load error until a local PHP
API and database are available. Protected pages also require a working profile
API to check the login session. Discussion pages show a load error until their
API is available.

### Password recovery

Login's **Forgot password?** link opens `/#/forgot-password`. Recovery pages live
in `src/pages/password-recovery/` and reuse the shared Navbar and account-page
styles. `src/password-reset-api.js` connects them to the existing PHP endpoints:

- `forgot_password.php`: POST with `email` in the query string.
- `check_reset_token.php`: POST with `reset_token` in the query string.
- `reset_password.php`: POST JSON with `reset_token` and `password`.

Email validation runs on blur and submit. Invalid addresses display
**Please enter a valid email address.** with a red input border, including while
focused. Empty addresses display **Email address is required.** Valid edits clear
the error and red styling. Invalid and empty addresses cannot submit a request.

New reset emails link directly to `/#/reset-password?reset-token=...`, matching
the app's hash routes. Older plain `reset-password?reset-token=...` links still
normalize before React starts and require the existing Apache fallback in
`public/.htaccess`. The reset form checks the token, requires matching password
confirmation, and redirects automatically to Login with a success notice. Vite serves the
frontend only; real emails and password updates require the configured PHP API,
database, and SMTP service.

### Recent notes data

RecentNotes and NoteCard live in `src/pages/home/recent-notes/`. The request to
`get_recent_notes.php` uses `credentials: 'include'` to send the existing
`auth_token` cookie. It expects a top-level singular `note` array containing
records with `note_id`, `title`, and `body` fields.
Only the first six response entries are considered. Invalid entries are skipped
without filling their places from later entries.

Blank bodies are valid. Bodies with 100 or more Unicode characters display the
first 100 followed by the literal suffix ` ...`, including at exactly 100
characters. Newline-containing bodies are rejected individually, so an otherwise
valid response may display fewer notes. Malformed responses show the empty
state plus **Error: Failed to load notes**.

Each card has enabled View note, Edit, and three-dot buttons. View and Edit
navigate using that card's note ID; all Edit links use `/edit-notes/:note_id`.
The three-dot button opens a modal share popup with a read-only absolute URL
ending in `#/view-notes/:note_id` and a Share button that copies it. Copy success
and failure have visible feedback. Close, Escape, or clicking the backdrop
dismisses the popup. Custom action callbacks can override these defaults.

### Discussion pages data

DiscussionPages lives in `src/pages/discussion/overview/`. Its GET request to
`api/get_enrolled_courses.php` uses `credentials: 'include'`. It expects
`{"course_enrollment": [{"course_id": 1131, "code": "CSE 300", "name": "Software Engineering", "professor_id": 3001}]}`.
The API supplies accepted enrollments and courses owned by the authenticated
professor, sorted by `course_id` without duplicates; the component preserves
that order. Pending enrollments remain excluded. An empty `course_enrollment` array shows the empty state,
and ordinary request failures show the load error. HTTP 401 clears the shared
session and redirects protected Home to Login. A standalone component without
an auth provider still shows the load error. The request has no body or user ID;
the browser sends the existing `auth_token` cookie when its host, path, and
security rules allow it.
The earlier UI fixtures' `courses` array and flat `"courses[0].course_id"`,
`"courses[0].code"`, and `"courses[0].name"` keys are also supported.

Only course codes are displayed. Codes must be nonblank, single-line strings
with at most 10 Unicode characters, matching the `course.code` database column.
Course IDs must be unique positive integers. Invalid records are skipped with
an error count; empty and failed responses display the invite-code guidance.
View More expands the initial four links to include all valid courses.
The sidebar's Discussion button opens `/discussion`, which reuses this list
inside PageLayout and shows all enrolled course boards immediately.
Join a Course opens a demo popup with a registration-code input. Register for
Course displays a coming-soon message until the joining API is available.

Links point to `/discussion_pages/:course_id` through HashRouter. The discussion
screen uses shared responsive navigation and loads board information. It also
requests discussion posts; when the posts list endpoint returns 404, it retains
the course details and shows a coming-soon message. When available, the list
displays clickable post cards. The New Post link is hidden while posts are unavailable.
PHP list/delete endpoints and the post creation page still need to be supplied. Settings opens
the routed course settings page, with access based on role and ownership.

### Viewing a discussion post

The post detail frontend lives in `src/pages/discussion/post/`. Open
`/#/discussion_posts/<course_id>/<post_id>`; plain URLs such as
`/discussion_posts/1300/100/` normalize to the same hash route when the server's
existing fallback serves React. Discussion remains selected in the shared
desktop sidebar and mobile bottom navigation. The board's post cards link to
this screen when the posts list is available. A missing list endpoint preserves
the course details and coming-soon state.

The screen uses credentialed GET requests to `get_discussion_post.php?post_id=…`,
`get_discussion_replies.php?post_id=…`, and `get_user_info.php?user_id=…`.
The existing post API returns `{"post":{"100":[1300,1160,"2026-10-31 12:30:34","First post","Body"]}}`.
Replies use `{"replies":{"1170":[100,1161,"2026-10-31 12:35:45","Reply body"]}}`.
Named records with the corresponding `course_id`, `post_id`, `user_id`,
`created_at`, `title`, and `body` fields are supported too. Fixture overrides
must contain valid JSON, with quoted object keys and arrays for positional values.

Replies display in chronological order and only belong to the requested post.
Author names come from their profiles, including names without surnames. Dates
use each record's timestamp; timestamps within the last ten minutes show
**Just now**. Bodies preserve line breaks and display HTML as literal text.
Empty post bodies show **[This post was published with an empty body]**.

A malformed or unavailable post hides all post and reply information. Invalid
replies are skipped with an error count; a failed replies request retains the
post and reports **Error: replies failed to load**. Authentication failures clear
the session and return to Login; denied access displays the authorization error.

This is a frontend implementation: `get_discussion_replies.php` is not supplied
locally, and no comment submission endpoint is called. The comment text box is
editable; its disabled Comment button and availability message explain that
posting is coming soon. Draft text is not persisted or submitted.

### Discussion settings

The settings page reuses the desktop sidebar and mobile bottom navigation.
Only the course's professor or an Admin can view its controls. Students redirect
to the course post list before the settings loader sends either API request.
Other professors are checked against `professor_user_id` before the roster is
requested. HTTP 401 expires the shared session; access-denied responses return
to the post list. These UI checks accompany the authorization that each backend
endpoint must enforce.

`get_discussion_info.php?course_id=...` supplies course code, name, description,
and professor names. `get_course_roster.php?course_id=...` supplies an
`enrolled_students` object keyed by student ID, with `first_name`, `last_name`,
`email`, `is_enrolled`, and `invite_code`. Empty rosters retain an input row and
Add student control. Invalid roster records or malformed JSON clear the roster
and display a load error while retaining course info. Names and descriptions
render as literal text, including HTML-looking values. Course info can be edited
with Modify controls, and roster removal, invite regeneration, and course
deletion require confirmation. Successful mutations refetch settings; course
deletion returns to Home. Failed additions highlight the relevant input fields.

Both enrolled and pending students are displayed; `is_enrolled: "False"` displays
Pending. Student records normally belong inside `enrolled_students`; numeric-ID
records beside that object are also supported for the published test fixtures.

Requests use cookie authentication, without storing a token or adding an
`auth_token` header. `post_roster.php` uses POST query parameters: `course_id`,
`first_name`, `last_name`, and `email`. Student removal sends DELETE JSON
`{"course_id": 442, "user_id": 800}` to `delete_course_roster.php`. That PHP handler
also accepts legacy POST query requests. Deploy the updated PHP handler together
with the frontend so DELETE requests are accepted.

The following endpoints are absent locally and need backend integration:

- `get_course_roster.php`, using the response above.
- `patch_discussion_page.php`: proposed PATCH JSON `{course_id, code}`, `{course_id, name}`, or `{course_id, description}`; this edit contract needs confirmation with the backend team.
- `patch_course_roster.php`: PATCH JSON `{course_id, user_id}`.
- `delete_discussion_page.php`: DELETE JSON `{course_id}`.

The frontend shows request failures instead of pretending unavailable mutations
succeeded. Existing PHP name-length checks count bytes, whereas frontend limits
count characters. The current add-roster handler also cannot match accounts
whose surname is SQL NULL; displaying those roster entries is supported.

Professor views have a **Create Course** link on the discussion overview.
Owned courses appear in this list without enrolling the professor as a student.

### Discussion board creation

Discussion frontend code is grouped under `src/pages/discussion/`: `overview/`
contains the course list shared with Home, `creation/` contains the Create Course
form, `board/` contains the course discussion screen, and `settings/` contains
course settings. Each folder keeps its API helper alongside the page.

Open **Discussion → Create Course**, or `/#/discussion/create`. The form uses
the shared authenticated profile from `get_user_info.php`. Only a `Professor`
can see or submit it, including when opening the route directly. Signed-out
users return to Login. The layout follows the supplied examples and uses the
existing desktop sidebar and mobile bottom navigation.

Course Name and Course Number are required. Course Description and the roster
are optional. Course fields enforce the PHP limits of 45, 10, and 100 UTF-8
bytes respectively (the same character counts for ASCII text). Each added
student row requires a name and valid email, and duplicate emails are rejected
without sending a request. Removing a row preserves the other students' values.

`post_discussion_page.php` receives a credentialed POST with query parameters
`name`, `code`, `professor_id`, and `description`. The professor ID comes from
the authenticated profile; a blank description sends the literal string `null`.
After a valid `Course created` response, remaining students are registered
through credentialed POST queries to `post_roster.php` with that same
`course_id`, `first_name`, `last_name`, and `email`. Full names split at the
first space, preserving the remaining surname; a single name sends `last_name=null`
according to the endpoint's parameter convention. This assumes a single-word
first name; mismatches are shown as registration errors.

Successful creation redirects to `/#/discussion_pages/<course_id>`, which loads
`get_discussion_info.php`. The page displays course success, the number of
confirmed registrations, and each failed student with the API error. Registration
failure never triggers another course request. Inputs and submission are locked
while processing to prevent duplicate requests. A lost or invalid successful
creation response requires checking the course before creating again; when its
ID is available, the error includes a link to its board.

API errors, malformed JSON, and connection failures display readable messages.
Failed discussion-post requests do not hide valid course details. These existing
backend limitations remain: `post_roster.php` does not convert the `null` surname
sentinel to SQL NULL for name matching, and an SMTP failure can append text to
its JSON response. Such responses are reported as failures instead of claiming
successful registration. Live database, session-cookie, and email behavior must
be checked against the configured PHP server.

### Connecting upcoming data later

`Upcoming` and `UpcomingCard` live in `src/pages/home/upcoming/`.
Keep fetching in the parent and pass its results through `Home`'s `upcomingProps`:

```jsx
<Home upcomingProps={{ items: upcomingItems, isLoading, error }} />
```

Normalize each task or event into `{ id, type, title, date, course, timeLabel }`.
`id` must be stable and unique within its `type` (`task` or `event`). `date` can be
a `YYYY-MM-DD` string or an ISO timestamp with an explicit timezone; timestamps
display in the browser's timezone. Map an event's `start_at` or a task's `deadline`
to `date` after normalizing the API's date format. Missing dates display **No date**.
`course` and `timeLabel` are optional display text. Pass the items in the order
they should appear; these components do not filter or sort them.

An empty array shows the placeholder. `isLoading` shows a loading message, and
`error` accepts a user-facing error string. `emptyMessage`, `scheduleHref`, and
`onNavigate` can also be supplied through `upcomingProps`; `onNavigate` receives
`('schedule', scheduleHref)` when the schedule link is clicked normally.

## Other commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Create a production frontend build in `dist/`. |
| `npm run preview` | Serve the production build locally after running `npm run build`. |
| `npm run lint` | Check the JavaScript and JSX with Oxlint. |

## Build and deployment

After frontend changes, run `npm run lint` and `npm run build` from this directory.
Development uses `/` as its asset base; production builds and previews use
`/CSE442/2026-Fall/cse-442t/`. Use `import.meta.env.BASE_URL` for public image and
icon paths, while keeping internal page destinations as route paths.

The production dashboard URL is
**https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/home**. A URL ending
in `/home` without `#` depends on server fallback support.

For an authorized deployment, upload all contents of `dist/`, including
`index.html`, `assets/`, and `images/`, directly into
`/data/web/CSE442/2026-Fall/cse-442t/`. Do not nest another `dist/` directory.
Hash routes need no per-page HTML files or Apache rewrite updates; `.htaccess`
is optional for those links. Plain discussion URLs use the fallback in
`public/.htaccess` and normalize to the corresponding hash route. The server
must allow this Apache configuration for those direct URLs to work.
PHP files are separate from the Vite build. Deploy the updated
`api/get_enrolled_courses.php` to the server's `api/` directory to apply the
professor course visibility fix.
To add a future page, create its component, add its `<Route>` in
`src/App.jsx`, and add internal links.

FileZilla and aptitude access remain read-only unless remote changes are
explicitly authorized. Local changes and builds do not authorize uploads.
