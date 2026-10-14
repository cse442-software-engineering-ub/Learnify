import { Link } from 'react-router-dom'
import Navbar from '../../components/layout/navbar/Navbar'
import './LandingPage.css'

const features = [
  {
    id: 'schedule',
    title: 'Start The Semester Off Strong',
    subtitle: 'Upload tests, classes, assignments, and everyday tasks to stay organized',
    description: 'Easy schedule and task upload to keep track of all your work, tests, and chores throughout the semester.',
    image: `${import.meta.env.BASE_URL}images/feature_sample.png`,
    imageAlt: 'Learnify weekly schedule with classes, assignments, and study time',
    imageWidth: 985,
    imageHeight: 750,
  },
  {
    id: 'notes',
    title: 'Stay On Track',
    subtitle: 'Upload Your Notes In One Place And Stay On Top Of Your Classes',
    description: 'Scan and upload your notes to stay organized and have all of them in one place. You can also share notes with peers to help each other out and study together.',
    image: `${import.meta.env.BASE_URL}images/notes-overview.png`,
    imageAlt: 'Learnify notes overview with saved notes and note management controls',
    imageWidth: 772,
    imageHeight: 666,
  },
  {
    id: 'quizzes',
    title: 'Small Habits. Big Results',
    subtitle: 'Quiz yourself using your own material to study and practice for exams.',
    description: 'Create quizzes to test yourself using your own material, along with the ability to edit them to your own liking.',
    image: `${import.meta.env.BASE_URL}images/quiz-overview.png`,
    imageAlt: 'Learnify quiz with answer choices and progress tracking',
    imageWidth: 980,
    imageHeight: 656,
    showSignup: true,
  },
]

function LandingPage({ signupHref = '/signup' }) {
  return (
    <div className="landing-page">
      <Navbar />

      <main className="landing-main">
        <section className="landing-hero" aria-labelledby="landing-heading">
          <h1 id="landing-heading">Form Better Study Habits And Stay Organized</h1>
          <p>
            Keep your classes, notes, and study goals in one place. Build a schedule
            that works for you, stay on top of everyday tasks, and turn your own
            notes into practice for your next exam.
          </p>
          <Link className="landing-signup" to={signupHref}>Sign Up</Link>
        </section>

        <section id="about" className="landing-features" aria-label="What you can do with Learnify">
          {features.map((feature) => (
            <article className="landing-feature" key={feature.id} aria-labelledby={`${feature.id}-heading`}>
              <div className="landing-feature-copy">
                <h2 id={`${feature.id}-heading`}>{feature.title}</h2>
                <h3>{feature.subtitle}</h3>
                <p>{feature.description}</p>
                {feature.showSignup && (
                  <Link className="landing-signup" to={signupHref}>Sign Up</Link>
                )}
              </div>
              <img
                className={`landing-feature-image landing-feature-image--${feature.id}`}
                src={feature.image}
                alt={feature.imageAlt}
                width={feature.imageWidth}
                height={feature.imageHeight}
                loading="lazy"
                decoding="async"
              />
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}

export default LandingPage
