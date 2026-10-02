import './Login.css'

function UserIcon() {
  return (
    <svg
      className="input-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg
      className="input-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function Login() {
  return (
    <div className="login-page">
      <header className="login-header">
        <div className="login-logo">LEARNIFY</div>

        <nav className="login-nav">
          <a href="#">About</a>
          <a href="#">Contact</a>
          <a href="#">Create Account</a>
        </nav>
      </header>

      <main className="login-main">
        <h1>Login</h1>

        <form className="login-form">
          <div className="login-row">
            <label htmlFor="username">Username:</label>

            <div className="input-wrapper">
              <UserIcon />

              <input
                id="username"
                type="text"
                placeholder="Enter username"
              />
            </div>
          </div>

          <div className="login-row password-login-row">
            <label htmlFor="password">Password:</label>

            <div className="password-column">
              <a href="#" className="forgot-password">
                Forgot password?
              </a>

              <div className="input-wrapper">
                <LockIcon />

                <input
                  id="password"
                  type="password"
                  placeholder="Enter password"
                />
              </div>
            </div>
          </div>

          <div className="login-action-area">
            <button type="submit" className="login-button">
              Log In
            </button>

            <p className="signup-text">
              New to Learnify? <a href="#">Create Account</a>
            </p>
          </div>
        </form>
      </main>
    </div>
  )
}

export default Login
