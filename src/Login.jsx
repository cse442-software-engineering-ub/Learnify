import './Login.css'

function Login() {
  return (
    <div className="login-page">
      <header className="login-header">
        <div className="logo">LEARNIFY</div>

        <nav className="login-nav">
          <a href="#">About</a>
          <a href="#">Contact</a>
          <a href="#">Create Account</a>
        </nav>
      </header>

      <main className="login-content">
        <h1>Login</h1>

        <form className="login-form">
          <div className="form-group">
            <label htmlFor="username">Username:</label>
            <input
              id="username"
              type="text"
              placeholder="Enter username"
            />
          </div>

          <div className="form-group">
            <div className="password-row">
              <label htmlFor="password">Password:</label>
              <a href="#" className="forgot-password">
                Forgot password?
              </a>
            </div>

            <input
              id="password"
              type="password"
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="login-button">
            Log In
          </button>

          <p className="signup-text">
            New to Learnify? <a href="#">Create Account</a>
          </p>
        </form>
      </main>
    </div>
  )
}

export default Login
