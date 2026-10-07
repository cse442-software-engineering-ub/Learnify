# Postman collections

For password reset, see [Password reset setup and verification](PASSWORD_RESET.md).
Import `learnify-password-reset.postman_collection.json` and its local environment
to run the ten password-reset scenarios.

## Modify Email Postman tests

1. In Postman, import `learnify-email.postman_collection.json` and `learnify-email.local.postman_environment.json`.
2. Select the **Learnify Email - Supplied Test Tokens** environment.
3. Open **Learnify - Modify Email (10 Tests)** in Collection Runner and run one iteration with all ten requests selected.

The collection targets `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/patch_email.php`. To use a different deployment, change the collection's `api_base_url` variable.

Each request checks its expected HTTP status. Tests 1–9 also compare the complete JSON object from the specification. Test 10 checks that no Cookie header is configured and expects HTTP 401, without requiring an unspecified response body.

The cookie jar is disabled on every request, so existing Postman cookies cannot add an auth_token to Test 10 or override another test's explicit Cookie header. Automatic redirects are disabled so the assertions check the endpoint's direct response.

Test 6 omits the email parameter; Test 8 sends `email=`. Test 2 sends one space. Test 7 sends the query parameter `email=67`. Test 9 uses the email endpoint and preserves the exact quoted email from the specification.

Before running, the account for Test 1 must have `janedoe@gmail.com`, and the account for Test 9 must have `Prince@buffalo.edu`. Those two tests update the accounts; restore their initial emails before another run.

The local environment contains the supplied tokens and is excluded from Git. The tracked collection contains blank token defaults. Each authenticated request reads its token directly from the active environment and sets a local variable for the Cookie header, preventing Runner data or other local values from overriding the environment token.

If authentication fails before sending, the error distinguishes a missing or disabled environment variable from an empty local/current value. Re-import the environment file to restore the supplied tokens when necessary. After updating the collection file, re-import it into Postman and open the newly imported request; existing request tabs may still contain the old script. Select the environment for each new Runner run as well.
