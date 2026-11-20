import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'
import {
  EMPTY_GROUP,
  MAX_GROUP_SIZE,
  MIN_GROUP_SIZE,
  createStudyGroup,
  validateGroup,
} from '../study-groups'

function StudyGroups({ isAuthenticated, onLogout }) {
  const navigate = useNavigate()
  const expireSession = useAuth()?.expireSession
  const [form, setForm] = useState({ ...EMPTY_GROUP })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const requestRef = useRef(null)

  useEffect(() => () => requestRef.current?.abort(), [])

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

    setRequestError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (requestRef.current) return

    const validationErrors = validateGroup(form)
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      event.currentTarget.elements.namedItem(Object.keys(validationErrors)[0])?.focus()
      return
    }

    const controller = new AbortController()
    requestRef.current = controller
    setSubmitting(true)
    setRequestError('')

    try {
      const newGroup = await createStudyGroup(form, { signal: controller.signal })
      if (controller.signal.aborted) return

      navigate(`/study-groups/${newGroup.group_id}`, {
        state: { studyGroupMessage: 'Study Group Successfully Created' },
      })
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.status === 401 && expireSession) {
        expireSession()
        return
      }
      if (error.validationErrors) {
        setErrors(error.validationErrors)
      }

      setRequestError(error.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setSubmitting(false)
    }
  }

  return (
    <PageLayout
      isAuthenticated={isAuthenticated}
      onLogout={onLogout}
      className="study-groups-page"
    >
      <Link to="/study-group-list" className="mb-section inline-flex min-h-[40px] max-w-full items-center justify-center gap-2 rounded-md border border-[#ddd8fa] bg-white px-control-x py-control-y text-center text-label text-[#6246c5] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">← Back to Study Groups</Link>
      <section className="mb-section">
        <p className="m-0 mb-2 text-secondary font-bold text-[#6246c5]">
          STUDY TOGETHER
        </p>

        <h1 className="m-0 text-page font-bold">
          Study Groups
        </h1>

        <p className="mt-3 mb-0 text-body text-[#777]">
          Create a group and study with classmates.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={submitting}
        className="@container/study-form mb-section rounded-[10px] border border-[#ddd] bg-white p-card"
      >
        <h2 className="mt-0 mb-content text-section">
          Create a Study Group
        </h2>

        <div className="grid grid-cols-1 gap-field @min-[640px]/study-form:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="group_name"
              className="mb-2 block text-label font-semibold"
            >
              Group name
            </label>

            <input
              id="group_name"
              name="group_name"
              value={form.group_name}
              onChange={updateField}
              disabled={submitting}
              aria-invalid={Boolean(errors.group_name)}
              aria-describedby={errors.group_name ? 'group-name-error' : undefined}
              maxLength={100}
              placeholder="e.g., Algorithms Study Crew"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            <p className="mt-1 text-right text-sm text-[#666]">
              {form.group_name.length}/100 characters
            </p>
            {errors.group_name && (
              <p id="group-name-error" role="alert" className="mt-2 text-secondary text-red-700">
                {errors.group_name}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label
              htmlFor="group_size"
              className="mb-2 block text-label font-semibold"
            >
              Maximum members
            </label>

            <div className="flex gap-content">
              <input
                id="group_size"
                name="group_size"
                type="text"
                inputMode="numeric"
                value={form.group_size}
                onChange={updateField}
                disabled={submitting}
                aria-invalid={Boolean(errors.group_size)}
                aria-describedby={errors.group_size ? 'group-size-hint group-size-error' : 'group-size-hint'}
                className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
              />
              <button
                type="button"
                aria-controls="group_size"
                disabled={submitting}
                onClick={() => updateField({ target: { name: 'group_size', value: String(MAX_GROUP_SIZE) } })}
                className="min-h-[40px] shrink-0 cursor-pointer rounded-md border border-[#6246c5] px-control-x py-control-y text-label font-semibold text-[#6246c5] disabled:opacity-60"
              >
                Max
              </button>
            </div>

            <p id="group-size-hint" className="mt-1 text-sm text-[#666]">
              Up to {MAX_GROUP_SIZE} members (minimum {MIN_GROUP_SIZE})
            </p>
            {errors.group_size && (
              <p id="group-size-error" role="alert" className="mt-2 text-secondary text-red-700">
                {errors.group_size}
              </p>
            )}
          </div>

          <div className="col-span-full min-w-0">
            <label
              htmlFor="description"
              className="mb-2 block text-label font-semibold"
            >
              Description
            </label>

            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={updateField}
              disabled={submitting}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'group-description-error' : undefined}
              maxLength={150}
              rows="4"
              placeholder="What will your group study?"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            <p className="mt-1 text-right text-sm text-[#666]">
              {form.description.length}/150 characters
            </p>
            {errors.description && (
              <p id="group-description-error" role="alert" className="mt-2 text-secondary text-red-700">
                {errors.description}
              </p>
            )}
          </div>
        </div>

        {requestError && (
          <p
            role="alert"
            className="mt-content rounded-[6px] bg-red-50 p-content text-secondary text-red-700"
          >
            {requestError}
          </p>
        )}

        <div className="mt-field flex flex-wrap justify-end gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-[6px] border-0 bg-[#6246c5] min-h-[40px] px-control-x py-control-y text-label font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Creating…' : 'Create Group'}
          </button>
        </div>
      </form>
    </PageLayout>
  )
}

export default StudyGroups
