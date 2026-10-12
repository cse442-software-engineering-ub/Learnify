import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { checkResetToken, resetPassword, validateResetPassword } from '../../password-reset-api'
import PasswordRecoveryLayout, { recoveryButtonClassName, recoveryErrorClassName, recoveryInputClassName } from './PasswordRecoveryLayout'

function ResetPasswordForm({ token }) {
  const [status, setStatus] = useState(token ? 'checking' : 'invalid')
  const [attempt, setAttempt] = useState(0)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const requestRef = useRef(null)
  const passwordRef = useRef(null)
  const confirmationRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    setStatus('checking')
    setError('')
    checkResetToken({ token, signal: controller.signal }).then(() => {
      if (!controller.signal.aborted) setStatus('valid')
    }).catch((failure) => {
      if (!controller.signal.aborted) {
        setError(failure.message)
        setStatus(failure.code === 'INVALID_TOKEN' ? 'invalid' : 'connection-error')
      }
    })
    return () => controller.abort()
  }, [token, attempt])

  async function handleSubmit(event) {
    event.preventDefault()
    if (requestRef.current) return
    const next = {}
    const passwordError = validateResetPassword(password)
    if (passwordError) next.password = passwordError
    if (!confirmation) next.confirmation = 'Please confirm your new password.'
    else if (confirmation !== password) next.confirmation = 'Your passwords do not match.'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) {
      if (next.password) passwordRef.current?.focus()
      else confirmationRef.current?.focus()
      return
    }
    const controller = new AbortController()
    requestRef.current = controller
    setIsSubmitting(true)
    try {
      await resetPassword({ token, password, signal: controller.signal })
      if (!controller.signal.aborted) {
        setPassword('')
        setConfirmation('')
        setStatus('success')
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure.code === 'INVALID_TOKEN') setStatus('invalid')
        else setError(failure.message)
      }
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setIsSubmitting(false)
    }
  }

  if (status === 'success') return (
    <PasswordRecoveryLayout title="Password Updated!" description="Your password has been reset successfully. Sign in with your new password.">
      <Link to="/login?password-reset=success" replace className={`${recoveryButtonClassName} block text-center no-underline`}>Back to Login</Link>
    </PasswordRecoveryLayout>
  )

  if (status === 'invalid') return (
    <PasswordRecoveryLayout title="Reset Link Invalid" description="This link is invalid or has already been used. Request a new reset link to continue.">
      <Link to="/forgot-password" className={`${recoveryButtonClassName} block text-center no-underline`}>Request New Link</Link>
    </PasswordRecoveryLayout>
  )

  return (
    <PasswordRecoveryLayout title="Reset Password" description="Choose a new password for your Learnify account.">
      {status === 'checking' ? <p role="status" className="m-0 text-[14px] leading-[1.4] text-[#444]">Checking your reset link…</p> : status === 'connection-error' ? (
        <><p role="alert" className={recoveryErrorClassName}>{error}</p><button type="button" className={`${recoveryButtonClassName} mt-[20px]`} onClick={() => setAttempt((current) => current + 1)}>Try Again</button></>
      ) : (
        <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} className="m-0 w-full">
          <label htmlFor="new-password" className="mb-[6px] block text-[16px] leading-[1.2] font-bold">New Password:</label>
          <input ref={passwordRef} id="new-password" name="password" type="password" autoComplete="new-password" placeholder="Enter your new password" required value={password} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: '' })); setError('') }} disabled={isSubmitting} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'new-password-error' : undefined} className={recoveryInputClassName} />
          {errors.password && <p id="new-password-error" role="alert" className={recoveryErrorClassName}>{errors.password}</p>}
          <label htmlFor="confirm-password" className="mt-[18px] mb-[6px] block text-[16px] leading-[1.2] font-bold">Confirm New Password:</label>
          <input ref={confirmationRef} id="confirm-password" name="confirmation" type="password" autoComplete="new-password" placeholder="Confirm your new password" required value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setErrors((current) => ({ ...current, confirmation: '' })); setError('') }} disabled={isSubmitting} aria-invalid={Boolean(errors.confirmation)} aria-describedby={errors.confirmation ? 'confirm-password-error' : undefined} className={recoveryInputClassName} />
          {errors.confirmation && <p id="confirm-password-error" role="alert" className={recoveryErrorClassName}>{errors.confirmation}</p>}
          {error && <p role="alert" className={recoveryErrorClassName}>{error}</p>}
          <button type="submit" disabled={isSubmitting} className={`${recoveryButtonClassName} mt-[20px]`}>{isSubmitting ? 'Updating…' : 'Reset Password'}</button>
        </form>
      )}
    </PasswordRecoveryLayout>
  )
}

export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('reset-token') ?? params.get('reset_token') ?? ''
  return <ResetPasswordForm key={token} token={token} />
}
