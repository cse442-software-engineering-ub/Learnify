import './Signup.css'

function Signup() {
  return (
    <div className="signup-page">
      <header className="signup-header">
        <div className="signup-logo">LEARNIFY</div>

        <nav className="signup-nav">
          <a href="#">About</a>
          <a href="#">Contact</a>
          <a href="#">Login</a>
        </nav>
      </header>

      <main className="signup-main">
        <section className="signup-left">
          <p className="eyebrow">JOIN LEARNIFY</p>

          <h1>
            Start learning
            <br />
            smarter today
          </h1>

          <p className="intro">
            Create an account to save your notes,
            <br />
            create quizzes and stay organized.
          </p>

          <div className="feature-list">
            <div className="feature-row">
              <div className="feature-icon">📝</div>
              <div>
                <h3>Take notes</h3>
                <p>Keep all your notes in one place.</p>
              </div>
            </div>

            <div className="feature-row">
              <div className="feature-icon">📊</div>
              <div>
                <h3>Create quizzes</h3>
                <p>Turn your notes into practice questions.</p>
              </div>
            </div>

            <div className="feature-row">
              <div className="feature-icon">🗓️</div>
              <div>
                <h3>Stay organized</h3>
                <p>Manage your classes and schedule.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="signup-card">
          <h2>Create Account</h2>
          <p className="card-subtitle">Fill in your details to get started.</p>

          <form className="signup-form">
            <label htmlFor="username">Username:</label>
            <input
              id="username"
              type="text"
              placeholder="Choose a username"
            />

            <label htmlFor="email">Email:</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.edu"
            />

            <label htmlFor="password">Password:</label>
            <input
              id="password"
              type="password"
              placeholder="Create a password"
            />

            <label htmlFor="confirm-password">Confirm password:</label>
            <input
              id="confirm-password"
              type="password"
              placeholder="Confirm your password"
            />

            <button type="submit">Sign Up</button>

            <p className="login-link">
              Already have an account? <a href="#">Log in</a>
            </p>
          </form>
        </section>
      </main>
    </div>
  )
}

export default Signup
