import { useEffect, useRef, useState } from 'react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../AuthContext'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AccountSettings() {
  const { user, refreshSession } = useAuth()
  const editedFieldsRef = useRef(new Map())
  const formUserIdRef = useRef(null)

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
  })

  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user) return

    const accountChanged = formUserIdRef.current !== null && formUserIdRef.current !== user.user_id
    formUserIdRef.current = user.user_id
    if (accountChanged) editedFieldsRef.current.clear()

    // Background profile updates may fill untouched fields, but must keep drafts.
    const firstNameEdited = editedFieldsRef.current.has('first_name')
    const lastNameEdited = editedFieldsRef.current.has('last_name')
    setForm((current) => ({
      ...current,
      first_name: firstNameEdited ? current.first_name : user.first_name || '',
      last_name: lastNameEdited ? current.last_name : user.last_name || '',
      email: accountChanged ? '' : current.email,
    }))
  }, [user])

  function updateField(event) {
    const { name, value } = event.target
    editedFieldsRef.current.set(name, Symbol())

    setForm((current) => ({
      ...current,
      [name]: value,
    }))

    setErrors((current) => ({
      ...current,
      [name]: undefined,
    }))

    setMessage('')
    setRequestError('')
  }

  function validateForm() {
    const newErrors = {}

    if (!form.first_name.trim()) {
      newErrors.first_name = 'First name is required.'
    }

    if (form.email.trim() && !EMAIL_PATTERN.test(form.email.trim())) {
      newErrors.email = 'Please enter a valid email address.'
    }

    return newErrors
  }

  async function parseResponse(response) {
    let data = {}

    try {
      data = await response.json()
    } catch {
      throw new Error('The account service returned an invalid response.')
    }

    if (!response.ok) {
      throw new Error(
        data.Error ||
        data.error ||
        'Unable to update account information.'
      )
    }

    return data
  }

  async function updateEmail() {
    const params = new URLSearchParams({
      email: form.email.trim(),
    })

    const response = await fetch(
      `api/patch_email.php?${params.toString()}`,
      {
        method: 'PATCH',
        credentials: 'include',
      }
    )

    return parseResponse(response)
  }

  async function updatePersonalInformation() {
    const params = new URLSearchParams({
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
    })

    const response = await fetch(
      `api/patch_personal_information.php?${params.toString()}`,
      {
        method: 'PATCH',
        credentials: 'include',
      }
    )

    return parseResponse(response)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submitting) return

    const validationErrors = validateForm()
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      setMessage('')
      setRequestError('')
      return
    }

    const submittedEdits = new Map(editedFieldsRef.current)
    setSubmitting(true)
    setMessage('')
    setRequestError('')

    try {
      if (form.email.trim()) {
        await updateEmail()
      }

      await updatePersonalInformation()

      // Refresh saved values, but keep any edits made while saving.
      void refreshSession?.({ background: true })
      for (const [field, edit] of submittedEdits) {
        if (editedFieldsRef.current.get(field) === edit) editedFieldsRef.current.delete(field)
      }

      setMessage('Account information updated successfully.')
    } catch (error) {
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleCancel() {
    editedFieldsRef.current.clear()
    setForm({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      email: '',
    })

    setErrors({})
    setMessage('')
    setRequestError('')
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

      <div className="mb-content flex flex-wrap gap-3">
        <button
          type="button"
          className="cursor-pointer rounded-[6px] bg-[#eeeaff] min-h-[40px] px-control-x py-control-y text-label font-semibold text-[#6246c5]"
        >
          Personal Information
        </button>
      </div>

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

        <div className="grid grid-cols-1 gap-field @min-[640px]/account-form:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="first_name"
              className="mb-2 block text-label font-semibold"
            >
              First Name
            </label>

            <input
              id="first_name"
              name="first_name"
              value={form.first_name}
              onChange={updateField}
              placeholder="First Name"
              className={`min-h-[40px] w-full min-w-0 rounded-[6px] border px-control-x py-control-y text-body ${
                errors.first_name ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.first_name && (
              <p className="mt-2 text-secondary text-red-700">
                {errors.first_name}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor="last_name"
              className="mb-2 block text-label font-semibold"
            >
              Last Name
            </label>

            <input
              id="last_name"
              name="last_name"
              value={form.last_name}
              onChange={updateField}
              placeholder="Last Name"
              className={`min-h-[40px] w-full min-w-0 rounded-[6px] border px-control-x py-control-y text-body ${
                errors.last_name ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.last_name && (
              <p className="mt-2 text-secondary text-red-700">
                {errors.last_name}
              </p>
            )}
          </div>

          <div className="col-span-full min-w-0">
            <label
              htmlFor="email"
              className="mb-2 block text-label font-semibold"
            >
              Email Address
            </label>

            <input
              id="email"
              name="email"
              value={form.email}
              onChange={updateField}
              placeholder="Email"
              className={`min-h-[40px] w-full min-w-0 rounded-[6px] border px-control-x py-control-y text-body ${
                errors.email ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.email && (
              <p className="mt-2 text-secondary text-red-700">
                {errors.email}
              </p>
            )}
          </div>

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
            disabled={submitting}
            className="cursor-pointer rounded-[6px] border border-[#ccc] bg-white min-h-[40px] px-control-x py-control-y text-label font-semibold text-[#555] disabled:cursor-wait disabled:opacity-60"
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
        <div className="flex flex-col justify-between gap-content @min-[640px]/security:flex-row @min-[640px]/security:items-center">
          <div>
            <h2 className="m-0 text-section font-semibold">
              Password & Security
            </h2>

            <p className="mt-3 mb-0 text-secondary text-[#777]">
              Need to reset your password? Use the password recovery flow.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              window.location.hash = '/forgot-password'
            }}
            className="cursor-pointer rounded-[6px] bg-[#eeeaff] min-h-[40px] px-control-x py-control-y text-label font-semibold text-[#6246c5]"
          >
            Reset Password
          </button>
        </div>
      </section>
    </PageLayout>
  )
}

export default AccountSettings
