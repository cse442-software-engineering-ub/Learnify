import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import PageLayout from '../layout/PageLayout'
import {
  DISCUSSION_EMPTY_MESSAGE,
  deleteDiscussionPost,
  formatDiscussionDate,
  loadDiscussionList,
} from './discussion-list-api'

const baseUrl = import.meta.env.BASE_URL
const controlClass = 'inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-[12px] no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const buttonClass = `${controlClass} border-[#ddd8fa] bg-white text-[#6246c5] hover:bg-[#eeeaff]`
const newPostClass = `${controlClass} border-[#6246c5] bg-[#6246c5] text-white hover:bg-[#5037ad]`
const initialState = { courseInfo: null, posts: [], failedCount: 0, error: null, isLoading: true }

export default function DiscussionList() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const auth = useAuth()
  const user = auth?.user
  const expireSession = auth?.expireSession
  const [state, setState] = useState(initialState)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [deletingPostId, setDeletingPostId] = useState(null)
  const [actionError, setActionError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    setState(initialState)
    setActionError(null)

    async function fetchDiscussion() {
      try {
        const result = await loadDiscussionList({ courseId, baseUrl, signal: controller.signal })
        if (!controller.signal.aborted) setState({ ...result, isLoading: false })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          expireSession?.()
          navigate('/login', { replace: true })
          return
        }
        setState({ ...initialState, isLoading: false, error: error.message })
      }
    }

    void fetchDiscussion()
    return () => controller.abort()
  }, [courseId, expireSession, navigate, reloadVersion])

  const isStaff = Boolean(user && state.courseInfo && (
    user.role === 'Admin' || Number(user.user_id) === Number(state.courseInfo.professorId)
  ))

  async function handleDelete(postId) {
    if (deletingPostId !== null) return
    setDeletingPostId(postId)
    setActionError(null)
    try {
      await deleteDiscussionPost({ postId, baseUrl })
      setReloadVersion((version) => version + 1)
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else {
        setActionError(error.message)
      }
    } finally {
      setDeletingPostId(null)
    }
  }

  return (
    <PageLayout className="discussion-page">
      <Link to="/discussion" className={`${buttonClass} mb-5 gap-2`}>
        <span aria-hidden="true">←</span>
        Back to Discussion Boards
      </Link>
      {(state.error || actionError) && <p role="alert" className="mb-5 rounded-md bg-red-50 p-3 text-[13px] text-red-800">{state.error || actionError}</p>}
      {state.failedCount > 0 && <p role="alert" className="mb-5 rounded-md bg-red-50 p-3 text-[13px] text-red-800">Error: {state.failedCount} {state.failedCount === 1 ? 'post' : 'posts'} failed to load</p>}

      <header className="mb-6 flex min-w-0 flex-wrap items-start justify-between gap-4">
        {state.courseInfo && (
          <div className="min-w-0 flex-[1_1_260px]">
            <h1 className="m-0 text-[24px] leading-snug font-bold tracking-normal wrap-anywhere text-[#111]">
              {state.courseInfo.code} {state.courseInfo.name}
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed wrap-anywhere text-[#666]">{state.courseInfo.description}</p>
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {isStaff && <a href={`${baseUrl}discussion_pages/${courseId}/settings.html`} className={buttonClass}>Settings</a>}
          <div className="flex items-center gap-[20px]">
            <button type="button" className={buttonClass}>Leave Course</button>
            {state.courseInfo && !state.error && <a href={`${baseUrl}discussion_pages/${courseId}/create_post.html`} className={newPostClass}>New Post</a>}
          </div>
        </div>
      </header>

      {state.isLoading ? (
        <p role="status" className="text-[13px] text-[#666]">Loading discussion posts…</p>
      ) : (
        <section aria-label="Discussion posts">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-[14px] font-semibold">{state.posts.length} {state.posts.length === 1 ? 'post' : 'posts'}</p>
          </div>
          {state.posts.length === 0 ? (
            <p className="rounded-lg border border-[#ddd] bg-[#faf9ff] px-4 py-10 text-center text-[13px] leading-relaxed text-[#666]">{DISCUSSION_EMPTY_MESSAGE}</p>
          ) : (
            <div className="grid gap-3">
              {state.posts.map((post) => (
                <article key={post.post_id} className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-lg border border-[#ddd] bg-white p-4">
                  <div className="min-w-0 flex-[1_1_200px]">
                    <Link to={`/discussion_pages/${courseId}/post/${post.post_id}`} className="text-[15px] leading-relaxed font-medium wrap-anywhere text-[#6246c5] no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">{post.title}</Link>
                    <p className="mt-2 text-[12px] leading-relaxed wrap-anywhere text-[#666]">
                      By {post.authorName} | Date posted: {formatDiscussionDate(post.created_at)} | Replies: {post.no_replies}
                    </p>
                  </div>
                  {(isStaff || Number(user?.user_id) === Number(post.user_id)) && (
                    <button
                      type="button"
                      aria-label={`Delete post: ${post.title}`}
                      disabled={deletingPostId !== null}
                      onClick={() => void handleDelete(post.post_id)}
                      className="min-h-[34px] shrink-0 cursor-pointer rounded-md border border-red-200 px-3 py-1 text-[12px] text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60"
                    >
                      {deletingPostId === post.post_id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </PageLayout>
  )
}
