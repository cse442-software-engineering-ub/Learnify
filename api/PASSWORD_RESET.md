# Password-reset backend

This implements the ten supplied scenarios using PHP 7.4+ (PHP 8.2+ recommended), PDO MySQL, and MySQL/MariaDB with InnoDB. The original project had no account/login backend. This implementation uses users(id, email, password_hash). If the deployed application already has a different account table, adapt these queries to that existing table before deployment; preserve its student IDs and compatible password hashes so login and study groups resolve the same identity.

## Setup and deployment

1. Apply database/password_reset.sql to the Learnify database. It creates users, password_reset_tokens, account_rate_limits, and the shared study_group_auth_tokens table. Existing tables are not dropped or replaced.
2. Configure api/db_config.php using api/db_config.example.php, or set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD on the PHP server. DB_PASSWORD may be empty locally. Credentials are excluded from builds.
3. For normal email delivery, configure these **server environment variables** (Vite .env variables do not configure PHP):

   APP_ENV=production
   PASSWORD_RESET_EXPOSE_TOKEN=0
   PASSWORD_RESET_MAIL_FROM=your-authorized-sender@example.edu
   PASSWORD_RESET_URL=https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/reset-password

   The sender must be authorized by the server's mail transport. PHP mail() must be configured on the host. The reset URL must be a trusted HTTPS URL without a query or fragment; it is never built from the request's Host header. A missing mail configuration or failed handoff returns 503; failed handoff rolls back the new token and revocation of old tokens. Actual inbox delivery still needs verification on the host.
4. Run npm run build and upload dist/ including its api/ folder and .htaccess. Put the configured db_config.php into the server api/ directory. The database SQL and fixture scripts are kept outside the web build. The new endpoints work under the Buffalo deployment prefix.
5. Existing accounts must contain password_hash() hashes, not plaintext or SHA-256 password hashes. Account registration is outside this task. The seed script below creates only isolated test accounts.

The Forgot Password page now submits to the API. The email link opens /reset-password, where the user enters and confirms a new password. The reset page removes the token from the current address-bar/history entry after reading it and the application uses a no-referrer policy. The existing /login UI is outside this task; the new /api/login.php endpoint supports the requested login check.

## POST API contract

Use URLs without the angle brackets in the original examples. All endpoints accept JSON objects, x-www-form-urlencoded bodies, or multipart form fields. POST query parameters (Postman Params) are also supported for form requests; form-body values win. GET returns 405. JSON requests use their body only. Errors use the JSON field Error; successful responses use message.

| Endpoint | Fields | Success |
| --- | --- | --- |
| api/forgot_password.php | email | 200 with a generic confirmation message. |
| api/reset_password.php | reset_token, password | 200 with message: Password was successfully changed. |
| api/forgot_password.php | reset_token, password | Also changes the password, for compatibility with the original Test 2. |
| api/login.php | email, password | 200 with auth_token and user_id. Send auth_token as the auth_token header to the study-group API. |

| Rejected case | HTTP status | Error |
| --- | --- | --- |
| Empty or missing email | 400 | An email must be provided |
| Malformed email or supplied SQL-like input | 400 | Email is invalid |
| Invalid, missing, or revoked reset token | 400 | Reset token is invalid |
| Already consumed reset token | 400 | Reset token has already been used |
| Expired, unused reset token | 410 | Reset token has expired |
| Invalid login credentials | 401 | Invalid credentials |
| Excessive requests | 429 | Too many requests. Please try again later |

Unknown emails return the same generic 200 message as known emails, without a reset token or account changes:

    If an account exists for this email, a password reset request was successfully created. Check your email.

Known-account email delivery is synchronous, so identical response text is not a guarantee of identical response timing. Rate limits apply per IP and per email in 15-minute windows: forgot 30/IP and 5/email, reset 60/IP, login 60/IP and 20/email. Limits are stored atomically in MySQL. Schedule routine cleanup of expired account_rate_limits and study_group_auth_tokens records, and old consumed/revoked reset records according to the application's retention policy; retained used tokens allow an explicit reuse error.

New passwords require at least 12 Unicode characters and at most 72 bytes, with no null bytes (the bcrypt limit). Passwords are not trimmed. Reset tokens are 32 random bytes encoded as 64 lowercase hex characters, expire after 30 minutes, and are stored only as SHA-256 hashes. Prepared SQL binds all input. User-row locks serialize issuance, redemption and login. Password changes consume the token and invalidate all outstanding reset links and issued login tokens in one transaction. This login endpoint does not establish PHP sessions. Any separate legacy login using $_SESSION['user_id'] must implement its own session revocation.

These token and delivery choices follow the [OWASP Forgot Password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Postman test mode

For Test 1 to receive a token in JSON, use a **dedicated test database ending in _test** and set on that isolated PHP server:

    APP_ENV=test
    PASSWORD_RESET_EXPOSE_TOKEN=1
    DB_NAME=learnify_test

Both flags and a test database are required. Ordinary responses deliver the token only by email. Never enable test-token exposure on a public production service. The test schema uses the same database connection settings as the other endpoints.

Seed a fresh test database once:

    php scripts/seed-password-reset.php

This creates janedoe@gmail.com (initial password InitialPassword123!, overridable with TEST_ACCOUNT_PASSWORD) and reset-expired@example.test, plus the supplied expired Test 4 token on the separate expired account. It refuses to overwrite existing fixture accounts. The supplied unknown email must remain absent.

Import the regenerated postman/learnify-password-reset.postman_collection.json and postman/learnify-password-reset.postman_environment.json. The URLs and statuses now match this backend. Point all three URL variables at your isolated test server. Set expired_reset_token to:

    b7e1a146da745e383d0128fced4d0c5999347f5056c374cb203cc45963bffc63

Keep expected_reset_token blank: valid tokens are random and will not equal the hardcoded Test 1 or Test 2 strings. Run all ten folders in order. Test 2 consumes Test 1's actual returned token. Test 9 reuses that consumed token; it cannot use the separate expired Test 4 token to establish reuse. The collection explicitly skips the fixed-token equality assertion when no fixed token is configured. Update any previously imported local environment too, as the generator intentionally preserves existing local settings.

## Verification

    npm test
    npm run lint
    npm run build

These validate the browser API client, existing Postman scripts and frontend build, without touching accounts. They do not execute PHP.

For executable backend verification, configure a dedicated DB_NAME ending in _test, apply database/password_reset.sql, build the frontend, then run:

    php tests/password-reset-backend.php

The runner starts a local PHP HTTP server automatically, creates unique accounts, exercises all ten scenarios, checks login and earlier-token revocation, compares password/reset/auth records before and after rejected requests, checks Params/form/JSON handling and rate limiting, and removes its own accounts afterward. Run it in an isolated test database with no concurrent test traffic. It also checks separate delivery without JSON token disclosure and rollback on delivery failure using an injected callback. It does not send real email or contact the Buffalo server. PHP, PDO MySQL, proc_open, and local URL streams are required. The fixture seed script is not required for this runner.
