import { useEffect, useRef, useState } from 'react'
import UserText from '../../../components/UserText'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { loadDiscussionList } from '../board/discussion-list-api'
import { createDiscussionPost, POST_CREATION_LIMITS } from './discussion-post-creation-api'

const baseUrl = import.meta.env.BASE_URL
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const fieldClass = `block w-full min-w-0 rounded-[7px] border border-[#e7e5ee] bg-[#f8f7fc] px-control-x py-control-y text-body leading-relaxed text-[#111] placeholder:text-[#666] disabled:opacity-65 ${focusClass}`
const labelClass = 'mb-3 block text-label leading-snug font-semibold text-[#555]'

export default function DiscussionPostCreation() {
  const { courseId } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const boardPath = `/${pathname.startsWith('/discussion_posts/') ? 'discussion_posts' : 'discussion_pages'}/${courseId}`
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const titleRef = useRef(null)
  const [courseInfo, setCourseInfo] = useState(null)
  const [courseError, setCourseError] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [titleError, setTitleError] = useState('')

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setCourseInfo(null)
    setCourseError('')

    async function loadCourse() {
      try {
        const result = await loadDiscussionList({ courseId, baseUrl, signal: controller.signal, loadPosts: false })
        if (!controller.signal.aborted) setCourseInfo(result.courseInfo)
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) {
          expireSession?.()
          navigate('/login', { replace: true })
        } else {
          setCourseError(error.message || 'Could not load this discussion board.')
        }
      }
    }

    void loadCourse()
    return () => controller.abort()
  }, [courseId, expireSession, navigate, reloadVersion])

  function returnToBoard() {
    if (!pendingRef.current) navigate(boardPath)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current || !courseInfo) return
    if (!title.trim()) {
      setTitleError('Your post needs a title.')
      titleRef.current?.focus()
      return
    }
    setTitleError('')
    pendingRef.current = true
    setSubmitting(true)
    setRequestError('')

    try {
      await createDiscussionPost({ courseId, title, body, baseUrl })
      if (mountedRef.current) {
        navigate(boardPath, { replace: true, state: { postCreation: { courseId: Number(courseId) } } })
      }
    } catch (error) {
      if (!mountedRef.current) return
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else {
        setRequestError(error.message || 'Could not create your post. Please try again.')
      }
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setSubmitting(false)
    }
  }

  return (
    <PageLayout className="discussion-post-creation bg-[#f8f7fc]!">
      <div className="w-full min-w-0">
        <header className="mb-section">
          <button type="button" onClick={returnToBoard} disabled={submitting} aria-label="Back to discussion" className={`mb-field inline-flex min-h-[40px] max-w-full cursor-pointer items-center gap-3 rounded-sm px-control-x py-control-y text-label leading-snug text-[#6246c5] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>
            <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            <span>Discuss</span>
          </button>
          <div>
            <h1 className="m-0 text-page leading-snug font-bold tracking-normal text-[#111]">New Post</h1>
            {courseInfo ? (
              <p className="mt-content text-secondary leading-relaxed wrap-anywhere text-[#666]"><UserText>{courseInfo.code}</UserText> — <UserText>{courseInfo.name}</UserText></p>
            ) : !courseError ? (
              <p role="status" className="mt-content text-secondary text-[#666]">Loading course details…</p>
            ) : null}
          </div>
        </header>

        {courseError && (
          <div role="alert" className="mb-field rounded-lg bg-red-50 p-content text-secondary leading-relaxed text-red-800">
            <p>{courseError}</p>
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`mt-content min-h-[40px] max-w-full cursor-pointer rounded-sm px-control-x py-control-y text-label font-semibold underline ${focusClass}`}>Try again</button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate aria-label="Create discussion post" aria-busy={submitting} className="rounded-[16px] border border-[#e7e5ee] bg-white p-card">
          <fieldset disabled={submitting} className="m-0 min-w-0 border-0 p-0">
            <legend className="sr-only">Post details</legend>
            <label htmlFor="discussion-post-title" className={labelClass}>TITLE</label>
            <input ref={titleRef} id="discussion-post-title" name="title" type="text" required value={title} onChange={(event) => { setTitle([...event.target.value].slice(0, POST_CREATION_LIMITS.title).join('')); setTitleError('') }} placeholder="Enter a title for the post" aria-invalid={titleError ? true : undefined} aria-describedby={titleError ? 'discussion-post-title-error' : undefined} className={`${fieldClass} aria-invalid:border-red-500`} />
            {titleError && <p id="discussion-post-title-error" role="alert" className="mt-content text-secondary leading-relaxed text-red-700">{titleError}</p>}

            <div className="mt-field">
              <label htmlFor="discussion-post-body" className={labelClass}>BODY <span className="font-normal">(Optional)</span></label>
              <textarea id="discussion-post-body" name="body" rows={5} value={body} onChange={(event) => setBody([...event.target.value].slice(0, POST_CREATION_LIMITS.body).join(''))} placeholder="What would you like to say?" className={`${fieldClass} min-h-[160px] resize-y min-[701px]:min-h-[clamp(160px,25vh,280px)]`} />
            </div>
          </fieldset>

          {requestError && <p role="alert" className="mt-field rounded-md bg-red-50 p-content text-secondary leading-relaxed wrap-anywhere text-red-800">{requestError}</p>}
          <div className="mt-section flex flex-wrap items-center justify-between gap-content">
            <button type="button" onClick={returnToBoard} disabled={submitting} className={`min-h-[40px] cursor-pointer rounded-[7px] px-control-x py-control-y text-label text-[#555] hover:bg-[#eeeaff] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>Cancel</button>
            <button type="submit" disabled={submitting || !courseInfo} className={`min-h-[40px] min-w-[84px] cursor-pointer rounded-[8px] bg-[#6047b7] px-control-x py-control-y text-label font-normal text-white hover:bg-[#5037ad] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>{submitting ? 'Posting…' : 'Post'}</button>
          </div>
          {submitting && <p role="status" className="mt-content text-secondary leading-relaxed text-[#555]">Creating your post…</p>}
        </form>
      </div>
    </PageLayout>
  )
}
