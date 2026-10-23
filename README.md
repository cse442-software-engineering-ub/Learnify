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
| `/study-group-list` | Browse and join study groups. |
| `/study-groups`, `/study-groups/create` | Study group creation form. |
| `/settings` | Account settings. |
| `/discussion` | Enrolled discussion boards and courses owned by professors. |
| `/discussion/create` | Professor-only course and discussion board creation. |
| `/discussion_pages/:courseId` | Course discussion screen. |
| `/discussion_pages/:courseId/create_post.html` | Create a discussion post, then return to the course board. |
| `/discussion_pages/:courseId/settings.html` | Course settings, subject to role and ownership checks. |
| `/join-course` | Join a course with its registration code. |
| `/quizzes` | Quiz list with filters, sharing, deletion, and links to take a quiz. |
| `/create-quiz` | Quiz creation form. |
| `/take-quiz/:quizId` | Take a quiz and view the submitted score. |
| `/quiz-history` | Completed quiz attempts and retake links. |
| `/notes`, `/schedule`, `/flashcards` | Coming Soon until these pages are implemented. |
| `/view-notes/:id`, `/edit-notes/:id` | Coming Soon for note viewing, sharing links, and editing. |
| `/study-groups/:groupId/discussion` | Coming Soon for study group discussions. |


Dashboard, study group, settings, discussion, course joining, quiz, and Coming
Soon pages require login through the same shared authentication guard.
Discussion routes also accept `/discussion_posts/:courseId` and the corresponding
`/settings.html` and `/create_post.html` aliases. Developer screens remain at
`/test` and `/test2`.

The sidebar's **Quizzes** tab opens the quiz list. Home's **Create quiz** shortcut
and the quiz list's **Create Quiz** button open `/create-quiz`. Students can
enter quiz details, add or remove questions and choices, and select multiple
correct answers. **Create Quiz** validates and submits the data to
`api/post_quiz.php`. After the API confirms creation, it redirects to
`/#/take-quiz/<quiz_id>`. Quiz taking, submission, history, and list endpoints
are present in `api/` and require a configured PHP/database environment.

Each Coming Soon page displays **Coming Soon**, **This feature is not available
yet.**, and **Back to Home**. The button returns to `/home` without signing out.
These explicit placeholder routes preserve access to implemented pages. See the
[updated manual test plan](docs/coming-soon-test-plan.md) for navigation, direct
link, refresh, and sign-in checks.

## Known gaps

- Notes browsing, viewing, and editing, Schedule, Flashcards, and study group
  discussions currently display Coming Soon.
- Posting comments on discussion posts remains unavailable.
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

## Shared responsive typography

Typography is defined once in `src/index.css`. Sizes scale continuously with
the available viewport width from 390px to 1280px and stay at their minimum or
maximum outside that range. CSS handles resizing without a page refresh.

| Tailwind utility | Use | At 390px or less | At 768px | At 1280px or more |
| --- | --- | --- | --- | --- |
| `text-page` | Main page title | 26px | 26.85px | 28px |
| `text-section` | Section headings | 15px | 16.27px | 18px |
| `text-body` | Primary content, card titles, and entered field text | 13.5px | 13.92px | 14.5px |
| `text-label` | Labels, buttons, navigation, and action links | 13px | 13.42px | 14px |
| `text-secondary` | Authors, dates, helper text, and status messages | 11.5px | 11.71px | 12px |
| `text-nav` | Mobile navigation captions | 10.5px | 10.92px | 11.5px |

All shared text sizes are 1.5px above the original scale. The landing page
retains its separate desktop and mobile font sizes.

New pages inherit the body size. Semantic HTML headings, form controls, labels,
buttons, `small`, and `time` also have shared defaults. Use the utilities for
roles that differ from an element's default, such as a helper paragraph or an
action link. Plain CSS can use the matching `var(--text-page)` through
`var(--text-secondary)` tokens. Avoid fixed or breakpoint-specific font sizes
for text; reserve fixed sizes for decorative icons. Use unitless line heights,
wrapping layouts, and minimum heights so text can wrap freely. Card titles use
`text-body font-semibold`; reserve `text-section` for actual section headings.

The root font stays at 16px so Tailwind's rem-based spacing and layout
breakpoints do not change when text scales.

Home's welcome title uses the page size minus 2px with tighter line spacing.
Its quick-action banner places the copy on the left and compact buttons on the
right once the banner has enough room; narrower banners stack the two groups.

Shared spacing tokens in the same theme keep the layout compact and consistent:

| Example utilities | Purpose | Responsive range |
| --- | --- | --- |
| `px-page-gutter`, `py-page-block` | Page edges | 16–28px horizontal, 20–32px vertical |
| `mt-section`, `gap-section` | Separate major sections | 20–28px |
| `p-card` | Space inside cards and forms | 16–20px |
| `gap-content`, `mt-content` | Separate related content | 8–12px |
| `gap-field`, `mt-field` | Separate form fields | 16–20px |
| `px-control-x`, `py-control-y` | Space inside controls | 12px horizontal, 8px vertical |

Use these tokens on future pages. Leave at least 8px between a label and its
field, and let cards and form columns respond to their own available width.
The shared page layout supports up to 1100px of content; automatic card grids
and container queries keep columns comfortable on smaller screens.

Mobile navigation uses a single-row, 68px bottom bar. Its compact captions use
`text-nav` (10.5px at the smallest mobile widths) and wrap within each item so
all eight destinations fit at 320px. Desktop navigation uses the regular label
size. Home uses 12px mobile card padding and 16px section gaps.
Discussion Boards keeps its purple background on mobile; Upcoming stays unboxed.
The desktop layout uses the shared card and section spacing above.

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
