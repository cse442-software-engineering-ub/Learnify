import './JoinCourse.css'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { registerCourse } from './registerCourse'

function JoinCourse() {
  const navigate = useNavigate()
  const [registrationCode, setRegistrationCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registeredCourseId, setRegisteredCourseId] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || registeredCourseId !== null) return

    const code = registrationCode.trim()

    if (!/^\d{1,10}$/.test(code) || Number(code) > 2147483647) {
      setError('Please enter a valid numeric registration code.')
      return
    }

    setError('')
    setSubmitting(true)

    try {
      const data = await registerCourse(code)
      setRegisteredCourseId(data.course_id)
    } catch (err) {
      setError(err.message || 'Unable to register for this course.')
    } finally {
      setSubmitting(false)
    }
  }

  function finishRegistration() {
    if (registeredCourseId !== null) {
      navigate(`/discussion_pages/${registeredCourseId}`)
    }
  }

  return (
    <div className="join-course-page">
      <h1>Join a Course</h1>
      <p>Enter the numeric registration code from your course invitation email.</p>

      <form className="join-course-form" onSubmit={handleSubmit}>
        <label htmlFor="registration-code">Registration Code</label>

        <input
          id="registration-code"
          type="text"
          inputMode="numeric"
          placeholder="e.g. 123456789"
          value={registrationCode}
          onChange={(event) => {
            setRegistrationCode(event.target.value)
            setError('')
          }}
          maxLength={10}
          required
          disabled={submitting || registeredCourseId !== null}
        />

        {error && (
          <p role="alert" className="join-course-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || registeredCourseId !== null}
        >
          {submitting ? 'Registering...' : 'Register for Course'}
        </button>
      </form>

      {registeredCourseId !== null && (
        <div
          className="join-course-success-backdrop"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-success-title"
            className="join-course-success-dialog"
          >
            <h2 id="join-success-title">Registration Successful</h2>
            <p>You have successfully joined the course.</p>
            <button type="button" onClick={finishRegistration} autoFocus>
              OK — Open Discussion Page
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default JoinCourse
