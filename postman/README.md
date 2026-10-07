# Learnify Postman tests

## Modify Personal Information (10 tests)

1. In Postman, import `learnify-personal-information.postman_collection.json` and `learnify-personal-information.local.postman_environment.json`.
2. Select the **Learnify Personal Information - Supplied Test Tokens** environment.
3. Run **Learnify - Modify Personal Information (10 Tests)** once in Collection Runner with all ten requests selected.

The collection targets `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/patch_personal_information.php`. Every request uses PATCH with query parameters in Params and no request body. Change the collection's `api_base_url` variable to target another deployment.

Every request checks its specified HTTP status. Tests 1-8 and 10 compare the complete JSON response. Test 9 checks HTTP 400, the absence of a Cookie header, and an authentication or authorization error message without assuming an unspecified JSON structure. The cookie jar and automatic redirects are disabled for every request.

The supplied tokens are in the local environment file, which is excluded from Git. The tracked collection has blank token defaults. Each authenticated request reads its token directly from the selected environment and sets a local variable for its Cookie header, following the email collection's existing approach. Re-import the environment file if a token has no local/current value, and select this environment separately for each Runner run.

The supplied test cases require these starting account names:

| Test | First name | Last name |
| --- | --- | --- |
| 1 | Bob | Pepper |
| 3 | Alex | empty |
| 6 | You | Tube |
| 7 | JP | Morgan |
| 10 | You | Tube |

Tests 1, 3, and 10 change the account names. Restore those fixtures before rerunning; the collection does not reset them.

The collection preserves the original expectations with these interpretations and conflicts documented:

- Test 2 omits `first_name`; Test 7 sends `first_name=&last_name=`. The unspecified first-name value in Test 7 is interpreted as an empty string.
- Test 4 sends one literal space for each name.
- Test 5 sends `first_name=6&last_name=7.1`. Query parameters are text, so this checks numeric-looking values rather than JSON number types.
- Test 8 keeps the supplied title mentioning 20 letters and the expected error specifying a 50-character maximum. Its exact Unicode input exceeds both limits.
- Test 10 keeps the literal double quote after `test` and expects the entire 76-character first name to be returned with HTTP 200. This conflicts with Test 8's stated 50-character maximum. Both assertions are retained for review.
- Test 10's response assertion checks literal input handling; it cannot establish that other database rows were unchanged. That requires a separate database check.

Live execution could not be completed from the authoring session: the endpoint connection failed, and the Postman native connection was unavailable. Local validation checks collection structure and assertion behavior, not deployed API results.

## Modify Email (10 tests)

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
