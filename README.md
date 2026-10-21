# Learnify

Learnify is a study app built with React, Vite, and Tailwind CSS, with PHP APIs
and a SQL database for connected features.

## Run locally

Install Node.js 22.12 or newer and npm, then run these commands from the project
root:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, usually **http://localhost:5173/**. Press
**Ctrl+C** to stop the server.

Vite serves the frontend only. It does not execute PHP, start a database, or
proxy API requests by default. Login, protected pages, and connected features
require PHP hosting alongside the frontend, or a configured local proxy, plus
the database.
Account confirmation and password reset emails also require SMTP.

## Pages and current features

The app uses hash routes. Open pages with URLs such as `/#/home`; internal
links use paths such as `/home`.


| Route | Purpose |
| --- | --- |
| `/` | Landing page. |
| `/signup`, `/login` | Account signup and login. |
| `/forgot-password`, `/reset-password?reset-token=...` | Password recovery. |
| `/home` | Dashboard with profile information, recent notes, and discussion boards. |
| `/study-groups`, `/study-groups/create` | Study group creation form. |
| `/settings` | Account settings. |
| `/discussion` | Enrolled discussion boards and courses owned by professors. |
| `/discussion/create` | Professor-only course and discussion board creation. |
| `/discussion_pages/:courseId` | Course discussion screen. |
| `/discussion_pages/:courseId/create_post.html` | Create a discussion post, then return to the course board. |
| `/discussion_pages/:courseId/settings.html` | Course settings, subject to role and ownership checks. |
| `/create-quiz` | Quiz creation form. |


Dashboard, study group, settings, discussion, and quiz pages require login.
Discussion routes also accept `/discussion_posts/:courseId` and the corresponding
`/settings.html` and `/create_post.html` aliases. Developer screens remain at
`/test` and `/test2`.

The sidebar's **Quizzes** tab temporarily opens **Create Quiz**. Students can
enter quiz details, add or remove questions and choices, and select multiple
correct answers. **Create Quiz** validates and submits the data to
`api/post_quiz.php`. After the API confirms creation, it redirects to
`/#/take-quiz/<quiz_id>`; the Take Quiz page is not implemented yet.
The endpoint is absent locally, so persistence and a general Quizzes page
remain pending.

## Known gaps

- Quiz requests are connected, but `api/post_quiz.php` is absent locally;
  saving requires a deployed endpoint matching the documented contract.
- Home's **Create quiz** shortcut still targets the unfinished `/quizzes` route;
  use the sidebar to open Create Quiz.
- Notes browsing, viewing, and editing, plus Schedule and Flashcards, do not
  have page routes yet.
- Discussion joining remains a placeholder in the UI.
  Some course-setting operations still need backend integration; see the
  [API reference](docs/api-contracts.md#discussion-settings).
- Upcoming tasks and events need a data source. Home currently accepts them
  through props.

PHP files for logout, roster loading, and invite regeneration already exist in
`api/`. Local file availability does not verify live deployment or compatibility
with every frontend request. The [API reference](docs/api-contracts.md) records
current contracts and integration gaps.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the frontend development server. |
| `npm run lint` | Check JavaScript and JSX with Oxlint. |
| `npm run build` | Build the frontend into `dist/`. |
| `npm run preview` | Serve the production build locally. |

## Build and deployment

Before deploying frontend changes, run:

```sh
npm run lint
npm run build
```

Production builds use `/CSE442/2026-Fall/cse-442t/` as their asset base. The Home
URL is **https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/home**.

For an authorized deployment, upload the **contents** of `dist/` directly into
`/data/web/CSE442/2026-Fall/cse-442t/`, including assets and images. PHP files are
separate from the Vite build and must be deployed to the server's `api/`
directory. The existing `public/.htaccess` supports selected direct URLs when
Apache permits its configuration; use hash URLs for shared links.

Remote changes require explicit authorization. Local edits and builds do not
authorize uploads.

## Developer references

- [API contracts and frontend integration](docs/api-contracts.md): authentication,
  request and response formats, validation limits, and future integration examples.
- [Database schema](research/Create_DB.sql).
