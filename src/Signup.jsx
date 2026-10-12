import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './components/layout/navbar/Navbar'
import { signUp, validateSignup } from './signup-api'

const signupApiUrl = `${import.meta.env.BASE_URL}api/sign-up.php`
const fieldLabelClassName = 'mb-[6px] block w-full text-[16px] leading-[1.2] font-bold'
const inputClassName = 'mb-[12px] block h-[44px] w-full rounded-[2px] border border-[#ccc] bg-white px-[12px] py-0 text-[16px] text-inherit [font-family:inherit] outline-none placeholder:text-[#737373] focus:border-[#6266f1] focus:ring-2 focus:ring-[#6266f1]/20 disabled:cursor-wait'
const fieldErrorClassName = 'm-0 mb-[10px] text-left text-[13px] leading-[1.4] text-[#b42318]'
const featureIconClassName = 'flex size-[42px] items-center justify-center rounded-[10px] bg-linear-to-b from-[#a99cf8] to-[#7e70f1] text-[21px]'
const featureTitleClassName = 'm-0 mb-[2px] text-[18px] leading-[1.15] font-bold'
const featureDescriptionClassName = 'm-0 text-[14px] leading-[1.4] text-[#444]'
const loginLinkClassName = 'rounded-sm text-[#4f57ff] underline underline-offset-2 hover:text-[#3c43d6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6266f1]'

function Signup() {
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

      <main className="mx-auto grid w-full max-w-[460px] grid-cols-1 items-start justify-center gap-[40px] px-[20px] pt-[28px] pb-[36px] min-[901px]:max-w-[940px] min-[901px]:grid-cols-[minmax(0,430px)_380px] min-[901px]:py-[32px]">
        <section className="hidden min-w-0 w-full pt-[20px] text-left min-[901px]:block">
          <p className="m-0 mb-[8px] text-[15px] font-bold text-[#6246c5]">JOIN LEARNIFY</p>

          <h1 className="m-0 mb-[14px] text-[36px] leading-[1.1] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">
            Start learning
            <br />
            smarter today
          </h1>

          <p className="m-0 mb-[24px] text-[16px] leading-[1.4] text-[#333]">
            Create an account to save your notes,
            <br />
            create quizzes and stay organized.
          </p>

          <div className="flex w-full flex-col gap-[18px]">
            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-[14px]">
              <div className={featureIconClassName}>📝</div>
              <div>
                <h3 className={featureTitleClassName}>Take notes</h3>
                <p className={featureDescriptionClassName}>Keep all your notes in one place.</p>
              </div>
            </div>

            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-[14px]">
              <div className={featureIconClassName}>📊</div>
              <div>
                <h3 className={featureTitleClassName}>Create quizzes</h3>
                <p className={featureDescriptionClassName}>Turn your notes into practice questions.</p>
              </div>
            </div>

            <div className="grid w-full grid-cols-[42px_minmax(0,1fr)] items-center gap-x-[14px]">
              <div className={featureIconClassName}>🗓️</div>
              <div>
                <h3 className={featureTitleClassName}>Stay organized</h3>
                <p className={featureDescriptionClassName}>Manage your classes and schedule.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full max-w-[380px] justify-self-center rounded-[10px] border border-[#dedede] bg-white p-[20px] text-left shadow-[0_3px_10px_rgba(0,0,0,0.12)] min-[601px]:p-[24px]" aria-labelledby="signup-heading">
          <h2 id="signup-heading" className="m-0 mb-[6px] text-[30px] leading-[1.15] font-bold tracking-[-0.5px] text-inherit [font-family:inherit]">Create Account</h2>
          {isCreated ? (
            <>
              <p role="status" className="m-0 mt-[12px] text-[15px] leading-[1.4] text-[#166534]">Account created successfully.</p>
              <p className="m-0 mt-[14px] text-center text-[14px]"><Link to="/login" className={loginLinkClassName}>Go to login</Link></p>
            </>
          ) : (
            <>
              <p className="m-0 mb-[20px] text-[14px] leading-[1.4] text-[#444]">Fill in your details to get started.</p>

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

                {requestError && <p role="alert" className={fieldErrorClassName}>{requestError}</p>}

                <button type="submit" className="mt-[4px] h-[44px] w-full cursor-pointer rounded-[2px] border-0 bg-[#6266f1] p-0 text-[18px] font-bold text-white [font-family:inherit] hover:bg-[#565be7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6266f1] disabled:cursor-wait disabled:opacity-[0.65]" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Sign Up'}</button>

                <p className="m-0 mt-[14px] text-center text-[14px] leading-[1.4] text-[#333]">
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
