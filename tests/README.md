# Quiz frontend tests

Install dependencies with `npm install`, then install a test browser with
`npx playwright install chromium` and run `npm run test:quiz`.
The suite starts and stops its own Vite server on an available local port.

To use an existing Microsoft Edge installation in PowerShell instead:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:quiz
```

The nine browser tests cover the six supplied acceptance scenarios, complete
submission data, invalid submissions (including removal of the correct answer),
and a 390px mobile viewport. Each test also checks for browser runtime errors.

Login and session requests use a mocked confirmed student. These tests exercise
the frontend login flow and protected quiz route, but do not verify real account
confirmation, PHP authentication, or database persistence. Other Home API requests
receive empty fixtures. Submission is frontend only: it retains a payload in React
state and passes it to the optional `onCreate(payload)` callback. No quiz API exists
yet. A test-only HTML entry exercises that callback without adding an app route.
