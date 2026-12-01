import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import PageLayout from '../../components/layout/PageLayout'
import { getStudyGroupPost } from './study-group-post-api'
import { editStudyGroupPost, EDIT_POST_LIMITS } from './edit-study-group-post-api'
import { backButtonClass } from '../../components/navigation/backButtonStyle'

const fieldClass = 'block w-full min-w-0 rounded-md border border-[#ddd8fa] bg-[#faf9ff] px-control-x py-control-y text-body text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'

export default function EditStudyGroupPost() {
  const { groupId, postId } = useParams()
  const navigate = useNavigate()
  const { user, expireSession } = useAuth() ?? {}

  const submittingRef = useRef(false)
  const titleRef = useRef(null)

  const [post, setPost] = useState(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [titleError, setTitleError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const postPath = `/study_group_posts/${groupId}/${postId}`
  const isAuthor = post && Number(user?.user_id) === Number(post.userId)

  useEffect(() => {
    const controller = new AbortController()

    async function loadPost() {
      setLoading(true)
      setLoadError('')
      setPost(null)

      try {
        const result = await getStudyGroupPost(postId, controller.signal)

        if (controller.signal.aborted) return

        if (Number(result.groupId) !== Number(groupId)) {
          throw new Error('This post does not belong to this study group.')
        }

        setPost(result)
        setTitle(result.title)
        setBody(result.body ?? '')
      } catch (error) {
        if (controller.signal.aborted) return

        if (error.status === 401) {
          expireSession?.()
          navigate('/login', { replace: true })
        } else {
          setLoadError(error.message || 'Failed to load post')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadPost()

    return () => controller.abort()
  }, [groupId, postId, retryCount, expireSession, navigate])

  async function handleSubmit(event) {
    event.preventDefault()

    if (submittingRef.current || !post || !isAuthor) return

    if (!title.trim()) {
      setTitleError('Your post needs a title.')
      titleRef.current?.focus()
      return
    }

    setTitleError('')
    setRequestError('')
    submittingRef.current = true
    setSubmitting(true)

    try {
      await editStudyGroupPost({ postId, title, body })
      navigate(postPath, { replace: true })
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else {
        setRequestError(error.message || 'Failed to edit post')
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
          to={postPath}
          className={`mb-section ${backButtonClass}`}
        >
          ← Back to Post
        </Link>

        <h1 className="mb-field text-page font-bold text-[#111]">
          Edit Study Group Post
        </h1>

        {loading && (
          <p role="status" className="text-secondary text-[#666]">
            Loading post...
          </p>
        )}

        {!loading && loadError && (
          <div role="alert" className="rounded-md bg-red-50 p-content text-red-800">
            <p>Error: {loadError}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-3 rounded-md bg-[#6246c5] px-control-x py-control-y text-white"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && post && !isAuthor && (
          <p role="alert" className="rounded-md bg-red-50 p-content text-red-800">
            You can only edit your own posts.
          </p>
        )}

        {!loading && post && isAuthor && (
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-label="Edit study group post"
            aria-busy={submitting}
            className="rounded-xl border border-[#ddd8fa] bg-white p-card"
          >
            <fieldset disabled={submitting} className="m-0 border-0 p-0">
              <label htmlFor="edit-post-title" className="mb-2 block text-label font-semibold">
                Title
              </label>

              <input
                ref={titleRef}
                id="edit-post-title"
                type="text"
                required
                value={title}
                onChange={(event) => {
                  setTitle(Array.from(event.target.value).slice(0, EDIT_POST_LIMITS.title).join(''))
                  setTitleError('')
                }}
                placeholder="Enter a title for your post"
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? 'edit-title-error' : undefined}
                className={fieldClass}
              />

              {titleError && (
                <p id="edit-title-error" role="alert" className="mt-2 text-red-700">
                  {titleError}
                </p>
              )}

              <p className="mt-1 text-secondary text-[#777]">
                {Array.from(title).length}/{EDIT_POST_LIMITS.title} characters
              </p>

              <label htmlFor="edit-post-body" className="mt-field mb-2 block text-label font-semibold">
                Body (Optional)
              </label>

              <textarea
                id="edit-post-body"
                rows={7}
                value={body}
                onChange={(event) => {
                  setBody(Array.from(event.target.value).slice(0, EDIT_POST_LIMITS.body).join(''))
                }}
                placeholder="What would you like to share?"
                className={`${fieldClass} min-h-[180px] resize-y`}
              />

              <p className="mt-1 text-secondary text-[#777]">
                {Array.from(body).length}/{EDIT_POST_LIMITS.body} characters
              </p>
            </fieldset>

            {requestError && (
              <p role="alert" className="mt-field rounded-md bg-red-50 p-content text-red-800">
                Error: {requestError}
              </p>
            )}

            <div className="mt-section flex flex-wrap items-center justify-end gap-content">
              <button
                type="button"
                disabled={submitting}
                onClick={() => navigate(postPath)}
                className="min-h-[40px] rounded-md border border-[#6246c5] bg-white px-control-x py-control-y text-label font-semibold text-[#6246c5] hover:bg-[#eeeaff] disabled:opacity-60"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] rounded-md bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5037ad] disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </PageLayout>
  )
}
