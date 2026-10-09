import { Link } from 'react-router-dom'
import './Signup.css'

function Signup() {
  function handleSubmit(event) {
    event.preventDefault()
  }

  return (
    <div className="signup-page">
      <header className="signup-header">
        <Link to="/" className="signup-logo">
          LEARNIFY
        </Link>

        <nav className="signup-nav">
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
          <Link to="/login">Login</Link>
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

          <form className="signup-form" onSubmit={handleSubmit}>
            <label htmlFor="signup-username">Username:</label>
            <input
              id="signup-username"
              name="username"
              type="text"
              placeholder="Choose a username"
              autoComplete="username"
            />

            <label htmlFor="signup-email">Email:</label>
            <input
              id="signup-email"
              name="email"
              type="email"
              placeholder="you@example.edu"
              autoComplete="email"
            />

            <label htmlFor="signup-password">Password:</label>
            <input
              id="signup-password"
              name="password"
              type="password"
              placeholder="Create a password"
              autoComplete="new-password"
            />

            <label htmlFor="signup-confirm-password">Confirm password:</label>
            <input
              id="signup-confirm-password"
              name="confirmPassword"
              type="password"
              placeholder="Confirm your password"
              autoComplete="new-password"
            />

            <button type="submit">Sign Up</button>

            <p className="login-link">
              Already have an account? <Link to="/login">Log in</Link>
            </p>
          </form>
        </section>
      </main>
    </div>
  )
}

export default Signup
