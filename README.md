# Learnify

Learnify is a study app built with React, Vite, and Tailwind CSS, with PHP APIs
and a SQL database for connected features.

## Run locally

Install Node.js 22.12 or newer and npm, then run these commands from the project
root:

```sh
npm ci
npm run dev:mock
```

Open the URL printed by Vite, usually **http://localhost:5173/**. Press
**Ctrl+C** to stop the server.

Mock mode starts with a demo student session so you can open protected pages and
preview forms without PHP. After logging out, use any email address and a
nonempty password to log back in. It saves nothing and uses placeholder responses
for other APIs; some pages may show empty states or load errors.

To start the frontend without mock responses:

```sh
npm run dev
```

Vite serves the frontend only. It does not execute PHP, start a database, or
proxy API requests by default. Real login and connected features require PHP
hosting alongside the frontend, or a configured local proxy, plus the database.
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
| `/discussion_pages/:courseId/settings.html` | Course settings, subject to role and ownership checks. |
| `/create-quiz` | Quiz creation preview. |

Dashboard, study group, settings, discussion, and quiz pages require login.
Discussion routes also accept `/discussion_posts/:courseId` and the corresponding
`/settings.html` alias. Developer screens remain at `/test` and `/test2`.

The sidebar's **Quizzes** tab temporarily opens **Create Quiz**. Students can
enter quiz details, add or remove questions and choices, and select multiple
correct answers. **Create Quiz** validates and collects the data locally;
saving and a general Quizzes page remain pending.

## Known gaps

- Quiz saving is not connected, and `api/post_quiz.php` is absent locally.
- Home's **Create quiz** shortcut still targets the unfinished `/quizzes` route;
  use the sidebar to open Create Quiz.
- Notes browsing, viewing, and editing, plus Schedule and Flashcards, do not
  have page routes yet.
- Discussion joining and post creation/listing remain placeholders in the UI.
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
| `npm run dev:mock` | Start the frontend with a demo student session and placeholder APIs. |
| `npm run dev` | Start the frontend without mock APIs. |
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
