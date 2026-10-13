import { useEffect, useState } from 'react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../AuthContext'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AccountSettings() {
  const { user } = useAuth()

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
  })

  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!user) return

    setForm((current) => ({
      ...current,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
    }))
  }, [user])

  function updateField(event) {
    const { name, value } = event.target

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

    if (!form.last_name.trim()) {
      newErrors.last_name = 'Last name is required.'
    }

    if (!form.email.trim()) {
      newErrors.email = 'Email address is required.'
    } else if (!EMAIL_PATTERN.test(form.email.trim())) {
      newErrors.email = 'Please enter a valid email address.'
    }

    if (!form.username.trim()) {
      newErrors.username = 'Username is required.'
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
      `/api/patch_email.php?${params.toString()}`,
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
      `/api/patch_personal_information.php?${params.toString()}`,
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

    setSubmitting(true)
    setMessage('')
    setRequestError('')

    try {
      await updateEmail()
      await updatePersonalInformation()

      setMessage('Account information updated successfully.')
    } catch (error) {
      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleCancel() {
    setForm({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      email: '',
      username: '',
    })

    setErrors({})
    setMessage('')
    setRequestError('')
  }

  return (
    <PageLayout className="account-settings-page">
      <section className="mb-6">
        <p className="m-0 mb-2 text-[10px] font-bold uppercase text-[#6246c5]">
          Your Account / Settings
        </p>

        <h1 className="m-0 text-[26px] font-bold">
          Account Settings
        </h1>

        <p className="mt-2 text-[12px] text-[#777]">
          Update your personal information and manage your account details.
        </p>
      </section>

      <div className="mb-5 flex gap-2">
        <button
          type="button"
          className="rounded-[6px] bg-[#eeeaff] px-4 py-2 text-[12px] font-semibold text-[#6246c5]"
        >
          Personal Information
        </button>

        <button
          type="button"
          className="rounded-[6px] border border-[#ddd] bg-white px-4 py-2 text-[12px] text-[#666]"
        >
          Security
        </button>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="max-w-[820px] rounded-[10px] border border-[#ddd] bg-white p-6"
      >
        <div className="mb-5">
          <h2 className="m-0 text-[17px] font-semibold">
            Personal Information
          </h2>

          <p className="mt-1 text-[11px] text-[#777]">
            Change your name and account information associated with Learnify.
          </p>
        </div>

        <div className="grid gap-4 min-[701px]:grid-cols-2">
          <div>
            <label
              htmlFor="first_name"
              className="mb-1 block text-[12px] font-semibold"
            >
              First Name
            </label>

            <input
              id="first_name"
              name="first_name"
              value={form.first_name}
              onChange={updateField}
              placeholder="First Name"
              className={`w-full rounded-[6px] border px-3 py-2 text-[13px] ${
                errors.first_name ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.first_name && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.first_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="last_name"
              className="mb-1 block text-[12px] font-semibold"
            >
              Last Name
            </label>

            <input
              id="last_name"
              name="last_name"
              value={form.last_name}
              onChange={updateField}
              placeholder="Last Name"
              className={`w-full rounded-[6px] border px-3 py-2 text-[13px] ${
                errors.last_name ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.last_name && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.last_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-[12px] font-semibold"
            >
              Email Address
            </label>

            <input
              id="email"
              name="email"
              value={form.email}
              onChange={updateField}
              placeholder="Email"
              className={`w-full rounded-[6px] border px-3 py-2 text-[13px] ${
                errors.email ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.email && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="username"
              className="mb-1 block text-[12px] font-semibold"
            >
              Username
            </label>

            <input
              id="username"
              name="username"
              value={form.username}
              onChange={updateField}
              placeholder="Username"
              className={`w-full rounded-[6px] border px-3 py-2 text-[13px] ${
                errors.username ? 'border-red-600' : 'border-[#bbb]'
              }`}
            />

            {errors.username && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.username}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-[6px] bg-[#f7f5ff] px-4 py-3 text-[11px] text-[#6246c5]">
          Your updated details will appear across your Learnify account after saving.
        </div>

        {requestError && (
          <p
            role="alert"
            className="mt-4 rounded-[6px] bg-red-50 p-3 text-[12px] text-red-700"
          >
            {requestError}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="mt-4 rounded-[6px] bg-green-50 p-3 text-[12px] text-green-800"
          >
            {message}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleCancel}
            disabled={submitting}
            className="rounded-[6px] border border-[#ccc] bg-white px-5 py-2 text-[12px] font-semibold text-[#555] disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-[6px] border-0 bg-[#6246c5] px-5 py-2 text-[12px] font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>

      <section className="mt-5 max-w-[820px] rounded-[10px] border border-[#ddd] bg-white p-6">
        <div className="flex flex-col justify-between gap-4 min-[601px]:flex-row min-[601px]:items-center">
          <div>
            <h2 className="m-0 text-[16px] font-semibold">
              Password & Security
            </h2>

            <p className="mt-1 mb-0 text-[11px] text-[#777]">
              Need to reset your password? Use the password recovery flow.
            </p>
          </div>

          <button
            type="button"
            className="rounded-[6px] bg-[#eeeaff] px-5 py-2 text-[12px] font-semibold text-[#6246c5]"
          >
            Reset Password
          </button>
        </div>
      </section>
    </PageLayout>
  )
}

export default AccountSettings
