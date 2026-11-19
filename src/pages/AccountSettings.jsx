import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../AuthContext'
import {
  PASSWORD_CHANGED_MESSAGE,
  changePassword,
  validatePasswordChange,
} from '../change-password-api'

const patchUserInfoApiUrl = `${import.meta.env.BASE_URL}api/patch_user_info.php`

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FIELDS = ['first_name', 'last_name', 'username', 'email']

// Same limits as api/patch_user_info.php. Names and usernames are counted in
// characters (code points); email is counted in UTF-8 bytes.
const LIMITS = { first_name: 50, last_name: 50, username: 20, email: 254 }
const LABELS = { first_name: 'First name', last_name: 'Last name', username: 'Username', email: 'Email' }

const EMPTY_PASSWORD_FORM = { current_password: '', new_password: '', confirm_password: '' }

const utf8 = new TextEncoder()
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null

function fieldLength(field, value) {
  return field === 'email' ? utf8.encode(value).length : Array.from(value).length
}

// User-perceived characters, so a cut never splits an emoji or a letter from
// its combining marks.
function splitGraphemes(text) {
  return graphemes ? Array.from(graphemes.segment(text), ({ segment }) => segment) : Array.from(text)
}

const isHighSurrogate = (code) => code >= 0xd800 && code <= 0xdbff
const isLowSurrogate = (code) => code >= 0xdc00 && code <= 0xdfff

// Keeps an edit within the field's limit by trimming only the newly inserted
// text (typed or pasted), so the existing value and caret position survive.
function limitEdit(field, previous, next) {
  const limit = LIMITS[field]
  if (fieldLength(field, next) <= limit) return { value: next, caret: null }

  let start = 0
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++
  if (start > 0 && isHighSurrogate(next.charCodeAt(start - 1))) start--

  let end = 0
  while (
    end < previous.length - start &&
    end < next.length - start &&
    previous[previous.length - 1 - end] === next[next.length - 1 - end]
  ) end++
  while (end > 0 && isLowSurrogate(next.charCodeAt(next.length - end))) end--

  const before = next.slice(0, start)
  const after = next.slice(next.length - end)
  let kept = ''
  for (const grapheme of splitGraphemes(next.slice(start, next.length - end))) {
    if (fieldLength(field, before + kept + grapheme + after) <= limit) {
      kept += grapheme
      continue
    }
    // The cluster that crosses the limit (e.g. a long run of combining vowel
    // signs) is filled one code point at a time instead of being dropped.
    for (const codePoint of grapheme) {
      if (fieldLength(field, before + kept + codePoint + after) > limit) break
      kept += codePoint
    }
    // Don't leave a dangling zero-width joiner from a cut emoji sequence.
    kept = kept.replace(/‍+$/u, '')
    break
  }
  return { value: before + kept + after, caret: before.length + kept.length }
}

function savedValues(user) {
  return Object.fromEntries(FIELDS.map((field) => [field, user?.[field] || '']))
}

function AccountSettings() {
  const { user, refreshSession, expireSession, logout, isLoggingOut } = useAuth()
  const navigate = useNavigate()
  const editedFieldsRef = useRef(new Map())
  const formUserIdRef = useRef(null)
  const pendingCaretRef = useRef(null)
  const compositionStartRef = useRef(null)

  const [form, setForm] = useState(() => savedValues(user))
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetError, setResetError] = useState('')
  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD_FORM)
  const [passwordError, setPasswordError] = useState(null)
  const [passwordMessage, setPasswordMessage] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  // A ref, not state, so a second click before the re-render can't send twice.
  const passwordRequestRef = useRef(null)

  useEffect(() => () => passwordRequestRef.current?.abort(), [])

  useEffect(() => {
    if (!user) return

    const accountChanged = formUserIdRef.current !== null && formUserIdRef.current !== user.user_id
    formUserIdRef.current = user.user_id
    if (accountChanged) editedFieldsRef.current.clear()

    // Background profile updates may fill untouched fields, but must keep drafts.
    const saved = savedValues(user)
    setForm((current) => Object.fromEntries(
      FIELDS.map((field) => [field, editedFieldsRef.current.has(field) ? current[field] : saved[field]])
    ))
  }, [user])

  // After a cut, put the caret right after the kept text instead of at the end.
  useLayoutEffect(() => {
    const pending = pendingCaretRef.current
    if (!pending) return
    pendingCaretRef.current = null
    const input = document.getElementById(pending.field)
    if (input === document.activeElement) input.setSelectionRange(pending.caret, pending.caret)
  }, [form])

  // Cutting text mid-composition breaks IME input (e.g. Chinese, Korean), so
  // the limit is applied once the composed text is committed.
  function startComposition(event) {
    const { name } = event.target
    compositionStartRef.current = { field: name, value: form[name] }
  }

  function endComposition(event) {
    setFieldValue(event.target.name, event.target.value, true)
  }

  function updateField(event) {
    setFieldValue(event.target.name, event.target.value, !event.nativeEvent.isComposing)
  }

  function setFieldValue(name, rawValue, applyLimit) {
    let value = rawValue
    editedFieldsRef.current.set(name, Symbol())

    if (applyLimit) {
      const start = compositionStartRef.current
      const previous = start?.field === name ? start.value : form[name]
      compositionStartRef.current = null
      const limited = limitEdit(name, previous, rawValue)
      if (limited.value !== rawValue) pendingCaretRef.current = { field: name, caret: limited.caret }
      value = limited.value
    }

    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setMessage('')
    setRequestError('')
  }

  function validateForm(values) {
    const newErrors = {}

    for (const field of FIELDS) {
      const value = values[field]
      if (!value && field !== 'last_name') {
        newErrors[field] = `${LABELS[field]} is required.`
      } else if (fieldLength(field, value) > LIMITS[field]) {
        // Email is still measured in bytes to match the backend, but users see
        // "characters" (the same thing for ordinary ASCII addresses).
        newErrors[field] = `${LABELS[field]} must be ${LIMITS[field]} characters or fewer.`
      }
    }

    if (!newErrors.email && !EMAIL_PATTERN.test(values.email)) {
      newErrors.email = 'Please enter a valid email address.'
    }

    return newErrors
  }

  async function patchUserInfo(changes) {
    const response = await fetch(patchUserInfoApiUrl, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    })

    let data = {}
    try {
      data = await response.json()
    } catch {
      throw new Error('The account service returned an invalid response.')
    }

    if (!response.ok) {
      const error = new Error(data?.message || 'Unable to update account information.')
      error.status = response.status
      error.fieldErrors = data?.errors && typeof data.errors === 'object' ? data.errors : {}
      throw error
    }

    return data
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submitting) return

    const trimmed = Object.fromEntries(FIELDS.map((field) => [field, form[field].trim()]))
    const validationErrors = validateForm(trimmed)
    setErrors(validationErrors)
    setMessage('')
    setRequestError('')

    if (Object.keys(validationErrors).length > 0) return

    // Only send fields that differ from the saved account.
    const saved = savedValues(user)
    const changes = Object.fromEntries(FIELDS.filter((field) => trimmed[field] !== saved[field]).map((field) => [field, trimmed[field]]))
    if (Object.keys(changes).length === 0) {
      setMessage('No changes to save.')
      return
    }

    const submittedEdits = new Map(editedFieldsRef.current)
    setSubmitting(true)

    try {
      const data = await patchUserInfo(changes)

      // Show the saved values, but keep any edits made while saving.
      for (const [field, edit] of submittedEdits) {
        if (editedFieldsRef.current.get(field) === edit) editedFieldsRef.current.delete(field)
      }
      if (data?.user_info) {
        const updated = savedValues(data.user_info)
        setForm((current) => Object.fromEntries(
          FIELDS.map((field) => [field, editedFieldsRef.current.has(field) ? current[field] : updated[field]])
        ))
      }
      void refreshSession?.({ background: true })

      setMessage(data?.message || 'Account information updated successfully.')
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        return
      }
      if (error.fieldErrors) setErrors(error.fieldErrors)
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function updatePasswordField(event) {
    const { name, value } = event.target
    setPasswordForm((current) => ({ ...current, [name]: value }))
    setPasswordError(null)
    setPasswordMessage('')
  }

  async function handleChangePassword(event) {
    event.preventDefault()
    if (passwordRequestRef.current || isLoggingOut) return

    setPasswordMessage('')
    const values = {
      currentPassword: passwordForm.current_password,
      newPassword: passwordForm.new_password,
      confirmPassword: passwordForm.confirm_password,
    }
    const invalid = validatePasswordChange(values)
    if (invalid) {
      setPasswordError(invalid)
      document.getElementById(invalid.field)?.focus()
      return
    }

    const controller = new AbortController()
    passwordRequestRef.current = controller
    setPasswordError(null)
    setChangingPassword(true)

    try {
      await changePassword({ ...values, signal: controller.signal })
    } catch (error) {
      if (controller.signal.aborted) return
      passwordRequestRef.current = null
      setChangingPassword(false)
      if (error.status === 401) {
        expireSession?.()
        return
      }
      setPasswordError({ field: null, message: error.message })
      return
    }

    // The backend has signed out every session for this account. Clear this
    // browser's auth state too, then send the user to log in again.
    setPasswordForm(EMPTY_PASSWORD_FORM)
    setPasswordMessage(PASSWORD_CHANGED_MESSAGE)
    try {
      await logout()
    } catch (error) {
      if (error?.name === 'AbortError') return
      expireSession?.()
    } finally {
      passwordRequestRef.current = null
      if (!controller.signal.aborted) setChangingPassword(false)
    }
    navigate('/login?password-changed=success', { replace: true })
  }

  // Resetting while signed in logs the user out first, then sends them through
  // the same email-based recovery flow a signed-out user would use.
  async function handleResetPassword() {
    if (isLoggingOut) return
    setResetError('')
    try {
      await logout()
      navigate('/forgot-password', { replace: true })
    } catch (error) {
      if (error?.name !== 'AbortError') setResetError(error.message || 'Could not log out. Please try again.')
    }
  }

  const saved = savedValues(user)
  const hasChanges = FIELDS.some((field) => form[field] !== saved[field])

  function handleCancel() {
    editedFieldsRef.current.clear()
    setForm(savedValues(user))
    setErrors({})
    setMessage('')
    setRequestError('')
  }

  function renderPasswordField(field, { label, autoComplete }) {
    const invalid = passwordError?.field === field
    return (
      <div className="min-w-0">
        <label htmlFor={field} className="mb-2 block text-label font-semibold">
          {label}
        </label>

        <input
          id={field}
          name={field}
          type="password"
          autoComplete={autoComplete}
          value={passwordForm[field]}
          onChange={updatePasswordField}
          disabled={changingPassword}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'change-password-error' : undefined}
          className={`min-h-[40px] w-full min-w-0 rounded-[6px] border px-control-x py-control-y text-body disabled:bg-[#f7f7f7] ${
            invalid ? 'border-red-600' : 'border-[#bbb]'
          }`}
        />
      </div>
    )
  }

  function renderField(field, { label, placeholder, inputMode, autoComplete, wide = false }) {
    const countId = `${field}-count`
    const length = fieldLength(field, form[field])
    return (
      <div className={`min-w-0 ${wide ? 'col-span-full' : ''}`}>
        <label htmlFor={field} className="mb-2 block text-label font-semibold">
          {label}
        </label>

        <input
          id={field}
          name={field}
          type="text"
          inputMode={inputMode}
          autoComplete={autoComplete}
          value={form[field]}
          onChange={updateField}
          onCompositionStart={startComposition}
          onCompositionEnd={endComposition}
          placeholder={placeholder}
          aria-invalid={Boolean(errors[field])}
          aria-describedby={countId}
          className={`min-h-[40px] w-full min-w-0 rounded-[6px] border px-control-x py-control-y text-body ${
            errors[field] ? 'border-red-600' : 'border-[#bbb]'
          }`}
        />

        {/* Field error on the left, live "typed/limit" count on the right. */}
        <div className="mt-1 flex items-start justify-between gap-3">
          {errors[field] ? <p className="m-0 text-secondary text-red-700">{errors[field]}</p> : <span />}
          <p
            id={countId}
            className={`m-0 shrink-0 text-sm tabular-nums ${length >= LIMITS[field] ? 'font-semibold text-red-700' : 'text-[#666]'}`}
          >
            {length}/{LIMITS[field]}
            <span className="sr-only"> characters</span>
          </p>
        </div>
      </div>
    )
  }

  return (
    <PageLayout className="account-settings-page">
      <section className="mb-section">
        <p className="m-0 mb-2 text-secondary font-bold uppercase text-[#6246c5]">
          Your Account / Settings
        </p>

        <h1 className="m-0 text-page font-bold">
          Account Settings
        </h1>

        <p className="mt-3 mb-0 text-body text-[#777]">
          Update your personal information and manage your account details.
        </p>
      </section>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="@container/account-form max-w-[960px] rounded-[10px] border border-[#ddd] bg-white p-card"
      >
        <div className="mb-field">
          <h2 className="m-0 text-section font-semibold">
            Personal Information
          </h2>

          <p className="mt-2 text-secondary text-[#777]">
            Change your name and account information associated with Learnify.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-x-field gap-y-content @min-[640px]/account-form:grid-cols-2">
          {renderField('first_name', { label: 'First Name', placeholder: 'First Name', autoComplete: 'given-name' })}
          {renderField('last_name', { label: 'Last Name', placeholder: 'Last Name', autoComplete: 'family-name' })}
          {renderField('username', { label: 'Username', placeholder: 'Username', autoComplete: 'username', wide: true })}
          {renderField('email', { label: 'Email Address', placeholder: 'Email', inputMode: 'email', autoComplete: 'email', wide: true })}
        </div>

        <div className="mt-field rounded-[6px] bg-[#f7f5ff] p-content text-secondary text-[#6246c5]">
          Your updated details will appear across your Learnify account after saving.
        </div>

        {requestError && (
          <p
            role="alert"
            className="mt-content rounded-[6px] bg-red-50 p-content text-secondary text-red-700"
          >
            {requestError}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="mt-content rounded-[6px] bg-green-50 p-content text-secondary text-green-800"
          >
            {message}
          </p>
        )}

        <div className="mt-field flex flex-wrap justify-end gap-4">
          <button
            type="button"
            onClick={handleCancel}
            disabled={submitting || !hasChanges}
            className={`cursor-pointer rounded-[6px] border border-[#ccc] bg-white min-h-[40px] px-control-x py-control-y text-label font-semibold text-[#555] disabled:bg-[#f2f2f2] disabled:text-[#999] ${
              submitting ? 'disabled:cursor-wait' : 'disabled:cursor-not-allowed'
            }`}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="cursor-pointer rounded-[6px] border-0 bg-[#6246c5] min-h-[40px] px-control-x py-control-y text-label font-semibold text-white disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      <section className="@container/security mt-section max-w-[960px] rounded-[10px] border border-[#ddd] bg-white p-card">
        <h2 className="m-0 text-section font-semibold">
          Password & Security
        </h2>

        <form noValidate onSubmit={handleChangePassword} aria-labelledby="change-password-heading" className="mt-field">
          <h3 id="change-password-heading" className="m-0 text-label font-semibold">
            Change Password
          </h3>

          <p className="mt-2 mb-content text-secondary text-[#777]">
            After changing your password you'll be logged out everywhere and will need to sign in again.
          </p>

          <div className="grid max-w-[480px] grid-cols-1 gap-y-content">
            {renderPasswordField('current_password', { label: 'Current Password', autoComplete: 'current-password' })}
            {renderPasswordField('new_password', { label: 'New Password', autoComplete: 'new-password' })}
            {renderPasswordField('confirm_password', { label: 'Confirm New Password', autoComplete: 'new-password' })}
          </div>

          {passwordError && (
            <p
              id="change-password-error"
              role="alert"
              className="mt-content mb-0 rounded-[6px] bg-red-50 p-content text-secondary text-red-700"
            >
              {passwordError.message}
            </p>
          )}

          {passwordMessage && (
            <p role="status" className="mt-content mb-0 rounded-[6px] bg-green-50 p-content text-secondary text-green-800">
              {passwordMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={changingPassword || isLoggingOut}
            className="mt-field cursor-pointer rounded-[6px] border-0 bg-[#6246c5] min-h-[40px] px-control-x py-control-y text-label font-semibold text-white disabled:cursor-wait disabled:opacity-60"
          >
            {changingPassword ? 'Changing Password…' : 'Change Password'}
          </button>
        </form>

        <div className="mt-section flex flex-col justify-between gap-content border-t border-[#eee] pt-field @min-[640px]/security:flex-row @min-[640px]/security:items-center">
          <div>
            <h3 className="m-0 text-label font-semibold">
              Forgot your password?
            </h3>

            <p className="mt-2 mb-0 text-secondary text-[#777]">
              You'll be logged out and can request a reset link by email.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetPassword}
            disabled={isLoggingOut || changingPassword}
            className="cursor-pointer rounded-[6px] bg-[#eeeaff] min-h-[40px] px-control-x py-control-y text-label font-semibold text-[#6246c5] disabled:cursor-wait disabled:opacity-60"
          >
            {isLoggingOut && !changingPassword ? 'Logging out…' : 'Reset Password'}
          </button>
        </div>

        {resetError && (
          <p role="alert" className="mt-content mb-0 rounded-[6px] bg-red-50 p-content text-secondary text-red-700">
            {resetError}
          </p>
        )}
      </section>
    </PageLayout>
  )
}

export default AccountSettings
