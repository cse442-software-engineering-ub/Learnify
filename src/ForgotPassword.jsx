import { useEffect, useRef, useState } from 'react'
import './ForgotPassword.css'
import { requestPasswordReset, resetPassword } from './password-reset.js'

const appPath = (path) => `${import.meta.env.BASE_URL}${path}`

function FeatureIcon({ type }) {
  return (
    <svg className="learning-icon" viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`tile-${type}`} x1="8" y1="1" x2="47" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor={type === 'notes' ? '#C7B8FF' : '#F2EDFF'} />
          <stop offset="1" stopColor={type === 'notes' ? '#7655FF' : '#BCA7FF'} />
        </linearGradient>
        <linearGradient id={`ink-${type}`} x1="16" y1="17" x2="39" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A68BFF" /><stop offset="1" stopColor="#6441F5" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="52" height="52" rx="13" fill={`url(#tile-${type})`} />
      {type === 'notes' && <>
        <path d="M18 12h17l8 8v24H18a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z" fill="#A18AFF" />
        <path d="M18 11h15l8 8v21a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Z" fill="white" />
        <path d="M33 11v8h8" fill="#DAD0FF" />
        <path d="M21 24h13M21 29h13M21 34h8" stroke="#A78AFF" strokeWidth="2.5" strokeLinecap="round" />
      </>}
      {type === 'quizzes' && <g fill="url(#ink-quizzes)">
        <rect x="13" y="30" width="9" height="14" rx="2.5" />
        <rect x="24" y="22" width="9" height="22" rx="2.5" />
        <rect x="35" y="15" width="9" height="29" rx="2.5" />
        <path d="M39 17h2v25h-2Z" fill="#5F3AEA" />
      </g>}
      {type === 'calendar' && <>
        <rect x="11" y="12" width="35" height="33" rx="5" fill="url(#ink-calendar)" />
        <path d="M11 23h35v17a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V23Z" fill="white" />
        <path d="M20 10v8M37 10v8" stroke="#7651EF" strokeWidth="4" strokeLinecap="round" />
        <g fill="#9069FA"><rect x="17" y="28" width="5" height="5" rx="1" /><rect x="26" y="28" width="5" height="5" rx="1" /><rect x="35" y="28" width="5" height="5" rx="1" /><rect x="17" y="36" width="5" height="5" rx="1" /><rect x="26" y="36" width="5" height="5" rx="1" /><rect x="35" y="36" width="5" height="5" rx="1" /></g>
      </>}
    </svg>
  )
}

const features = [
  { type: 'notes', title: 'Take notes', description: 'Keep all your notes in one place.' },
  { type: 'quizzes', title: 'Create quizzes', description: 'Turn your notes into practice questions.' },
  { type: 'calendar', title: 'Stay organized', description: 'Manage your classes and schedule.' },
]

export default function ForgotPassword({ reset = false }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const emailInput = useRef(null)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [token] = useState(() => new URLSearchParams(window.location.search).get('reset_token') || '')
  const [pending, setPending] = useState(false)
  const [completed, setCompleted] = useState(false)
  useEffect(() => {
    if (reset && token) window.history.replaceState({}, '', window.location.pathname)
  }, [reset, token])

  async function submit(event) {
    event.preventDefault()
    if (pending || completed) return
    setStatus('')
    if (reset) {
      if (token.length !== 64 || !/^[a-f0-9]{64}$/.test(token)) {
        setError('This reset link is invalid. Please request a new link.')
        return
      }
      if ([...password].length < 12) {
        setError('Please use at least 12 characters for your password.')
        return
      }
      if (password !== confirmation) {
        setError('Your passwords must match.')
        return
      }
    } else {
      if (!email.trim()) {
        setError('Please enter your email address.')
        emailInput.current?.focus()
        return
      }
      if (emailInput.current.validity.typeMismatch) {
        setError('Please enter a valid email address.')
        emailInput.current?.focus()
        return
      }
    }
    setError('')
    setPending(true)
    try {
      const options = { baseUrl: import.meta.env.BASE_URL }
      const message = reset
        ? await resetPassword(token, password, options)
        : await requestPasswordReset(email, options)
      setStatus(message)
      if (reset) {
        setCompleted(true)
        setPassword('')
        setConfirmation('')
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="forgot-page">
      <a className="skip-link" href="#forgot-content">Skip to content</a>
      <header className="forgot-header">
        <div className="forgot-header-inner">
          <a className="forgot-brand" href={appPath('')} aria-label="Learnify home">
            <img src={appPath('learnify-logo.svg')} alt="Learnify" width="136" height="38" />
          </a>
          <nav className="forgot-nav" aria-label="Main navigation">
            <a href={appPath('about')}>About</a>
            <a href={appPath('contact')}>Contact</a>
          </nav>
        </div>
      </header>
      <main className="forgot-main" id="forgot-content">
        <div className="forgot-layout">
          <section className="learning-intro" aria-labelledby="learning-title">
            <p className="learning-eyebrow">JOIN LEARNIFY</p>
            <h1 id="learning-title">Start learning<br />smarter today</h1>
            <p className="learning-description">Create an account to save your notes, create<br className="intro-break" /> quizzes and stay organized.</p>
            <ul className="learning-features">
              {features.map((feature) => (
                <li key={feature.type}>
                  <FeatureIcon type={feature.type} />
                  <div><h2>{feature.title}</h2><p>{feature.description}</p></div>
                </li>
              ))}
            </ul>
          </section>
          <section className="forgot-card" aria-labelledby="forgot-title">
            <h2 id="forgot-title">{reset ? 'Reset Password' : 'Forgot Password'}</h2>
            <p className="forgot-description">{reset ? 'Choose a new password for your account.' : "Enter your account email and we'll send you a reset link."}</p>
            <form className="forgot-form" onSubmit={submit} noValidate>
              {reset ? <>
                <label htmlFor="new-password">New password:</label>
                <div className="forgot-email-field">
                  <input id="new-password" type="password" autoComplete="new-password" required disabled={pending || completed} value={password} aria-invalid={Boolean(error)} aria-describedby={error ? 'password-guidance reset-error' : 'password-guidance'} onChange={(event) => { setPassword(event.target.value); setError('') }} />
                </div>
                <p id="password-guidance">Use at least 12 characters.</p>
                <label htmlFor="confirm-password">Confirm password:</label>
                <div className="forgot-email-field">
                  <input id="confirm-password" type="password" aria-invalid={Boolean(error)} aria-describedby={error ? 'reset-error' : undefined} autoComplete="new-password" required disabled={pending || completed} value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError('') }} />
                </div>
              </> : <>
              <label htmlFor="reset-email">Email:</label>
              <div className={`forgot-email-field${error ? ' has-error' : ''}`}>
                <span className="forgot-envelope" aria-hidden="true">✉</span>
                <input ref={emailInput} id="reset-email" name="email" type="email" disabled={pending} autoComplete="email" inputMode="email" placeholder="you@example.edu" required value={email} aria-invalid={Boolean(error)} aria-describedby={error ? 'reset-error' : undefined} onChange={(event) => { setEmail(event.target.value); setError(''); setStatus('') }} />
              </div>
              </>}
              {error && <p className="forgot-error" id="reset-error" role="alert">{error}</p>}
              <button className="forgot-submit" type="submit" disabled={pending || completed}>{pending ? 'Sending…' : completed ? 'Password Changed' : reset ? 'Change Password' : 'Send Reset Link'}</button>
              {status && <p className="forgot-status" role="status">{status}</p>}
            </form>
            {reset && <p className="forgot-login"><a href={appPath('forgot-password')}>Request a new reset link</a></p>}
            <p className="forgot-login">Remember your password?<a href={appPath('login')}>Log in</a></p>
          </section>
        </div>
      </main>
    </div>
  )
}
