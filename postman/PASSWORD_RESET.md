# Password reset Postman collection

The collection contains all ten supplied scenarios and three fresh login checks.
Test 1 captures a generated token, Test 2 consumes it and confirms the new
password works, and Test 9 replays that identical token. Missing configuration,
failed prerequisites, unexpected status codes and contradictory success/error
responses cannot count as successful tests.

## Implemented backend

The PHP backend is now included. See [backend setup and test fixtures](../api/PASSWORD_RESET.md).
The shareable environment is configured for /api/reset_password.php and /api/login.php,
400 invalid/reused tokens, 410 expired tokens, 401 login failure, and the generic 200
unknown-email response. Use a dedicated test server with token exposure enabled as
documented there, point all URL variables at that server, and seed the expired fixture.
Keep expected_reset_token blank because valid tokens are random. Existing local imports
retain their settings and must be updated to this contract manually.

## Import and run

1. Import `learnify-password-reset.postman_collection.json` and
   `learnify-password-reset.local.postman_environment.json`.
2. Select **Learnify Password Reset - Local Fixtures** and configure the required
   values below. For a shareable starting environment, use
   `learnify-password-reset.postman_environment.json`; its fixture tokens are blank.
3. Run **Learnify - Password Reset (10 Scenarios)** in Collection Runner, with all
   ten folders selected in their original order and one iteration.
4. Review failures and the assertions labelled **MANUAL**. Complete the database
   checks below before declaring all acceptance criteria passed.

After replacing an existing import, open the newly imported collection; an
already-open request tab may still contain the old scripts. Tests 2 and 9 require
the same Runner run as Test 1. Captured tokens are
[local variables](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-variables/)
and expire with the run. Separate clicks on **Send** cannot carry that state
between requests.

All thirteen requests use POST and `application/x-www-form-urlencoded` bodies.
The cookie jar and automatic redirects are disabled. Login requests start
without an authentication cookie or Authorization header. The default login
contract is a POST form and a JSON response; if the actual endpoint differs,
adapt its request and scripts in the generator before regenerating.

## Required configuration

| Variable | Value to supply |
| --- | --- |
| `forgot_password_url` | Defaults to the supplied `/api/forgot_password.php` URL without angle brackets. |
| `reset_password_url` | Confirmed reset endpoint. Set it to the forgot URL if the same PHP endpoint implements both operations, as shown in the original Test 2. |
| `login_url` | Confirmed login endpoint. |
| `invalid_token_status`, `expired_token_status`, `reused_token_status` | Exact 4xx codes from the API contract. Blank, malformed or non-4xx values prevent those requests. No error code is assumed. |
| `login_success_status`, `login_failure_status` | Actual login status codes. Success defaults to 200; failure requires configuration. A failure status of 200 is supported only with failed authentication evidence and an error message. |
| `unknown_email_status`, `unknown_email_message_path`, `unknown_email_message` | Exact unknown-account response contract. The path defaults to `message`. These values must be configured. |
| `expired_reset_token` | A fixture proven expired and unconsumed in the database. The local environment preserves the supplied Test 4 token. |
| `reset_token_path` | Dot-separated JSON path to the generated token; default `reset_token`. |
| `success_message_path`, `error_message_path` | JSON success/error paths; defaults `message` and `Error`. Match them to the real response schema. |
| `login_success_path` | JSON path proving successful authentication; default `auth_token`. |
| `login_failure_message_path` | JSON path to the failed-login error message; default `Error`. |

The known success/reset-request statuses are 200. Empty, missing, invalid-format
and SQL-like email inputs require 400. A missing setting produces a failed
configuration assertion and
[skips the request](https://learning.postman.com/docs/tests-and-scripts/write-scripts/postman-sandbox-reference/pm-execution/).
It does not pass the scenario. Configure the whole environment before starting;
changing settings during a run invalidates its captured-token prerequisites.

Optional settings:

- `login_email_field` and `login_password_field` default to `email` and `password`.
- `login_success_mode=token` requires a nonempty string token and rejects empty,
  numeric, boolean, object and placeholder values. For an API returning a typed
  success flag, set `login_success_mode=value`, its field path, and
  `login_success_value` to a scalar JSON value such as `true`. The comparison
  preserves type: the string `"true"` does not match boolean `true`.
- `created_message`, `changed_message`, `invalid_token_message`,
  `expired_token_message`, `reused_token_message`, `required_email_message` and
  `invalid_email_message` enable exact message comparisons. Blank values use
  semantic text checks. The implementation's exact API messages are documented in ../api/PASSWORD_RESET.md.
- `account_email`, `new_password` and `rejected_password` default to the supplied
  Jane account, `NewPassword123!` and `AnotherPassword123!`. The two passwords
  must differ for Test 9.
- `expected_reset_token` enables the exact Test 1 comparison. The local
  environment may contain the supplied `70656ab85dae7fec199a17879b58c20b7f0c434d8fcab12c3c86af75cfcad148`.
  New environments leave it blank. Clear this value in older imports when testing random tokens; the fixed-token assertion is then
  explicitly skipped. A configured fixture mismatch fails Test 1 and blocks Test 2.

Configuration is read directly from the active environment, falling back to
collection defaults. Runner data cannot override credentials or captured tokens.
Variables starting `_pr_` are reserved for local runtime state. Generated tokens
are never written to collection, environment or global variables. Renaming
requests does not change their scenario logic.

## Fixtures and token corrections

Ensure `janedoe@gmail.com` exists and `unknownaccount123@gmail.com` does not.
Test 2 changes Jane's password. Restore/recreate account and reset fixtures before
rerunning; the collection does not seed the database or restore the old password.

The original Test 2 token differs from Test 1's expected token. As requested, Test
2 now uses Test 1's generated token. The original Test 9 token is also the expired
Test 4 fixture. Test 9 now reuses the token successfully consumed by Test 2 and
confirmed by Test 2's fresh login. After rejection, a fresh login with
`NewPassword123!` must succeed and one with `AnotherPassword123!` must fail.

An unknown, malformed or already consumed token does not establish the expiry
branch. Record the expired fixture's account, expiration and unconsumed state.
If issuing a new reset invalidates older tokens, provision the expired fixture
on a separate test account so Test 1 does not invalidate it.

## Manual evidence

These assertions remain **skipped**, not passed, in Postman:

- **Tests 3 and 4:** compare the affected account's password hash immediately
  before and after each rejected request. Their submitted password already equals
  the password set by Test 2, so login alone cannot detect a write of that same
  password. For Test 4, also retain the fixture's expiry evidence.
- **Test 8:** inspect reset records and password hashes for other-account changes.
  The response assertion checks the configured token path and common nested
  reset/authentication-token fields; it is not proof that every disclosure route
  or account mutation is absent.
- **Test 10:** inspect server/database audit evidence or the relevant backend code
  and before/after records to prove the SQL-like input was not executed and other
  accounts were unaffected. HTTP 400 verifies public rejection only.

## Maintenance and validation

Run `node scripts/generate-password-reset-postman.mjs` to regenerate the collection
and example environment. Existing local environment settings, including cleared
fixture values and disabled entries, are preserved; newly introduced settings
are added. The local environment is ignored by Git.

`npm.cmd test` executes the shipped scripts in a network-free harness, covering
token flow, stale state, configuration changes, missing settings, false success
responses, login evidence and exact error assertions. This is not a real
Postman/Newman run. Newman could not be installed here because the environment
blocked npm downloads. The deployed API has not been contacted for this task.
