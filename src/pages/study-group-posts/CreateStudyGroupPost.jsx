import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import PageLayout from '../../components/layout/PageLayout'
import { backButtonClass } from '../../components/navigation/backButtonStyle'
import {
  createStudyGroupPost,
  CREATE_POST_LIMITS,
} from './create-study-group-post-api'

const fieldClass = 'block w-full min-w-0 rounded-md border border-[#ddd8fa] bg-[#faf9ff] px-control-x py-control-y text-body text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'

export default function CreateStudyGroupPost() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const { expireSession } = useAuth() ?? {}

  const submittingRef = useRef(false)
  const titleRef = useRef(null)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [titleError, setTitleError] = useState('')
  const [requestError, setRequestError] = useState('')

  const groupPath = `/study-groups/${groupId}`
  const validGroupId = Number.isSafeInteger(Number(groupId)) && Number(groupId) > 0

  async function handleSubmit(event) {
    event.preventDefault()

    if (submittingRef.current) return

    if (!title.trim()) {
      setTitleError('Your post needs a title.')
      titleRef.current?.focus()
      return
    }

    if (!validGroupId) {
      setRequestError('Invalid study group.')
      return
    }

    setTitleError('')
    setRequestError('')
    submittingRef.current = true
    setSubmitting(true)

    try {
      const result = await createStudyGroupPost({ groupId, title, body })
      navigate(`/study_group_posts/${groupId}/${result.postId}`, {
        replace: true,
      })
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else {
        setRequestError(error.message || 'Failed to create post')
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <PageLayout>
      <div className="mx-auto w-full max-w-3xl">
        <Link
          to={groupPath}
          className={`mb-section ${backButtonClass}`}
        >
          ← Back to Study Group
        </Link>

        <h1 className="mb-field text-page font-bold text-[#111]">
          Create Study Group Post
        </h1>

        <p className="mb-section text-secondary text-[#666]">
          Share something with your study group.
        </p>

        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label="Create study group post"
          aria-busy={submitting}
          className="rounded-xl border border-[#ddd8fa] bg-white p-card"
        >
          <fieldset disabled={submitting} className="m-0 border-0 p-0">
            <label
              htmlFor="study-group-post-title"
              className="mb-2 block text-label font-semibold"
            >
              Title
            </label>

            <input
              ref={titleRef}
              id="study-group-post-title"
              type="text"
              required
              
              value={title}
              onChange={(event) => {
                setTitle(Array.from(event.target.value).slice(0, CREATE_POST_LIMITS.title).join(''))
                setTitleError('')
              }}
              placeholder="Enter a title for your post"
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? 'study-group-title-error' : undefined}
              className={fieldClass}
            />

            {titleError && (
              <p
                id="study-group-title-error"
                role="alert"
                className="mt-2 text-secondary text-red-700"
              >
                {titleError}
              </p>
            )}

            <p className="mt-1 text-secondary text-[#777]">
              {Array.from(title).length}/{CREATE_POST_LIMITS.title} characters
            </p>

            <label
              htmlFor="study-group-post-body"
              className="mt-field mb-2 block text-label font-semibold"
            >
              Body (Optional)
            </label>

            <textarea
              id="study-group-post-body"
              rows={7}
              
              value={body}
              onChange={(event) => setBody(Array.from(event.target.value).slice(0, CREATE_POST_LIMITS.body).join(''))}
              placeholder="What would you like to share?"
              className={`${fieldClass} min-h-[180px] resize-y`}
            />

            <p className="mt-1 text-secondary text-[#777]">
              {Array.from(body).length}/{CREATE_POST_LIMITS.body} characters
            </p>
          </fieldset>

          {requestError && (
            <p
              role="alert"
              className="mt-field rounded-md bg-red-50 p-content text-secondary text-red-800"
            >
              Error: {requestError}
            </p>
          )}

          <div className="mt-section flex flex-wrap items-center justify-end gap-content">
            <button
              type="button"
              disabled={submitting}
              onClick={() => navigate(groupPath)}
              className="min-h-[40px] rounded-md border border-[#6246c5] bg-white px-control-x py-control-y text-label font-semibold text-[#6246c5] hover:bg-[#eeeaff] disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || !validGroupId}
              className="min-h-[40px] rounded-md bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5037ad] disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Post'}
            </button>
          </div>
        </form>
      </div>
    </PageLayout>
  )
}
