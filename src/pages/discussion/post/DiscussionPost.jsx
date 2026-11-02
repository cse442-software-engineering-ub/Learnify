import { useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { formatPostDate, loadDiscussionPost } from './discussion-post-api'
import { deleteDiscussionPost } from '../board/discussion-list-api'

const baseUrl = import.meta.env.BASE_URL
const initialState = { post: null, replies: [], failedReplyCount: 0, repliesError: null, error: null, isLoading: true }
const backClass = 'mb-section inline-flex min-h-[40px] max-w-full text-center items-center justify-center gap-2 rounded-md border border-[#ddd8fa] bg-white px-control-x py-control-y text-label text-[#6246c5] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const cardClass = 'min-w-0 rounded-lg border border-[#ddd] bg-white p-card shadow-[0_2px_5px_rgba(0,0,0,0.04)]'
const errorClass = 'rounded-md bg-red-50 p-content text-secondary leading-relaxed text-red-800'

function PostDate({ value, now }) {
  return <time dateTime={value.replace(' ', 'T')}>{formatPostDate(value, now)}</time>
}

function CommentBox({ user }) {
  const id = useId()
  const [comment, setComment] = useState('')
  const name = [user?.first_name, user?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part) => part.trim()).join(' ') || 'you'

  return (
    <section className={`${cardClass} mt-section`} aria-labelledby={`${id}-label`}>
      <label id={`${id}-label`} htmlFor={`${id}-comment`} className="mb-content block text-label leading-relaxed font-semibold text-[#111]">
        Add a comment as {name}
      </label>
      <textarea
        id={`${id}-comment`}
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Write a comment..."
        rows={4}
        aria-describedby={`${id}-availability`}
        className="block min-h-[160px] w-full resize-y rounded-md border border-[#d3cbea] bg-white px-control-x py-control-y text-body leading-relaxed text-[#111] placeholder:text-[#777] focus:border-[#6246c5] focus:outline-2 focus:outline-offset-2 focus:outline-[#6246c5]"
      />
      <div className="mt-field flex flex-wrap items-center justify-between gap-content">
        <p id={`${id}-availability`} className="text-secondary leading-relaxed text-[#666]">Posting comments is coming soon.</p>
        <button type="button" disabled className="min-h-[40px] cursor-not-allowed rounded-md border border-transparent bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white opacity-50">
          Comment
        </button>
      </div>
    </section>
  )
}

export default function DiscussionPost() {
  const { courseId, postId } = useParams()
  const navigate = useNavigate()
  const { user, expireSession } = useAuth() ?? {}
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
        const result = await loadDiscussionPost({ courseId, postId, baseUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setNow(Date.now())
          setState({ ...result, resourceKey, error: null, isLoading: false })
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

        setState({ ...initialState, resourceKey, isLoading: false, error: error.message })
      }
    }

    void load()
    return () => controller.abort()
  }, [courseId, postId, resourceKey, expireSession, navigate, reloadVersion])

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
      <Link to={`/discussion_pages/${courseId}`} className={backClass}>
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
            <h1 id="discussion-post-title" className="m-0 text-page leading-snug font-bold tracking-normal wrap-anywhere text-[#111]">{visible.post.title}</h1>
            <p className="mt-content flex flex-wrap items-baseline gap-x-3 gap-y-2 text-secondary leading-relaxed text-[#666]">
              <span>Posted by <span className="font-semibold text-[#333]">{visible.post.authorName}</span></span>
              <span aria-hidden="true">·</span>
              <PostDate value={visible.post.createdAt} now={now} />
            </p>
            <div className="mt-field border-t border-[#eee] pt-field text-body leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#333]">
              {visible.post.body?.trim() ? visible.post.body : <p className="text-[#777] italic">[This post was published with an empty body]</p>}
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
                    <h3 className="m-0 text-secondary leading-relaxed font-normal text-[#666]">Reply from <span className="font-semibold text-[#333]">{reply.authorName}</span></h3>
                    <span aria-hidden="true">·</span>
                    <PostDate value={reply.createdAt} now={now} />
                  </header>
                  <p className="mt-content text-body leading-relaxed whitespace-pre-wrap wrap-anywhere text-[#333]">{reply.body}</p>
                </article>
              ))}
            </div>
          </section>

          <CommentBox key={resourceKey} user={user} />
        </>
      ) : null}
    </PageLayout>
  )
}
