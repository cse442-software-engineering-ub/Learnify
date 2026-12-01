import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Navbar from './components/layout/navbar/Navbar'
import { SIGNUP_ROLES, signUp, validateSignup } from './signup-api'
import { useAuth } from './AuthContext'
import { getPendingSharedInvite } from './pages/join-course/course-invite-acceptance'

const signupApiUrl = `${import.meta.env.BASE_URL}api/sign-up.php`
const fieldLabelClassName = 'mb-2 block w-full text-label leading-[1.2] font-bold'
const inputClassName = 'mb-field block min-h-[40px] w-full rounded-[2px] border border-[#ccc] bg-white px-control-x py-control-y text-body text-inherit [font-family:inherit] outline-none placeholder:text-[#737373] focus:border-[#6266f1] focus:ring-2 focus:ring-[#6266f1]/20 disabled:cursor-wait'
const fieldErrorClassName = 'm-0 mb-[10px] text-left text-secondary leading-[1.4] text-[#b42318]'
const featureIconClassName = 'flex size-[42px] items-center justify-center rounded-[10px] bg-linear-to-b from-[#a99cf8] to-[#7e70f1] text-section'
const featureTitleClassName = 'm-0 mb-2 text-section leading-[1.15] font-bold'
const featureDescriptionClassName = 'm-0 text-body leading-[1.4] text-[#444]'
const loginLinkClassName = 'rounded-sm text-label text-[#4f57ff] underline underline-offset-2 hover:text-[#3c43d6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6266f1]'

function Signup() {
  const auth = useAuth()
  const navigate = useNavigate()
  const requestRef = useRef(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCreated, setIsCreated] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [requestError, setRequestError] = useState('')

  useEffect(() => () => requestRef.current?.abort(), [])

  function handleInputChange() {
    setFieldErrors({})
    setRequestError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (requestRef.current || isCreated) return

    const form = event.currentTarget
    const formData = new FormData(form)
    const fields = {
      username: formData.get('username'),
      email: formData.get('email'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirmPassword'),
      role: formData.get('role'),
    }
    const validationErrors = validateSignup(fields)
    setFieldErrors(validationErrors)
    setRequestError('')
    if (Object.keys(validationErrors).length) {
      form.elements.namedItem(Object.keys(validationErrors)[0])?.focus()
      return
    }

    const controller = new AbortController()
    requestRef.current = controller
    setIsSubmitting(true)

    try {
      await signUp({ apiUrl: signupApiUrl, ...fields, signal: controller.signal })
      if (!controller.signal.aborted) {
        if (getPendingSharedInvite()) {
          // Continue the accepted invitation after creating the account.
          try {
            await auth.login({ email: fields.email, password: fields.password, signal: controller.signal })
            if (!controller.signal.aborted) navigate('/home', { replace: true })
            return
          } catch (error) {
            if (controller.signal.aborted) return
            setRequestError(`${error.message} Your account was created. Log in to finish joining your course.`)
          }
        }
        form.reset()
        setIsCreated(true)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error.validationErrors) setFieldErrors(error.validationErrors)
        else setRequestError(error.message)
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setIsSubmitting(false)
    }
  }

  return (
    <div className="m-0 min-h-svh w-full bg-white font-[Arial,Helvetica,sans-serif] text-[#111] [color-scheme:light]">
      <Navbar />

      <main className="mx-auto grid w-full max-w-[520px] grid-cols-1 items-start justify-center gap-section px-page-gutter py-page-block min-[1001px]:max-w-[1120px] min-[1001px]:grid-cols-[minmax(0,1fr)_440px]">
        <section className="hidden min-w-0 w-full pt-[20px] text-left min-[1001px]:block">
          <p className="m-0 mb-[8px] text-secondary font-bold text-[#6246c5]">JOIN LEARNIFY</p>

          <h1 className="m-0 mb-content text-page leading-[1.1] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">
            Start learning
            <br />
            smarter today
          </h1>

          <p className="m-0 mb-field text-body leading-[1.4] text-[#333]">
            Create an account to save your notes,
            <br />
            create quizzes and stay organized.
          </p>

          <div className="flex w-full flex-col gap-content">
            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-4">
              <div className={featureIconClassName}>📝</div>
              <div>
                <h3 className={featureTitleClassName}>Take notes</h3>
                <p className={featureDescriptionClassName}>Keep all your notes in one place.</p>
              </div>
            </div>

            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-4">
              <div className={featureIconClassName}>📊</div>
              <div>
                <h3 className={featureTitleClassName}>Create quizzes</h3>
                <p className={featureDescriptionClassName}>Turn your notes into practice questions.</p>
              </div>
            </div>

            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-4">
              <div className={featureIconClassName}>🗓️</div>
              <div>
                <h3 className={featureTitleClassName}>Stay organized</h3>
                <p className={featureDescriptionClassName}>Manage your classes and schedule.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full max-w-[440px] justify-self-center rounded-[10px] border border-[#dedede] bg-white p-card text-left shadow-[0_3px_10px_rgba(0,0,0,0.12)]" aria-labelledby="signup-heading">
          <h2 id="signup-heading" className="m-0 mb-2 text-page leading-[1.15] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">Create Account</h2>
          {isCreated ? (
            <>
              <p role="status" className="m-0 mt-[12px] text-secondary leading-[1.4] text-[#166534]">Account created successfully.</p>
              {requestError && <p role="alert" className={fieldErrorClassName}>{requestError}</p>}
              <p className="m-0 mt-content text-center text-secondary"><Link to="/login" className={loginLinkClassName}>Go to login</Link></p>
            </>
          ) : (
            <>
              <p className="m-0 mb-field text-body leading-[1.4] text-[#444]">Fill in your details to get started.</p>

              <form className="m-0 flex w-full flex-col" onSubmit={handleSubmit} onChange={handleInputChange} aria-busy={isSubmitting}>
                <label htmlFor="signup-username" className={fieldLabelClassName}>Username:</label>
                <input
                  id="signup-username"
                  name="username"
                  type="text"
                  className={inputClassName}
                  placeholder="Choose a username"
                  autoComplete="username"
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'signup-username-error' : undefined}
                />
                {fieldErrors.username && <p id="signup-username-error" role="alert" className={fieldErrorClassName}>{fieldErrors.username}</p>}

                <label htmlFor="signup-email" className={fieldLabelClassName}>Email:</label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  className={inputClassName}
                  placeholder="you@example.edu"
                  autoComplete="email"
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
                />
                {fieldErrors.email && <p id="signup-email-error" role="alert" className={fieldErrorClassName}>{fieldErrors.email}</p>}

                <label htmlFor="signup-password" className={fieldLabelClassName}>Password:</label>
                <input
                  id="signup-password"
                  name="password"
                  type="password"
                  className={inputClassName}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'signup-password-error' : undefined}
                />
                {fieldErrors.password && <p id="signup-password-error" role="alert" className={fieldErrorClassName}>{fieldErrors.password}</p>}

                <label htmlFor="signup-confirm-password" className={fieldLabelClassName}>Confirm password:</label>
                <input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  type="password"
                  className={inputClassName}
                  placeholder="Confirm your password"
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={fieldErrors.confirmPassword ? 'signup-confirm-password-error' : undefined}
                />
                {fieldErrors.confirmPassword && <p id="signup-confirm-password-error" role="alert" className={fieldErrorClassName}>{fieldErrors.confirmPassword}</p>}

                <label htmlFor="signup-role" className={fieldLabelClassName}>Account Type:</label>
                <div className="relative mb-field">
                  <select
                    id="signup-role"
                    name="role"
                    className={`${inputClassName} mb-0! cursor-pointer appearance-none pr-[36px]`}
                    defaultValue=""
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.role)}
                    aria-describedby={fieldErrors.role ? 'signup-role-error' : undefined}
                  >
                    <option value="" disabled>Select Account Type</option>
                    {SIGNUP_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                  {/* Custom chevron so its inset matches the text padding; the native arrow hugs the border. */}
                  <svg className="pointer-events-none absolute top-1/2 right-control-x size-[12px] -translate-y-1/2 text-[#555]" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2 4.5 6 8.5 10 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                {fieldErrors.role && <p id="signup-role-error" role="alert" className={fieldErrorClassName}>{fieldErrors.role}</p>}

                {requestError && <p role="alert" className={fieldErrorClassName}>{requestError}</p>}

                <button type="submit" className="mt-[4px] min-h-[40px] w-full cursor-pointer rounded-[2px] border-0 bg-[#6266f1] px-control-x py-control-y text-label font-bold text-white [font-family:inherit] hover:bg-[#565be7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6266f1] disabled:cursor-wait disabled:opacity-[0.65]" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Sign Up'}</button>

                <p className="m-0 mt-content text-center text-secondary leading-[1.4] text-[#333]">
                  Already have an account? <Link to="/login" className={loginLinkClassName}>Log in</Link>
                </p>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  )
}

export default Signup
