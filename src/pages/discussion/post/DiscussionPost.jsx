import { backButtonClass } from '../../../components/navigation/backButtonStyle'
import UserText from '../../../components/UserText'
import LinkifiedText from '../../../components/LinkifiedText'
import { useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { REPLY_BODY_LIMIT, createDiscussionReply, formatPostDate, loadDiscussionPost, replyByteLength } from './discussion-post-api'
import { deleteDiscussionPost } from '../board/discussion-list-api'
import { loadDiscussionPages } from '../overview/discussion-pages'

const baseUrl = import.meta.env.BASE_URL
const initialState = { post: null, replies: [], failedReplyCount: 0, repliesError: null, error: null, isLoading: true, canReply: true }
const NOT_JOINED_MESSAGE = 'User has not joined course yet'

// get_discussion_post.php answers 403 for a student with no enrollment row and
// for a professor who does not teach the course; name the reason by role.
function forbiddenMessage(role) {
  if (role === 'Student') return 'Error: User is not enrolled in course'
  if (role === 'Professor') return 'Error: User is not professor of course'
  return null
}

// get_enrolled_courses.php lists only courses a student has joined
// (is_enrolled = 1), so a student who was added but has not joined cannot reply.
// If the check itself fails, allow replying; the reply endpoint still enforces it.
async function hasJoinedCourse(courseId, signal) {
  try {
    const { courses } = await loadDiscussionPages({ apiUrl: `${baseUrl}api/get_enrolled_courses.php`, signal })
    return courses.some((course) => course.course_id === Number(courseId))
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    return true
  }
}
const backClass = 'mb-section inline-flex min-h-[40px] max-w-full text-center items-center justify-center gap-2 rounded-md border border-[#ddd8fa] bg-white px-control-x py-control-y text-label text-[#6246c5] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const cardClass = 'min-w-0 rounded-lg border border-[#ddd] bg-white p-card shadow-[0_2px_5px_rgba(0,0,0,0.04)]'
const errorClass = 'rounded-md bg-red-50 p-content text-secondary leading-relaxed text-red-800'

function PostDate({ value, now }) {
  return <time dateTime={value.replace(' ', 'T')}>{formatPostDate(value, now)}</time>
}

function ReplyBox({ user, postId, canReply = true, onPosted, onUnauthenticated, onPostMissing }) {
  const id = useId()
  const [reply, setReply] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState(null)
  const name = [user?.first_name, user?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim()).join(' ') || 'you'
  const isBlank = !reply.trim()
  const replyLength = replyByteLength(reply)
  const isTooLong = replyLength > REPLY_BODY_LIMIT

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting || !canReply) return
    if (isBlank) {
      setStatus(null)
      setError('Error: Reply cannot be empty')
      return
    }

    setIsSubmitting(true)
    setError(null)
    setStatus(null)
    try {
      await createDiscussionReply({ postId, body: reply, baseUrl })
      setReply('')
      const refreshed = await onPosted()
      setStatus(refreshed ? 'Reply posted.' : 'Reply posted, but the replies could not be refreshed. Reload the page to see it.')
    } catch (submitError) {
      if (submitError.status === 401) {
        onUnauthenticated()
        return
      }
      if (submitError.status === 404 && submitError.message === 'Error: Post not found') {
        onPostMissing()
        return
      }
      setError(submitError.message || 'Error: Reply could not be posted. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className={`${cardClass} mt-section`} aria-labelledby={`${id}-label`} onSubmit={(event) => void handleSubmit(event)} noValidate>
      <label id={`${id}-label`} htmlFor={`${id}-reply`} className="mb-content block text-label leading-relaxed font-semibold text-[#111]">
        Reply as <UserText>{name}</UserText>
      </label>
      <textarea
        id={`${id}-reply`}
        value={reply}
        onChange={(event) => {
          setReply(event.target.value)
          if (error) setError(null)
          if (status) setStatus(null)
        }}
        placeholder="Write a reply..."
        rows={4}
        maxLength={REPLY_BODY_LIMIT}
        disabled={isSubmitting || !canReply}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
        className="block min-h-[160px] w-full resize-y rounded-md border border-[#d3cbea] bg-white px-control-x py-control-y text-body leading-relaxed text-[#111] placeholder:text-[#777] focus:border-[#6246c5] focus:outline-2 focus:outline-offset-2 focus:outline-[#6246c5] disabled:opacity-70"
      />
      {!canReply && <p role="alert" className={`${errorClass} mt-field`}>{NOT_JOINED_MESSAGE}</p>}
      {error && <p id={`${id}-error`} role="alert" className={`${errorClass} mt-field`}>{error}</p>}
      {status && <p role="status" className="mt-field text-secondary leading-relaxed text-green-800">{status}</p>}
      <div className="mt-field flex flex-wrap items-center justify-between gap-content">
        <p id={`${id}-hint`} className="text-secondary leading-relaxed text-[#666]">
          <span className={isTooLong ? 'text-red-800' : undefined}>{replyLength}/{REPLY_BODY_LIMIT} characters</span>
        </p>
        <button
          type="submit"
          disabled={isSubmitting || isBlank || isTooLong || !canReply}
          className="min-h-[40px] rounded-md border border-transparent bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5236b5] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? 'Posting…' : 'Reply'}
        </button>
      </div>
    </form>
  )
}

export default function DiscussionPost() {
  const { courseId, postId } = useParams()
  const navigate = useNavigate()
  const { user, expireSession } = useAuth() ?? {}
  const role = user?.role
  const resourceKey = `${courseId}/${postId}`
  const [state, setState] = useState(initialState)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const visible = state.resourceKey === resourceKey ? state : initialState

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setState({ ...initialState, resourceKey })

    async function load() {
      try {
        const [result, canReply] = await Promise.all([
          loadDiscussionPost({ courseId, postId, baseUrl, signal: controller.signal }),
          role === 'Student' ? hasJoinedCourse(courseId, controller.signal) : true,
        ])
        if (!controller.signal.aborted) {
          setNow(Date.now())
          setState({ ...result, resourceKey, error: null, isLoading: false, canReply })
        }
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          expireSession?.()
          navigate('/login', { replace: true })
          return
        }
        if (error.status === 404 && error.message === 'Error: Post not found') {
          navigate(`/discussion_pages/${courseId}`, {
            replace: true,
            state: { discussionPostError: 'Error: Post not found' },
          })
          return
        }

        const message = (error.status === 403 && forbiddenMessage(role)) || error.message
        setState({ ...initialState, resourceKey, isLoading: false, error: message })
      }
    }

    void load()
    return () => controller.abort()
  }, [courseId, postId, resourceKey, role, expireSession, navigate, reloadVersion])

  function handleUnauthenticated() {
    expireSession?.()
    navigate('/login', { replace: true })
  }

  function handlePostMissing() {
    navigate(`/discussion_pages/${courseId}`, {
      replace: true,
      state: { discussionPostError: 'Error: Post not found' },
    })
  }

  // Re-read the post and replies from the server after a reply is saved so the
  // page shows what was persisted, without replacing the page with a spinner.
  async function refreshAfterReply() {
    try {
      const result = await loadDiscussionPost({ courseId, postId, baseUrl })
      setNow(Date.now())
      setState((current) => (current.resourceKey === resourceKey
        ? { ...result, resourceKey, error: null, isLoading: false, canReply: current.canReply }
        : current))
      return !result.repliesError
    } catch (error) {
      if (error.status === 401) {
        handleUnauthenticated()
      } else if (error.status === 404 && error.message === 'Error: Post not found') {
        handlePostMissing()
      }
      return false
    }
  }

  async function handleDelete() {
    if (isDeleting || !visible.post) return

    setIsDeleting(true)
    setDeleteError(null)

    try {
      await deleteDiscussionPost({ postId: visible.post.postId, baseUrl })
      navigate(`/discussion_pages/${courseId}`, { replace: true })
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else {
        setDeleteError(error.message || 'Error: Failed to delete post')
      }
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <PageLayout className="discussion-post-page">
      <Link to={`/discussion_pages/${courseId}`} className={`mb-section ${backButtonClass}`}>
        <span aria-hidden="true">←</span> Back to discussion
      </Link>

      {visible.isLoading ? (
        <p role="status" className="text-secondary text-[#666]">Loading discussion post…</p>
      ) : visible.error ? (
        <div>
          <p role="alert" className={errorClass}>{visible.error}</p>
          <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`${backClass} mt-field mb-0`}>Try again</button>
        </div>
      ) : visible.post ? (
        <>
          <article className={cardClass} aria-labelledby="discussion-post-title">
            <h1 id="discussion-post-title" className="m-0 text-page leading-snug font-bold tracking-normal wrap-anywhere text-[#111]"><UserText>{visible.post.title}</UserText></h1>
            <p className="mt-content flex flex-wrap items-baseline gap-x-3 gap-y-2 text-secondary leading-relaxed text-[#666]">
              <span>Posted by <span className="font-semibold text-[#333]"><UserText>{visible.post.authorName}</UserText></span></span>
              <span aria-hidden="true">·</span>
              <PostDate value={visible.post.createdAt} now={now} />
            </p>
            <div className="mt-field border-t border-[#eee] pt-field text-body leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#333]">
              {visible.post.body?.trim() ? <LinkifiedText>{visible.post.body}</LinkifiedText> :<p className="text-[#777] italic">[This post was published with an empty body]</p>}
            </div>
            {user?.user_id != null && Number(user.user_id) === visible.post.userId && (
              <div className="mt-field flex flex-wrap justify-end gap-content">
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={isDeleting}
                  className="min-h-[40px] rounded-md border border-red-200 px-control-x py-control-y text-label text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                >
                  {isDeleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            )}
            {deleteError && (
              <p role="alert" className={`${errorClass} mt-field`}>{deleteError}</p>
            )}
          </article>

          <section className="mt-section" aria-labelledby="discussion-replies-title">
            <h2 id="discussion-replies-title" className="m-0 mb-field text-section leading-relaxed font-semibold tracking-normal text-[#333]">
              {visible.replies.length} {visible.replies.length === 1 ? 'reply' : 'replies'}
            </h2>
            {visible.repliesError && <p role="alert" className={`${errorClass} mb-field`}>{visible.repliesError}</p>}
            {visible.failedReplyCount > 0 && (
              <p role="alert" className={`${errorClass} mb-field`}>Error: {visible.failedReplyCount} {visible.failedReplyCount === 1 ? 'reply' : 'replies'} failed to load</p>
            )}
            <div className="grid gap-field">
              {visible.replies.map((reply) => (
                <article key={reply.replyId} className={cardClass} aria-label={`Reply from ${reply.authorName}`}>
                  <header className="flex flex-wrap items-baseline gap-x-3 gap-y-2 text-secondary leading-relaxed text-[#666]">
                    <h3 className="m-0 text-secondary leading-relaxed font-normal text-[#666]">Reply from <span className="font-semibold text-[#333]"><UserText>{reply.authorName}</UserText></span></h3>
                    <span aria-hidden="true">·</span>
                    <PostDate value={reply.createdAt} now={now} />
                  </header>
                  <p className="mt-content text-body leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#333]"><LinkifiedText>{reply.body}</LinkifiedText></p>
                </article>
              ))}
            </div>
          </section>

          <ReplyBox
            key={resourceKey}
            user={user}
            postId={visible.post.postId}
            canReply={visible.canReply}
            onPosted={refreshAfterReply}
            onUnauthenticated={handleUnauthenticated}
            onPostMissing={handlePostMissing}
          />
        </>
      ) : null}
    </PageLayout>
  )
}
