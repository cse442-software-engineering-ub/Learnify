# Learnify

## Forgot Password frontend

The root URL and `/forgot-password` show the responsive Forgot Password page from the supplied desktop/mobile reference. On small screens, the feature introduction and desktop navigation are hidden and the reset card is centered. The email field validates required and malformed values. Valid submissions call the PHP password-reset endpoint, which sends an expiring reset link after server mail configuration. `/reset-password` accepts the link and submits the new password. The Log in link targets `/login`.

React study group creation and listing, with a PHP/MySQL creation endpoint. The creation page follows the supplied Learnify reference, including the responsive form, black navigation bar, purple wordmark, and optional session details.

## Local frontend

Use Node.js 22.12+ (or a supported newer version).

```sh
npm ci
npm run dev
```

Open `http://localhost:5173/study-groups/create`. The root URL opens the Forgot Password page. `/study-groups` is the list page.

```sh
npm test
npm run lint
npm run build
```

The dependency-free Node tests check the exact creation request, required fields, course and member-count validation, optional-field normalization, API errors, and list loading. They mock the API and do not access student accounts or the production database. Browser interaction and live database checks still need the deployed service and login integration.

## PHP and database setup

Use PHP 7.4+ with PDO MySQL and MySQL/MariaDB with InnoDB. Apply `database/study_groups.sql` to the Learnify database. It creates:

- `study_groups`, with a unique key on `(created_by, course_code, group_name)` to reject concurrent duplicate creations.
- `group_memberships`, with the creator inserted as `owner` in the same transaction as their group.
- `study_group_auth_tokens`, with SHA-256 token hashes, student IDs, and expiration times.

Copy `api/db_config.example.php` to `api/db_config.php` and configure the database credentials. This file is ignored by Git and excluded from builds. Alternatively, provide `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` through the server environment.

After an existing student login succeeds, store its token hash server-side using a prepared statement. For a manually provisioned test account, substitute its token and student ID in this SQL:

```sql
INSERT INTO study_group_auth_tokens (token_hash, user_id, expires_at)
VALUES (SHA2('REPLACE_WITH_TEST_TOKEN', 256), 101, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY));
```

Provision the supplied test tokens against the corresponding test student IDs before running the Postman scenarios. Tokens are not shipped in source code. A login should create an unpredictable token (for example, `bin2hex(random_bytes(32))`), store only its hash, and remove its record on logout.

The frontend reads `auth_token` from session storage (preferred) or local storage and sends it as the `auth_token` header. A server-side login may instead set `$_SESSION['user_id']`. The optional JSON `user_id` must match the authenticated identity; the browser never sends or chooses it. Student login, registration, About, and Contact pages are outside this implementation and must be connected to the corresponding navigation destinations.

## Deployment to Buffalo

Copy `.env.example` to `.env`, keeping:

```dotenv
VITE_BASE_PATH=/CSE442/2026-Fall/cse-442t/
```

Run `npm run build` and upload the contents of `dist/` to the application's Apache directory, including the generated `api/` folder and hidden `.htaccess` file. Put the configured `db_config.php` into the server's `api/` folder. Apache must enable `mod_rewrite` and allow the supplied `.htaccess` rules. The SQL schema is deliberately kept outside web build output.

The rewrite rules serve HTML for `GET /study-groups/create` and route `POST /study-groups/create` to PHP. Group listing uses `GET /api/study_groups.php?action=list`. Asset and navigation URLs respect the deployment prefix.

Creation sends this exact JSON when the optional fields are empty and visibility is public:

```json
{
  "group_name": "Algorithms Study Crew",
  "course_code": "CSE331",
  "group_size": 5
}
```

Optional values use `description`, `meeting_date` (`YYYY-MM-DD`), `start_time` (`HH:MM`), `location`, and `visibility` (`public` or `private`). Maximum members is an integer from 2 through 100, including the creator.

The creation endpoint returns HTTP 200 with `{ "group_id": <current ID> }`. Missing name, missing course, and duplicates return the HTTP 400 errors in the task specification. Missing, invalid, or expired authorization returns HTTP 401. Private groups are listed only for their creator or members. Membership join requests and resource posting are outside the creation task.

## Local PHP server

After building and configuring the database, run:

```sh
php -S 127.0.0.1:8080 -t dist api/router.php
```

Open `http://127.0.0.1:8080/study-groups/create` with `VITE_BASE_PATH=/` for a local build. To develop with Vite and PHP together, set `VITE_BASE_PATH=/` and `VITE_API_PROXY_TARGET=http://127.0.0.1:8080` in `.env`, then run both servers. The proxy forwards only API paths and preserves browser page requests.

## Database integration checks

Apply the schema to a dedicated database whose name ends in `_test`, set the `DB_*` environment variables for that database, and run:

```sh
php tests/study-group-service.php
```

These checks create temporary fixtures, test authorization, group creation, creator membership, duplicate rejection, validation, and private-group listing, and clean up their own fixtures. They do not target the production database. Test the Apache rewrite and HTTP responses separately through the supplied Postman scenarios.

For backend Test 3 in the supplied scenarios, query the submitted name, `No Course Code`, rather than `No Course Group`, when checking that no row was inserted.

## Password-reset backend

`POST /api/forgot_password.php`, `POST /api/reset_password.php`, and `POST /api/login.php` now implement password reset and the login verification. The forgot endpoint also accepts `reset_token` and `password` for the supplied Test 2. Apply `database/password_reset.sql` and configure the existing DB credentials before using them.

See [backend setup, API contract, Postman fixtures and verification](api/PASSWORD_RESET.md). Token exposure is restricted to explicit test mode with a dedicated test database; valid tokens are random, expiring and single-use. Run `php tests/password-reset-backend.php` with a dedicated `_test` database to exercise the actual PHP endpoints and check rejected requests do not mutate accounts.
