import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'
import {
  EMPTY_GROUP,
  acceptStudyGroupInvitation,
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
  const [createdGroup, setCreatedGroup] = useState(null)
  const createdGroupRef = useRef(null)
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

    const validationErrors = createdGroupRef.current ? {} : validateGroup(form)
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
      let newGroup = createdGroupRef.current
      if (!newGroup) {
        newGroup = await createStudyGroup(form, { signal: controller.signal })
        if (controller.signal.aborted) return
        createdGroupRef.current = newGroup
        setCreatedGroup(newGroup)
      }

      // The existing creation endpoint saves a pending membership. Accept it
      // through the existing join endpoint before opening the protected page.
      await acceptStudyGroupInvitation(newGroup.group_id, { signal: controller.signal })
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
      <Link to="/study-group-list" className="mb-content inline-flex min-h-[40px] items-center text-label text-[#6246c5] underline-offset-4 hover:underline">← Back to Study Groups</Link>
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
              disabled={submitting || Boolean(createdGroup)}
              aria-invalid={Boolean(errors.group_name)}
              aria-describedby={errors.group_name ? 'group-name-error' : undefined}
              maxLength={100}
              placeholder="e.g., Algorithms Study Crew"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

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
              Maximum members (max possible members: 100)
            </label>

            <div className="flex gap-content">
              <input
                id="group_size"
                name="group_size"
                type="number"
                min="2"
                max="100"
                step="1"
                value={form.group_size}
                onChange={updateField}
                disabled={submitting || Boolean(createdGroup)}
                aria-invalid={Boolean(errors.group_size)}
                aria-describedby={errors.group_size ? 'group-size-error' : undefined}
                className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
              />
              <button
                type="button"
                aria-controls="group_size"
                disabled={submitting || Boolean(createdGroup)}
                onClick={() => updateField({ target: { name: 'group_size', value: '100' } })}
                className="min-h-[40px] shrink-0 cursor-pointer rounded-md border border-[#6246c5] px-control-x py-control-y text-label font-semibold text-[#6246c5] disabled:opacity-60"
              >
                Max
              </button>
            </div>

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
              disabled={submitting || Boolean(createdGroup)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'group-description-error' : undefined}
              maxLength={150}
              rows="4"
              placeholder="What will your group study?"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            {errors.description && (
              <p id="group-description-error" role="alert" className="mt-2 text-secondary text-red-700">
                {errors.description}
              </p>
            )}
          </div>
        </div>

        {createdGroup && (
          <p role="status" className="mt-content rounded-[6px] bg-[#faf9ff] p-content text-secondary text-[#5037ad] wrap-anywhere">
            {submitting
              ? `Your group “${createdGroup.group_name}” was created. Opening it…`
              : `Your group “${createdGroup.group_name}” was created. Retry opening it without creating another group.`}
          </p>
        )}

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
            {submitting ? (createdGroup ? 'Opening…' : 'Creating…') : (createdGroup ? 'Retry Opening Group' : 'Create Group')}
          </button>
        </div>
      </form>
    </PageLayout>
  )
}

export default StudyGroups
