import UserText from '../../components/UserText'
import { useEffect, useRef, useState } from 'react'
import { requestPasswordReset } from '../../password-reset-api'
import PasswordRecoveryLayout, { recoveryButtonClassName, recoveryErrorClassName, recoveryInputClassName } from './PasswordRecoveryLayout'

function validateEmail(value) {
  const address = value.trim()
  if (!address) return 'Email address is required.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || new TextEncoder().encode(address).length > 254) {
    return 'Please enter a valid email address.'
  }
  return ''
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const requestRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  function handleEmailChange(event) {
    const value = event.target.value
    setEmail(value)
    if (fieldError) setFieldError(validateEmail(value))
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (requestRef.current) return
    const address = email.trim()
    const validationError = validateEmail(address)
    setError('')
    setFieldError(validationError)
    if (validationError) {
      inputRef.current?.focus()
      return
    }
    const controller = new AbortController()
    requestRef.current = controller
    setIsSubmitting(true)
    try {
      await requestPasswordReset({ email: address, signal: controller.signal })
      if (!controller.signal.aborted) {
        setEmail(address)
        setIsSent(true)
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setIsSubmitting(false)
    }
  }

  return (
    <PasswordRecoveryLayout title={isSent ? 'Check Your Email' : 'Forgot Password'} description={isSent ? 'Follow the link in your email to choose a new password.' : "Enter your account email and we'll send you a reset link."}>
      {isSent ? (
        <>
          <p role="status" className="m-0 mb-field text-secondary leading-[1.5] wrap-anywhere text-[#166534]">A password reset link was sent to <strong><UserText>{email}</UserText></strong>. Check your inbox and spam folder.</p>
          <button type="button" className={recoveryButtonClassName} onClick={() => setIsSent(false)}>Send Another Link</button>
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="m-0 w-full">
          <label htmlFor="reset-email" className="mb-2 block text-label leading-[1.2] font-bold">Email:</label>
          <input
            ref={inputRef}
            id="reset-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.edu"
            required
            value={email}
            onChange={handleEmailChange}
            onBlur={(event) => setFieldError(validateEmail(event.target.value))}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'reset-email-error' : undefined}
            className={recoveryInputClassName}
          />
          {fieldError && <p id="reset-email-error" role="alert" className={recoveryErrorClassName}>{fieldError}</p>}
          {error && <p role="alert" className={recoveryErrorClassName}>{error}</p>}
          <button type="submit" disabled={isSubmitting} className={`${recoveryButtonClassName} mt-field`}>{isSubmitting ? 'Sending…' : 'Send Reset Link'}</button>
        </form>
      )}
    </PasswordRecoveryLayout>
  )
}
