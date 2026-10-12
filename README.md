
# Learnify

React/Vite frontend for login and password recovery, matching the supplied
[Figma desktop and mobile designs](https://www.figma.com/design/PhwMhfPITugsrdbBJZTMeG/Learnify?node-id=0-1).

## Run

```sh
npm install
npm run dev
```

Open the URL printed by Vite. The default page is the updated Forgot Password
reference (Figma nodes 18:38 and 18:99). Log In remains available at /login.

The headers use the supplied Learnify logo, stored locally at
`public/design-assets/learnify-logo.png`. The reference also uses three SVG feature icons.
Run `npm run design:assets` to download them into `public/design-assets/`.
These Figma download links expire; if necessary, export the artwork from Figma
and place it there with the filenames listed by the downloader.

**Current workspace limitation:** the supplied logo is installed and verified
on desktop and mobile. The three reference feature icons remain missing because
outbound Figma asset downloads are blocked. The read-only Figma connector supplied the design, but the alternative
export call was rejected because this session disallows tool approval.

## Local acceptance-test accounts

Without `VITE_AUTH_API_URL`, the app uses a **browser-only demo service**.
It does not send emails or update real accounts. Demo passwords and token state
persist in localStorage across page refreshes. The demo is for development and
acceptance testing, not production authentication.

- Temporary confirmed account: `JohnDoe`, `darrenhui05@gmail.com`, password `password`.
- `johndoe@gmail.com` remains an alias for the original acceptance tests.
- The current scope is frontend only. No real emails are sent by the demo.
- Unconfirmed account: `unconfirmed@gmail.com`, password `password`.
- Example new password: `NewPassword123!`.
- Valid, unused reset URL:
  `/reset-password?reset-token=0047fed1835a6c684eb5f5ecf212b0e34e6f7048f128a7746815f233dce58deb`.
- Expired reset URL: `/reset-password?reset-token=expired-token`.
- Invalid reset URL: `/reset-password?reset-token=invalid123`.

The fixture token expires 30 minutes after demo initialization. It is consumed
after reset and remains invalid after refresh. To restart a manual test with the
original account, remove the localStorage entry `learnify.demo.auth.v1` and the
sessionStorage entries `learnify.demo.session.v1` and `learnify.resetRequest`,
then reload. Automated tests start with isolated storage.

Forgot Password opens a verification-code flow. On Check Your Email, expand
**View local demo email** to get the generated code or open its reset link.
Passwords reached through the code flow require confirmation. Direct emailed
links use the single New Password field shown in Figma.

Successful resets navigate to `/login?reset=success`, displaying the Figma
success screen. **Back to Login**, or the automatic transition after four
seconds, opens the login form with a persistent success notice. All outstanding
tokens for the account are invalidated, and the old password stops working.

## Production backend integration

Copy `.env.example` to `.env` and set `VITE_AUTH_API_URL` to your backend's
auth endpoint prefix, such as `/api/auth`. Restart Vite after changing it.

The frontend then switches entirely to the HTTP service. It does not seed
accounts or display demo email information. Requests use JSON and
`credentials: include` for server-managed sessions.

| Method | Endpoint relative to prefix | Request | Success response |
| --- | --- | --- | --- |
| POST | /forgot-password | { email } | { requestId } |
| POST | /verify-reset-code | { requestId, code } | { token } |
| POST | /validate-reset-token | { token } | { valid: true } |
| POST | /reset-password | { token, password } | { success: true } |
| POST | /login | { email, password } | { user: { id, username, email } } |
| GET | /me | — | { user: { id, username, email } } |
| POST | /logout | {} | { success: true } |

Errors use a non-2xx status and `{ message, code }`. Invalid, expired,
modified, missing, and used tokens must return code `INVALID_TOKEN` and message
`Sorry, this verification code is invalid`. Unconfirmed accounts use
`ACCOUNT_UNCONFIRMED`; an unauthenticated /me request uses `UNAUTHENTICATED`.

The backend must deliver the email, validate tokens without consuming them,
enforce expiration and account confirmation, atomically invalidate tokens when
resetting the password, securely hash passwords, invalidate existing sessions
as appropriate, and reject the old password. The only existing PHP endpoint in
this repo is the notes demo; no production authentication backend is supplied.

For Apache hosting in a subdirectory, keep the current Vite relative asset base
and configure the web server to serve `index.html` for frontend routes such as
`/reset-password` and `/login`. Keep API routes outside that rewrite.

Inter, Istok Web, and Alfa Slab One are loaded from Google Fonts, with local fallback fonts
when that service is unavailable.

## Validation

```sh
npm test
npm run lint
npm run build
```

The built-in Node suite covers 22 auth and integration cases, including all
nine task tests and all four user-story scenarios.

For browser acceptance tests, first make Playwright and Chromium available,
start `npm run dev`, then run:

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

The 15 browser cases exercise rendered forms, validation, refresh, success
navigation, login with old/new passwords, code confirmation, and layout at
320px, 360px, 820px, and 1280px. `LEARNIFY_TEST_URL` can override the default
`http://127.0.0.1:5173`. Existing tooling can be selected through
`PLAYWRIGHT_MODULE` and `PLAYWRIGHT_EXECUTABLE_PATH`.

The signed-in demo account retains the existing Load Demo Note functionality.
