# Learnify

Learnify is a study dashboard built with React, Vite, and Tailwind CSS.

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

The app opens the **Home dashboard** by default. It includes:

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

On desktop, navigation appears in a left sidebar and the dashboard uses columns.
On smaller screens (below 701px), navigation moves to the bottom, dashboard
sections stack, and only the first three recent notes are shown.

### Current functionality

The dashboard currently uses hardcoded sample content. The displayed username,
notes, and folders are not loaded from a signed-in account or database. Upcoming
tasks and events start empty and are not fetched yet.
The header starts in its signed-out state.

Quick actions link to `/notes`, `/quizzes`, and `/schedule`. Navigation and account
links also have destination URLs, but the React app currently renders Home for
all paths. Dedicated pages still need to be added, and note and folder buttons
still need handlers.

`npm run dev` starts the React frontend only. It does not run the PHP endpoints in
`api/` or start a database. PHP and database configuration are not needed to view
the current sample dashboard.

### Connecting upcoming data later

`Upcoming` and `UpcomingCard` live in `src/components/features/home/upcoming/`.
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
