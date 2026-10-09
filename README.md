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
- `/home`: Home dashboard.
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

- A black header with the Learnify logo, Login, and Create Account links.
- Navigation for Home, Notes, Quizzes, Discussion, Schedule, Flashcards,
  Study Group, and Settings.
- A welcome message displaying **Welcome back, User1202**.
- A lavender quick action bar with **+ New note**, **Create quiz**, and
  **Add event / task** links. The links turn light lavender on hover.
- Six sample recent notes with View note, Edit, and more options buttons.
- An Upcoming section displaying **No upcoming tasks or events yet.** and a View
  schedule link.
- Four pinned course folders: CSE-312, CSE-442, EAS-360, and STA-301.

The dashboard code is grouped under `src/pages/home/`: `Home.jsx`,
`upcoming/` for Upcoming and UpcomingCard, and `quick-actions/` for QuickActions.

On desktop, navigation appears in a left sidebar and the dashboard uses columns.
On smaller screens (below 701px), navigation moves to the bottom, dashboard
sections stack, and only the first three recent notes are shown.

### Current functionality

The dashboard currently uses hardcoded sample content. The displayed username,
notes, and folders are not loaded from a signed-in account or database. Upcoming
tasks and events start empty and are not fetched yet.
The header starts in its signed-out state.

Quick actions link to `/notes`, `/quizzes`, and `/schedule`. Navigation and account

links also have destination URLs. Notes, Quizzes, Schedule, Signup, and the other
navigation destinations still need page components and routes. A link alone does
not implement a destination page. Handlers for the note, schedule, and folder
buttons also still need to be connected.

`npm run dev` starts the React frontend only. It does not run the PHP endpoints in
`api/` or start a database. PHP and database configuration are not needed to view
the current sample dashboard.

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
is optional. To add a future page, create its component, add its `<Route>` in
`src/App.jsx`, and add internal links.

FileZilla and aptitude access remain read-only unless remote changes are
explicitly authorized. Local changes and builds do not authorize uploads.
