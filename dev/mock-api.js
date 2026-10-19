// Dev-only stand-in for the PHP API, enabled by `npm run dev:mock` (vite --mode mock).
// Visitors start logged in as a confirmed student; after Logout, any email and
// password log back in. Nothing is persisted.
const LOGGED_OUT_COOKIE = 'learnify_mock_logged_out'
const mockStudent = {
  user_id: 1,
  first_name: 'Demo',
  last_name: 'Student',
  email: 'student@example.test',
  role: 'Student',
  confirmed: true,
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers })
  res.end(JSON.stringify(body))
}

export default function mockApi() {
  return {
    name: 'learnify-mock-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { pathname } = new URL(req.url, 'http://localhost')
        if (!/\/api\/[^/]+\.php$/.test(pathname)) return next()

        const endpoint = pathname.split('/').pop()
        const loggedIn = !(req.headers.cookie ?? '').split(/;\s*/).includes(`${LOGGED_OUT_COOKIE}=1`)

        if (endpoint === 'login.php' && req.method === 'POST') {
          return sendJson(res, 200, { message: 'Login successful' }, { 'Set-Cookie': `${LOGGED_OUT_COOKIE}=; Path=/; Max-Age=0` })
        }
        if (endpoint === 'logout.php') {
          return sendJson(res, 200, { message: 'Logged out' }, { 'Set-Cookie': `${LOGGED_OUT_COOKIE}=1; Path=/; HttpOnly; SameSite=Lax` })
        }
        if (!loggedIn) return sendJson(res, 401, { error: 'Not authenticated' })
        if (endpoint === 'get_user_info.php') return sendJson(res, 200, { user_info: mockStudent })
        // Other pages receive empty data so they render without a database.
        return sendJson(res, 200, { notes: [], course_enrollment: [], events: [] })
      })
    },
  }
}
