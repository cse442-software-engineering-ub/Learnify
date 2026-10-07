import './Home.css'

function Home() {
  return (
    <div className="home-page">
      <header className="home-header">
        <div className="home-logo">LEARNIFY</div>

        <nav className="home-top-nav">
          <a href="#">About</a>
          <a href="#">Contact</a>
          <a href="#">Login</a>
          <span>/</span>
          <a href="#">Create Account</a>
        </nav>
      </header>

      <div className="home-layout">
        <aside className="home-sidebar">
          <button className="sidebar-item active">
            <span>⌂</span>
            <small>Home</small>
          </button>

          <button className="sidebar-item">
            <span>▣</span>
            <small>Notes</small>
          </button>

          <button className="sidebar-item">
            <span>▤</span>
            <small>Discussion</small>
          </button>

          <button className="sidebar-item">
            <span>▢</span>
            <small>Schedule</small>
          </button>

          <button className="sidebar-item">
            <span>▱</span>
            <small>Flashcards</small>
          </button>

          <button className="sidebar-item">
            <span>♙</span>
            <small>Study Group</small>
          </button>
        </aside>

        <main className="home-main">
          <section className="home-welcome">
            <p className="study-space">YOUR STUDY SPACE</p>

            <h1>Welcome back, User1202</h1>

            <p className="welcome-subtitle">
              Pick up where you left off and make room for what's next.
            </p>
          </section>

          <section className="quick-actions">
            <div>
              <h2>Ready to learn something new?</h2>
              <p>Capture an idea or plan your next session.</p>
            </div>

            <div className="quick-buttons">
              <button className="primary-action">+ New note</button>
              <button>Create quiz</button>
              <button>Add event / task</button>
            </div>
          </section>

          <div className="home-content-grid">
            <section className="recent-section">
              <div className="section-heading-row">
                <h2>Recent Notes</h2>
                <a href="#">View all notes →</a>
              </div>

              <div className="notes-grid">
                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>CSE-312 Notes</h3>
                      <span>CSE 312</span>
                    </div>
                  </div>

                  <p>Web development concepts and lecture notes.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>

                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>442 — How to Write</h3>
                      <span>CSE 442</span>
                    </div>
                  </div>

                  <p>A guide to clear project documentation.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>

                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>Writing a White Paper</h3>
                      <span>EAS 360</span>
                    </div>
                  </div>

                  <p>Structure, research, and persuasive writing.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>

                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>STA-301 Practice</h3>
                      <span>STA 301</span>
                    </div>
                  </div>

                  <p>Practice problems and statistics review.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>

                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>442 — Meeting Notes</h3>
                      <span>CSE 442</span>
                    </div>
                  </div>

                  <p>Team decisions and next steps.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>

                <article className="note-card">
                  <div className="note-title-row">
                    <div className="note-icon">▧</div>
                    <div>
                      <h3>EAS-360 Cover Letter</h3>
                      <span>EAS 360</span>
                    </div>
                  </div>

                  <p>Drafts and notes for your cover letter.</p>

                  <div className="note-actions">
                    <button>View note</button>
                    <button>Edit</button>
                    <button className="more-button">•••</button>
                  </div>
                </article>
              </div>
            </section>

            <aside className="home-right-column">
              <section className="upcoming-section">
                <h2>Upcoming</h2>

                <div className="event-card">
                  <div className="date-box">
                    <span>SEP</span>
                    <strong>21</strong>
                  </div>

                  <div>
                    <h3>442 Sprint 1 End</h3>
                    <p>CSE 442 · All day</p>
                  </div>
                </div>

                <div className="event-card">
                  <div className="date-box">
                    <span>SEP</span>
                    <strong>28</strong>
                  </div>

                  <div>
                    <h3>CSE-312 A01</h3>
                    <p>CSE 312 · All day</p>
                  </div>
                </div>

                <div className="event-card">
                  <div className="date-box">
                    <span>NOV</span>
                    <strong>10</strong>
                  </div>

                  <div>
                    <h3>STA-301 Exam</h3>
                    <p>STA 301 · 2pm–4pm</p>
                  </div>
                </div>

                <button className="schedule-button">
                  View schedule →
                </button>
              </section>

              <section className="folders-section">
                <h2>Pinned Folders</h2>

                <p>Your courses, close at hand.</p>

                <div className="folder-grid">
                  <button>/ CSE-312</button>
                  <button>/ CSE-442</button>
                  <button>/ EAS-360</button>
                  <button>/ STA-301</button>
                </div>
              </section>
            </aside>
          </div>
        </main>
      </div>

      <nav className="mobile-bottom-nav">
        <button className="mobile-active">
          ⌂
          <span>Home</span>
        </button>

        <button>
          ▣
          <span>Notes</span>
        </button>

        <button>
          ▤
          <span>Discussion</span>
        </button>

        <button>
          ▢
          <span>Schedule</span>
        </button>

        <button>
          ▱
          <span>Flashcards</span>
        </button>

        <button>
          ♙
          <span>Study Group</span>
        </button>
      </nav>
    </div>
  )
}

export default Home
