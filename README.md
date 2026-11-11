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
| `/` | Landing page for signed-out visitors; signed-in users redirect to Home. |
| `/signup` | Account signup. |
| `/login` | Login for signed-out visitors; signed-in users redirect to Home. |
| `/forgot-password`, `/reset-password?reset-token=...` | Password recovery. |
| `/home` | Dashboard with profile information, recent notes, and discussion boards. |
| `/study-group-list` | Browse and join study groups. |
| `/study-groups`, `/study-groups/create` | Study group creation form. |
| `/study-groups/join` | Join a study group with a six-digit invitation code. |
| `/study-groups/:groupId` | Study group details, members, posts, and invitations for confirmed group admins. |
| `/settings` | Account settings. |
| `/discussion` | Enrolled discussion boards and courses owned by professors. |
| `/discussion/create` | Professor-only course and discussion board creation. |
| `/discussion_pages/:courseId` | Course discussion screen. |
| `/discussion_pages/:courseId/create_post.html` | Create a discussion post, then return to the course board. |
| `/discussion_pages/:courseId/settings.html` | Course settings, subject to role and ownership checks. |
| `/join-course?shared_invite_code=...` | Public course invitation with login/signup handoff. Without a code, displays No Invite Code. |
| `/quizzes` | Quiz list with sharing, deletion, and links to take a quiz. |
| `/create-quiz` | Quiz creation form. |
| `/take-quiz/:quizId` | Take a quiz and view the submitted score. |
| `/quiz-history` | Completed quiz attempts and retake links. |
| `/notes`, `/schedule`, `/flashcards` | Coming Soon until these pages are implemented. |
| `/view-notes/:id`, `/edit-notes/:id` | Coming Soon for note viewing, sharing links, and editing. |
| `/study-groups/:groupId/discussion` | Coming Soon for study group discussions. |


Dashboard, study group, settings, discussion, numeric course registration, quiz, and Coming
Soon pages require login through the same shared authentication guard.
Shared course invitation pages are public and show only account navigation.
Numeric registration remains available through **Discussion → Join a Course**.
Discussion routes also accept `/discussion_posts/:courseId` and the corresponding
`/settings.html` and `/create_post.html` aliases. Developer screens remain at
`/test` and `/test2`.

The sidebar's **Quizzes** tab opens the quiz list. Home's **Create quiz** shortcut
and the quiz list's **Create Quiz** button open `/create-quiz`. Students can
enter quiz details, add or remove questions and choices, and select multiple
correct answers. **Create Quiz** validates and submits the data to
`api/create_quiz.php`. After the API confirms creation, it redirects to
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

Study group invitations use the existing generation and code-joining endpoints.
The frontend supports confirmed generation/regeneration, copying six-digit codes,
joining by code, inline errors, success navigation, and refreshed membership.
The creation form includes a Max button that sets the member limit to 100.

Admin controls use each member's group-specific `is_admin` flag returned by
`get_study_group_members.php`. The frontend matches the current user's ID to the
roster to identify administrators and display Admin badges. Missing or false
admin flags keep invitation controls hidden.

The checked-in `post_study_group.php` creates a pending membership. After a
confirmed creation response, the frontend calls the existing
`join_study_group.php?group_id=...` endpoint to accept that membership before
opening the group. If acceptance fails, Retry Opening Group retries that step
without creating a duplicate group. Admin rights still require `is_admin = 1`
in the backend; accepting membership does not grant those rights. The creation
endpoint also rejects blank descriptions, despite the frontend's optional
description field. Those two backend behaviors prevent the complete new-group
admin and blank-description acceptance scenarios from passing with frontend-only
changes. No PHP or schema changes are included in this adjustment.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the frontend development server. |
| `npm run lint` | Check JavaScript and JSX with Oxlint. |
| `npm run build` | Build the frontend into `dist/`. |
| `npm run preview` | Serve the production build locally. |

See the [API contracts](docs/api-contracts.md#accept-a-shared-course-invitation-story-180--task-189)
for the course invitation request and response formats.

## Shared responsive typography

Typography is defined once in `src/index.css` using rem-relative sizes. Headings
scale continuously through the 390px, 768px, and 1280px targets and stay at their
minimum or maximum outside that range. CSS handles resizing without a refresh.
The values below use the application's fixed 16px root and 100% browser zoom.

| Tailwind utility | Use | At 390px or less | At 768px | At 1280px or more |
| --- | --- | --- | --- | --- |
| `text-page` | Main page title | 26px | 28px | 32px |
| `text-welcome` | Home welcome heading | 24px | 27px | 30px |
| `text-section` | Section headings | 18px | 19px | 20px |
| `text-body` | Primary content, card titles, and entered field text | 16px | 16px | 16px |
| `text-label` | Labels, buttons, navigation, and action links | 15px | 15px | 16px |
| `text-secondary` | Authors, dates, helper text, and status messages | 14px | 14px | 14px |
| `text-nav` | Compact bottom navigation captions | 10px | 10px | 10px |

Labels and buttons stay at 15px through 768px, then grow smoothly to 16px at
1280px. Body and secondary text stay constant during viewport resizing. The
landing page retains its separate desktop and mobile text sizes. Its account
navigation uses the shared label sizes.

New pages inherit the body size. Semantic HTML headings, form controls, labels,
buttons, `small`, and `time` also have shared defaults. Use the utilities for
roles that differ from an element's default, such as a helper paragraph or an
action link. Plain CSS can use the matching `var(--text-page)` through
`var(--text-secondary)` tokens. Avoid fixed or breakpoint-specific font sizes
for text; reserve fixed sizes for decorative icons. Use unitless line heights,
wrapping layouts, and minimum heights so text can wrap freely. Card titles use
`text-body font-semibold`; reserve `text-section` for actual section headings.

The root stays fixed at 16px. Browser zoom enlarges the interface; changing the
browser's default font size alone does not change these computed text sizes.

Home's welcome title uses its own `text-welcome` size.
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

Mobile navigation shows all eight tabs in one row without horizontal scrolling.
It uses 0.625rem captions, 1.25rem icons, a 3.5rem minimum tab height, and 4px
gaps. All tabs have equal widths and heights, with centered icon frames and
artwork sized to account for each SVG's internal padding. Captions share the
same starting line and reserve room for two lines. Study Group uses two lines;
other captions stay on one
line and use shorter names only when the full name cannot fit that tab. Full
names remain available to assistive technology and through hover titles, and
return as soon as enough width is available.
The content reserves the bar's measured height, including safe-area padding, so
larger fonts do not obscure the last content. A height limit keeps navigation
usable on exceptionally short screens. Desktop navigation continues to use
`text-label` and 20px icons.
Home uses 12px mobile card padding and 16px section gaps.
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
