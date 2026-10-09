import { Link } from 'react-router-dom'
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
  function handleSubmit(event) {
    event.preventDefault()
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <Link to="/" className="login-logo">
          LEARNIFY
        </Link>

        <nav className="login-nav">
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
          <Link to="/register">Create Account</Link>
        </nav>
      </header>

      <main className="login-main">
        <h1>Login</h1>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-row">
            <label htmlFor="username">Username:</label>

            <div className="input-wrapper">
              <UserIcon />

              <input
                id="username"
                name="username"
                type="text"
                placeholder="Enter username"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="login-row password-login-row">
            <label htmlFor="password">Password:</label>

            <div className="password-column">
              <a href="#forgot-password" className="forgot-password">
                Forgot password?
              </a>

              <div className="input-wrapper">
                <LockIcon />

                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter password"
                  autoComplete="current-password"
                />
              </div>
            </div>
          </div>

          <div className="login-action-area">
            <button type="submit" className="login-button">
              Log In
            </button>

            <p className="signup-text">
              New to Learnify? <Link to="/register">Create Account</Link>
            </p>
          </div>
        </form>
      </main>
    </div>
  )
}

export default Login
