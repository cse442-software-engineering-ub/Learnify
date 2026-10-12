
import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthError, createApiAuthService, createDemoAuthService, INVALID_TOKEN_MESSAGE, validatePassword } from './authService'
import './App.css'

const apiUrl = import.meta.env.VITE_AUTH_API_URL
const auth = apiUrl
  ? createApiAuthService(apiUrl)
  : createDemoAuthService({ storage: window.localStorage, sessionStorage: window.sessionStorage })

const ROUTES = ['login', 'forgot-password', 'verify-code', 'reset-password', 'dashboard', 'about', 'contact']
function readLocation() {
  const segments = window.location.pathname.split('/').filter(Boolean)
  const last = segments.at(-1)
  return { page: ROUTES.includes(last) ? last : (!last || last === 'index.html' ? 'forgot-password' : 'login'), search: window.location.search }
}
function basePath() {
  const current = window.location.pathname.replace(/\/$/, '')
  const last = current.split('/').at(-1)
  if (ROUTES.includes(last) || last === 'index.html') return current.slice(0, current.lastIndexOf('/') + 1)
  return current ? current + '/' : '/'
}
const appBase = basePath()
const hrefFor = route => appBase + route

function useNavigation() {
  const [location, setLocation] = useState(readLocation)
  useEffect(() => {
    const onPop = () => setLocation(readLocation())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const navigate = useCallback((route, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState']({}, '', hrefFor(route))
    setLocation(readLocation())
  }, [])
  return { location, navigate }
}

function RouteLink({ to, navigate, children, ...props }) {
  return <a href={hrefFor(to)} onClick={event => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      navigate(to)
    }
  }} {...props}>{children}</a>
}

function BrandLogo() {
  return <img className="brand-logo" src={hrefFor('design-assets/learnify-logo.png')} alt="Learnify" />
}

function Header({ navigate, reference = false }) {
  if (reference) return <header className="site-header reference-header">
    <div className="header-inner">
      <RouteLink to="login" navigate={navigate} className="logo reference-logo" aria-label="Learnify home">
        <BrandLogo />
      </RouteLink>
      <nav aria-label="Main navigation" className="reference-nav">
        <RouteLink to="about" navigate={navigate} className="nav-about">About</RouteLink>
        <RouteLink to="contact" navigate={navigate} className="nav-contact">Contact</RouteLink>
        <span className="account-navigation">
          <RouteLink to="login" navigate={navigate}>Login</RouteLink>
          <span aria-hidden="true">/</span>
          <a href={hrefFor('create-account')}>Create Account</a>
        </span>
      </nav>
    </div>
  </header>
  return <header className="site-header">
    <div className="header-inner">
      <RouteLink to="login" navigate={navigate} className="logo" aria-label="Learnify home">
        <BrandLogo />
      </RouteLink>
      <nav aria-label="Main navigation">
        <RouteLink to="about" navigate={navigate}>About</RouteLink>
        <RouteLink to="contact" navigate={navigate}>Contact</RouteLink>
      </nav>
    </div>
  </header>
}

function Benefits({ reference = false }) {
  return <aside className="benefits" aria-label="About Learnify">
    <p className="eyebrow">JOIN LEARNIFY</p>
    <h2>Start learning<br />smarter today</h2>
    <p className="intro">Create an account to save your notes, create<br className="desktop-break" /> quizzes and stay organized.</p>
    <ul className="benefit-list">
      {[
        ['▤', 'Take notes', 'Keep all your notes in one place.'],
        ['▥', 'Create quizzes', 'Turn your notes into practice questions.'],
        ['▦', 'Stay organized', 'Manage your classes and schedule.'],
      ].map(([icon, title, text]) => <li key={title}>
        <span className="benefit-icon" aria-hidden="true">{reference ? <img src={hrefFor('design-assets/' + ({ 'Take notes': 'notes.svg', 'Create quizzes': 'quizzes.svg', 'Stay organized': 'calendar.svg' }[title]))} alt="" /> : icon}</span>
        <div><h3>{title}</h3><p>{text}</p></div>
      </li>)}
    </ul>
  </aside>
}

function Card({ title, children, className = '', titleContent, description }) {
  const titleRef = useRef(null)
  useEffect(() => {
    document.title = title + ' | Learnify'
    titleRef.current?.focus({ preventScroll: true })
  }, [title])
  return <section className={'auth-card ' + className} aria-labelledby="card-title">
    {description ? <div className="forgot-heading">
      <h1 id="card-title" ref={titleRef} tabIndex={-1} aria-label={title}>{titleContent || title}</h1>
      <p className="card-description">{description}</p>
    </div> : <h1 id="card-title" ref={titleRef} tabIndex={-1}>{title}</h1>}
    {children}
  </section>
}

function Field({ label, name, error, leadingIcon, ...props }) {
  return <div className={'field' + (error ? ' field-error' : '')}>
    <label htmlFor={name}>{label}</label>
    <div className={leadingIcon ? 'input-wrap with-icon' : 'input-wrap'}>
      {leadingIcon && <span className="input-icon" aria-hidden="true">{leadingIcon}</span>}
      <input id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? name + '-error' : undefined} {...props} />
    </div>
    {error && <p id={name + '-error'} className="field-message" role="alert">{error}</p>}
  </div>
}

function Alert({ children, success = false }) {
  return <p className={'alert' + (success ? ' alert-success' : '')} role={success ? 'status' : 'alert'}>{children}</p>
}
function LoginHint({ navigate }) {
  return <p className="login-hint">Remember your password? <RouteLink to="login" navigate={navigate}>Log in</RouteLink></p>
}
function Action({ busy, children, ...props }) {
  return <button className="primary-button" disabled={busy} aria-busy={busy || undefined} {...props}>{busy ? 'Please wait…' : children}</button>
}

function Login({ navigate, success }) {
  const [values, setValues] = useState({ email: auth.isDemo ? 'darrenhui05@gmail.com' : '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const next = {}
    if (!values.email.trim()) next.email = 'Please enter your email or username.'
    if (!values.password) next.password = 'Please enter your password.'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) return
    setBusy(true)
    try { await auth.login(values.email, values.password); navigate('dashboard') }
    catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <Card title="Log In">
    <p className="card-description">Welcome back! Log in to continue learning.</p>
    {success && <Alert success>Your password has been reset successfully. Log in with your new password.</Alert>}
    {error && <Alert>{error}</Alert>}
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="Email or Username" name="email" type="text" autoComplete="username" placeholder="Enter your email or username" value={values.email} error={errors.email} onChange={e => setValues({ ...values, email: e.target.value })} disabled={busy} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" value={values.password} error={errors.password} onChange={e => setValues({ ...values, password: e.target.value })} disabled={busy} />
      <RouteLink to="forgot-password" navigate={navigate} className="forgot-link">Forgot Password?</RouteLink>
      <Action busy={busy} type="submit">Log In</Action>
    </form>
  </Card>
}

function ForgotPassword({ navigate }) {
  const [email, setEmail] = useState(auth.isDemo ? 'darrenhui05@gmail.com' : '')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError('Please enter a valid email address.')
      return
    }
    setFieldError('')
    setBusy(true)
    try {
      const result = await auth.requestReset(email.trim())
      if (!result.requestId) throw new AuthError('The server did not return a reset request. Please try again.')
      window.sessionStorage.setItem('learnify.resetRequest', JSON.stringify({ ...result, email: email.trim() }))
      navigate('verify-code')
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <Card title="Forgot Password" className="forgot-card"
    description={<ResponsiveCopy desktop="Enter your account email and we'll send you a reset link." mobile={<>Enter your account email and we'll send<br />you a reset link.</>} />}>

    {error && <Alert>{error}</Alert>}
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="Email:" name="reset-email" type="email" autoComplete="email" placeholder="you@example.edu" leadingIcon="✉" value={email} error={fieldError} onChange={e => { setEmail(e.target.value); setFieldError('') }} disabled={busy} />
      <Action busy={busy} type="submit">Send Reset Link</Action>
    </form>
    <LoginHint navigate={navigate} />
  </Card>
}

function getResetRequest() {
  try { return JSON.parse(window.sessionStorage.getItem('learnify.resetRequest') || 'null') } catch { return null }
}
function VerifyCode({ navigate }) {
  const [request, setRequest] = useState(getResetRequest)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  if (!request) return <InvalidLink navigate={navigate} />
  async function submit(event) {
    event.preventDefault()
    if (!code.trim()) { setError('Please enter the verification code.'); return }
    setBusy(true)
    setError('')
    try {
      const result = await auth.verifyCode(request.requestId, code)
      if (!result.token) throw new AuthError(INVALID_TOKEN_MESSAGE, 'INVALID_TOKEN')
      navigate('reset-password?reset-token=' + encodeURIComponent(result.token) + '&flow=code')
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  async function resend() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await auth.requestReset(request.email)
      if (!result.requestId) throw new AuthError('Could not resend the code. Please try again.')
      const next = { ...result, email: request.email }
      window.sessionStorage.setItem('learnify.resetRequest', JSON.stringify(next))
      setRequest(next)
      setCode('')
      setNotice('A new verification code has been sent.')
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <Card title="Check Your Email">
    <p className="card-description" role="status">{auth.isDemo ? 'Your demo verification code for ' : 'A verification code was sent to '}<strong>{request.email}</strong>. Enter it below to reset your password.</p>
    {notice && <Alert success>{notice}</Alert>}
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="Verification Code" name="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter your verification code" value={code} error={error} onChange={e => { setCode(e.target.value); setError('') }} disabled={busy} />
      <Action busy={busy} type="submit">Verify Code</Action>
    </form>
    <p className="resend-hint">Didn’t receive a code? <button className="text-button" type="button" disabled={busy} onClick={resend}>Resend code</button></p>
    {auth.isDemo && request.demoEmail && <details className="demo-email">
      <summary>View local demo email</summary>
      <p>This demo does not send an actual email.</p>
      <p>Verification code: <strong>{request.demoEmail.code}</strong></p>
      <RouteLink navigate={navigate} to={'reset-password?reset-token=' + encodeURIComponent(request.demoEmail.token)}>Open password reset link</RouteLink>
    </details>}
    <LoginHint navigate={navigate} />
  </Card>
}

function ResponsiveCopy({ desktop, mobile }) {
  return <><span className="desktop-copy">{desktop}</span><span className="mobile-copy">{mobile}</span></>
}

function InvalidLink({ navigate }) {
  return <Card title="Reset Link Invalid">
    <Alert>{INVALID_TOKEN_MESSAGE}</Alert>
    <p className="card-description"><ResponsiveCopy
      desktop="The link may have expired, been modified, or already used. Request another link to try again."
      mobile="Your reset link may be expired or already used. Request another link to continue."
    /></p>
    <Action type="button" onClick={() => navigate('forgot-password')}>Request New Link</Action>
    <LoginHint navigate={navigate} />
  </Card>
}

function ResetPassword({ navigate, search }) {
  const params = new URLSearchParams(search)
  const token = params.get('reset-token')
  const needsConfirmation = params.get('flow') === 'code'
  const [status, setStatus] = useState(token ? 'checking' : 'invalid')
  const [connectionError, setConnectionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!token) return
    let active = true
    setStatus('checking')
    auth.validateToken(token).then(result => {
      if (active) setStatus(result.valid === true ? 'valid' : 'invalid')
    }).catch(failure => {
      if (!active) return
      if (failure.code === 'INVALID_TOKEN') setStatus('invalid')
      else { setConnectionError(failure.message); setStatus('connection-error') }
    })
    return () => { active = false }
  }, [token, attempt])
  async function submit(event) {
    event.preventDefault()
    const next = {}
    const passwordError = validatePassword(password)
    if (passwordError) next.password = passwordError
    if (needsConfirmation && confirm !== password) next.confirm = 'Your passwords do not match.'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await auth.resetPassword(token, password)
      window.sessionStorage.removeItem('learnify.resetRequest')
      navigate('login?reset=success', true)
    } catch (failure) {
      if (failure.code === 'INVALID_TOKEN') setStatus('invalid')
      else setError(failure.message)
    } finally { setBusy(false) }
  }
  if (status === 'invalid') return <InvalidLink navigate={navigate} />
  if (status === 'checking') return <Card title="Reset Password"><p className="card-description" role="status">Checking your reset link…</p></Card>
  if (status === 'connection-error') return <Card title="Reset Password">
    <Alert>{connectionError}</Alert>
    <Action onClick={() => setAttempt(attempt + 1)}>Try Again</Action>
    <LoginHint navigate={navigate} />
  </Card>
  return <Card title="Reset Password" className="reset-card">
    <p className="card-description"><ResponsiveCopy
      desktop="Enter your new password to secure your Learnify account."
      mobile="Choose a new password for your Learnify account."
    /></p>
    {error && <Alert>{error}</Alert>}
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="New Password" name="new-password" type="password" autoComplete="new-password" placeholder="Enter your new password" value={password} error={errors.password} onChange={e => { setPassword(e.target.value); setErrors({ ...errors, password: '' }) }} disabled={busy} />
      {needsConfirmation && <Field label="Confirm New Password" name="confirm-password" type="password" autoComplete="new-password" placeholder="Confirm your new password" value={confirm} error={errors.confirm} onChange={e => { setConfirm(e.target.value); setErrors({ ...errors, confirm: '' }) }} disabled={busy} />}
      <Action busy={busy} type="submit">Reset Password</Action>
    </form>
    <LoginHint navigate={navigate} />
  </Card>
}

function ResetSuccess({ navigate }) {
  const titleRef = useRef(null)
  useEffect(() => {
    document.title = 'Password Updated! | Learnify'
    titleRef.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => navigate('login?password-reset=success', true), 4000)
    return () => window.clearTimeout(timer)
  }, [navigate])
  return <section className="auth-card success-card" aria-labelledby="success-title" role="status">
    <div className="success-icon" aria-hidden="true">✓</div>
    <h1 id="success-title" ref={titleRef} tabIndex={-1}>Password Updated!</h1>
    <p className="card-description"><ResponsiveCopy
      desktop="Your password has been reset successfully. You can now sign in with your new password."
      mobile="Your password has been reset successfully. Sign in to continue learning."
    /></p>
    <Action type="button" onClick={() => navigate('login?password-reset=success', true)}>Back to Login</Action>
    <LoginHint navigate={navigate} />
  </section>
}

function Dashboard({ navigate }) {
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    auth.getCurrentUser().then(current => {
      if (!active) return
      if (current) setUser(current)
      else navigate('login', true)
    }).catch(failure => { if (active) setError(failure.message) })
    return () => { active = false }
  }, [navigate])
  async function loadNote() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/get_note.php')
      if (!response.ok) throw new Error('Your note could not be loaded. Please try again.')
      setNote(await response.json())
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  async function logout() {
    try { await auth.logout(); navigate('login', true) } catch (failure) { setError(failure.message) }
  }
  return <Card title={user ? 'Welcome, ' + user.username + '!' : 'Your Account'}>
    <p className="card-description" role="status">{user ? 'You’re logged in. Your learning starts here.' : 'Opening your account…'}</p>
    {error && <Alert>{error}</Alert>}
    {user && <>
      <p className="account-email">{user.email}</p>
      <Action busy={busy} onClick={loadNote}>Load Demo Note</Action>
      {note && <article className="note"><h2>{note.title}</h2><p>{note.content}</p></article>}
      <button className="text-button logout-button" onClick={logout}>Log Out</button>
    </>}
  </Card>
}

export default function App() {
  const { location, navigate } = useNavigation()
  const params = new URLSearchParams(location.search)
  let screen
  switch (location.page) {
    case 'forgot-password': screen = <ForgotPassword navigate={navigate} />; break
    case 'verify-code': screen = <VerifyCode navigate={navigate} />; break
    case 'reset-password': screen = <ResetPassword navigate={navigate} search={location.search} />; break
    case 'dashboard': screen = <Dashboard navigate={navigate} />; break
    case 'about': screen = <Card title="About Learnify"><p className="card-description">Learnify brings your notes, practice quizzes, and class schedule together so you can spend more time learning.</p><Action onClick={() => navigate('login')}>Back to Login</Action></Card>; break
    case 'contact': screen = <Card title="Need a Hand?"><p className="card-description">Having trouble accessing your account? Request a new reset link, or complete account verification using your original verification email.</p><Action onClick={() => navigate('forgot-password')}>Reset Your Password</Action><LoginHint navigate={navigate} /></Card>; break
    default: screen = params.get('reset') === 'success'
      ? <ResetSuccess navigate={navigate} />
      : <Login navigate={navigate} success={params.get('password-reset') === 'success'} />
  }
  const reference = location.page === 'forgot-password'
  return <div className={reference ? 'reference-page' : undefined}>
    <Header navigate={navigate} reference={reference} />
    <main className="auth-layout">
      <Benefits reference={reference} />
      <div className="form-panel" key={location.page + location.search}>{screen}</div>
    </main>
  </div>
}
