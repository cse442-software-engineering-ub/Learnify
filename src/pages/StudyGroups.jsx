import { useState } from 'react'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'
import {
  EMPTY_GROUP,
  createStudyGroup,
  validateGroup,
} from '../study-groups'

function StudyGroups({ isAuthenticated, onLogout }) {
  const expireSession = useAuth()?.expireSession
  const [form, setForm] = useState({ ...EMPTY_GROUP })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createdGroups, setCreatedGroups] = useState([])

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

    if (submitting) return

    const validationErrors = validateGroup(form)
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setSubmitting(true)
    setRequestError('')

    try {
      const newGroup = await createStudyGroup(form)

      setCreatedGroups((current) => [
        newGroup,
        ...current,
      ])

      setForm({ ...EMPTY_GROUP })
    } catch (error) {
      if (error.status === 401 && expireSession) {
        expireSession()
        return
      }
      if (error.validationErrors) {
        setErrors(error.validationErrors)
      }

      setRequestError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageLayout
      isAuthenticated={isAuthenticated}
      onLogout={onLogout}
      className="study-groups-page"
    >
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
              maxLength={100}
              placeholder="e.g., Algorithms Study Crew"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            {errors.group_name && (
              <p className="mt-2 text-secondary text-red-700">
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

            <input
              id="group_size"
              name="group_size"
              type="number"
              min="2"
              max="100"
              value={form.group_size}
              onChange={updateField}
              disabled={submitting}
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            {errors.group_size && (
              <p className="mt-2 text-secondary text-red-700">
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
              maxLength={150}
              rows="4"
              placeholder="What will your group study?"
              className="min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#bbb] px-control-x py-control-y text-body"
            />

            {errors.description && (
              <p className="mt-2 text-secondary text-red-700">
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
            {submitting ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>

      <section>
        <h2 className="mt-0 mb-content text-section">
          Your newly created groups
        </h2>

        {createdGroups.length === 0 ? (
          <div className="rounded-[8px] border border-[#ddd] bg-white p-card text-center">
            <p className="m-0 text-secondary text-[#777]">
              No study groups created during this session yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-content">
            {createdGroups.map((group) => (
              <article
                key={group.group_id}
                className="min-w-0 rounded-[8px] border border-[#ddd] bg-white p-card"
              >
                <h3 className="mt-0 mb-3 text-body font-semibold wrap-anywhere">
                  {group.group_name}
                </h3>

                {group.description && (
                  <p className="my-content text-body text-[#666]">
                    {group.description}
                  </p>
                )}

                <p className="m-0 text-secondary text-[#777]">
                  Maximum members: {group.group_size}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </PageLayout>
  )
}

export default StudyGroups
