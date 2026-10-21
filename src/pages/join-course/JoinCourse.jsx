import './JoinCourse.css'
import { useState } from 'react'

function JoinCourse() {
  const [registrationCode, setRegistrationCode] = useState('')
  const [error, setError] = useState('')
  function handleSubmit(event) {
  event.preventDefault()

  const code = registrationCode.trim()

  if (!code) {
  setError('Please enter a registration code.')
  return
}

if (!/^\d+$/.test(code)) {
  setError('Invalid registration code.')
  return
}

if (Number(code) > 2147483647) {
  setError('Invalid registration code.')
  return
}

setError('')
}
  return (
    <div className="join-course-page">
      <h1>Join a Course</h1>
      <p>Enter the registration code from your course invitation email.</p>

      <form className="join-course-form" onSubmit={handleSubmit}>
        <label htmlFor="registration-code">Registration Code</label>

        <input
          id="registration-code"
          type="text"
          placeholder="e.g. JOINCS191"
          value={registrationCode}
          onChange={(event) => setRegistrationCode(event.target.value)}
          maxLength={10}
        />
        {error && (
  <p role="alert" className="join-course-error">
    {error}
  </p>
)}
        <button type="submit">Register for Course</button>
      </form>
    </div>
  )
}

export default JoinCourse
