import { useState } from 'react'
import { useAuth } from '../AuthContext'
import PageLayout from '../components/layout/PageLayout'
import {
  COURSES,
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
      <section className="mb-6">
        <p className="m-0 mb-2 text-[10px] font-bold text-[#6246c5]">
          STUDY TOGETHER
        </p>

        <h1 className="m-0 text-[26px] font-bold">
          Study Groups
        </h1>

        <p className="mt-2 text-[12px] text-[#777]">
          Create a group and study with classmates.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="mb-8 rounded-[10px] border border-[#ddd] bg-white p-5"
      >
        <h2 className="mt-0 mb-5 text-[18px]">
          Create a Study Group
        </h2>

        <div className="grid gap-4 min-[701px]:grid-cols-2">
          <div>
            <label
              htmlFor="group_name"
              className="mb-1 block text-[12px] font-semibold"
            >
              Group name
            </label>

            <input
              id="group_name"
              name="group_name"
              value={form.group_name}
              onChange={updateField}
              maxLength={100}
              placeholder="e.g., Algorithms Study Crew"
              className="w-full rounded-[6px] border border-[#bbb] px-3 py-2 text-[13px]"
            />

            {errors.group_name && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.group_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="course_code"
              className="mb-1 block text-[12px] font-semibold"
            >
              Course
            </label>

            <select
              id="course_code"
              name="course_code"
              value={form.course_code}
              onChange={updateField}
              className="w-full rounded-[6px] border border-[#bbb] px-3 py-2 text-[13px]"
            >
              <option value="">
                Select a course
              </option>

              {COURSES.map((course) => (
                <option key={course.code} value={course.code}>
                  {course.code} — {course.name}
                </option>
              ))}
            </select>

            {errors.course_code && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.course_code}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="group_size"
              className="mb-1 block text-[12px] font-semibold"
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
              className="w-full rounded-[6px] border border-[#bbb] px-3 py-2 text-[13px]"
            />

            {errors.group_size && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.group_size}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-1 block text-[12px] font-semibold"
            >
              Description
            </label>

            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={updateField}
              maxLength={150}
              rows="3"
              placeholder="What will your group study?"
              className="w-full rounded-[6px] border border-[#bbb] px-3 py-2 text-[13px]"
            />

            {errors.description && (
              <p className="mt-1 text-[11px] text-red-700">
                {errors.description}
              </p>
            )}
          </div>
        </div>

        {requestError && (
          <p
            role="alert"
            className="mt-4 rounded-[6px] bg-red-50 p-3 text-[12px] text-red-700"
          >
            {requestError}
          </p>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-[6px] border-0 bg-[#6246c5] px-5 py-2 text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>

      <section>
        <h2 className="mb-3 text-[16px]">
          Your newly created groups
        </h2>

        {createdGroups.length === 0 ? (
          <div className="rounded-[8px] border border-[#ddd] bg-white p-6 text-center">
            <p className="m-0 text-[12px] text-[#777]">
              No study groups created during this session yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 min-[701px]:grid-cols-2">
            {createdGroups.map((group) => (
              <article
                key={group.group_id}
                className="rounded-[8px] border border-[#ddd] bg-white p-4"
              >
                <span className="rounded-[5px] bg-[#eeeaff] px-2 py-1 text-[10px] font-semibold text-[#6246c5]">
                  {group.course_code}
                </span>

                <h3 className="mt-3 mb-1 text-[15px]">
                  {group.group_name}
                </h3>

                {group.description && (
                  <p className="my-2 text-[11px] text-[#666]">
                    {group.description}
                  </p>
                )}

                <p className="m-0 text-[10px] text-[#777]">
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
