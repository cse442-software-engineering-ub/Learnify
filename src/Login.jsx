import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Navbar from './components/layout/navbar/Navbar'
import { logIn } from './login-api'
import { useAuth } from './AuthContext'

const loginApiUrl = `${import.meta.env.BASE_URL}api/login.php`
const inputIconClassName = 'pointer-events-none absolute top-1/2 left-[16px] size-[18px] -translate-y-1/2 fill-none stroke-[#273248] stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]'
const inputClassName = 'block min-h-[40px] w-full rounded-[2px] border border-[#c9c9c9] bg-white py-control-y pr-control-x pl-[48px] text-body text-inherit [font-family:inherit] outline-none placeholder:text-[#aaa] focus:border-[#6566f1]'
const fieldLabelClassName = 'block text-label leading-[1.2] font-bold'

function UserIcon() {
  return (
    <svg
      className={inputIconClassName}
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
      className={inputIconClassName}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

// Only in-app paths set by RequireAuth are accepted; anything else goes to /home.
function getLoginDestination(state) {
  const from = state?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/home'
}

function Login() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const requestRef = useRef(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => requestRef.current?.abort(), [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (requestRef.current) return

    const formData = new FormData(event.currentTarget)
    const controller = new AbortController()
    requestRef.current = controller
    setError('')
    setIsSubmitting(true)

    try {
      await (auth?.login ?? logIn)({
        apiUrl: loginApiUrl,
        email: formData.get('email'),
        password: formData.get('password'),
        rememberMe: formData.get('rememberMe') === 'on',
        signal: controller.signal,
      })
      if (!controller.signal.aborted) navigate(getLoginDestination(location.state), { replace: true })
    } catch (requestError) {
      if (!controller.signal.aborted) setError(requestError.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setIsSubmitting(false)
    }
  }

  return (
    <div className="m-0 flex min-h-svh w-full flex-col bg-white font-[Arial,Helvetica,sans-serif] text-[#111] [color-scheme:light]">
      <Navbar />

      <main className="mx-auto flex w-full max-w-[760px] flex-1 items-center justify-center px-page-gutter py-page-block">
        <section className="w-[440px] max-w-full rounded-[10px] border border-[#dedede] bg-white p-card text-left shadow-[0_3px_10px_rgba(0,0,0,0.12)]" aria-labelledby="login-heading">
          <h1 id="login-heading" className="m-0 mb-2 text-center text-page leading-[1.15] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">Login</h1>
          <p className="m-0 mb-field text-center text-body leading-[1.4] text-[#444]">Sign in to your study space.</p>

          {searchParams.get('password-changed') === 'success' && <p role="status" className="m-0 mb-field text-secondary leading-[1.4] text-[#166534]">Password changed successfully. Sign in with your new password.</p>}

          {searchParams.get('password-reset') === 'success' && <p role="status" className="m-0 mb-field text-secondary leading-[1.4] text-[#166534]">Your password has been reset. Sign in with your new password.</p>}

          <form className="m-0 w-full" onSubmit={handleSubmit} onChange={() => setError('')} aria-busy={isSubmitting}>
            <div className="mb-field w-full">
              <label htmlFor="email" className={`${fieldLabelClassName} mb-2`}>Email:</label>

              <div className="relative w-full">
                <UserIcon />

                <input
                  id="email"
                  name="email"
                  type="email"
                  className={inputClassName}
                  placeholder="Enter email"
                  autoComplete="username"
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="mb-field w-full">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                <label htmlFor="password" className={`${fieldLabelClassName} m-0`}>Password:</label>
                <Link to="/forgot-password" className="text-label text-[#4f57ff]">
                  Forgot password?
                </Link>
              </div>

              <div className="relative w-full">
                <LockIcon />

                <input
                  id="password"
                  name="password"
                  type="password"
                  className={inputClassName}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <label htmlFor="remember-me" className="mb-field flex w-fit cursor-pointer items-center gap-[8px] text-label leading-[1.4] text-[#333] has-disabled:cursor-wait has-disabled:opacity-65">
              <input
                id="remember-me"
                name="rememberMe"
                type="checkbox"
                disabled={isSubmitting}
                className="size-[16px] shrink-0 cursor-pointer accent-[#6266f1] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6266f1] disabled:cursor-wait"
              />
              Remember me
            </label>

            <div className="w-full">
              {error && <p className="m-0 mb-[12px] text-secondary leading-[1.4] text-[#b42318]" role="alert">{error}</p>}

              <button type="submit" className="min-h-[40px] w-full cursor-pointer rounded-[2px] border-0 bg-[#6266f1] px-control-x py-control-y text-label font-bold text-white [font-family:inherit] hover:bg-[#565be7] disabled:cursor-wait disabled:opacity-[0.65]" disabled={isSubmitting}>
                {isSubmitting ? 'Logging in…' : 'Log In'}
              </button>

              <p className="m-0 mt-content text-center text-secondary text-[#333]">
                New to Learnify? <Link to="/signup" className="text-label text-[#4f57ff]">Create Account</Link>
              </p>
            </div>
          </form>
        </section>
      </main>
    </div>
  )
}

export default Login
