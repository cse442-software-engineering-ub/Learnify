import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { loadDiscussionList } from '../board/discussion-list-api'
import { createDiscussionPost, POST_CREATION_LIMITS } from './discussion-post-creation-api'

const baseUrl = import.meta.env.BASE_URL
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const fieldClass = `block w-full min-w-0 rounded-[7px] border border-[#e7e5ee] bg-[#f8f7fc] px-3 py-2.5 text-[14px] leading-relaxed text-[#111] placeholder:text-[#666] disabled:opacity-65 ${focusClass}`
const labelClass = 'mb-1.5 block text-[11px] leading-snug font-semibold text-[#555]'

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
    <PageLayout className="discussion-post-creation bg-[#f8f7fc]!" mainClassName="min-[701px]:max-w-none!">
      <div className="w-full min-w-0">
        <header className="mb-5">
          <button type="button" onClick={returnToBoard} disabled={submitting} aria-label="Back to discussion" className={`mb-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm text-[13px] leading-none text-[#6246c5] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>
            <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            <span>Discuss</span>
          </button>
          <div>
            <h1 className="m-0 text-[24px] leading-[44px] font-bold tracking-normal text-[#111] min-[701px]:text-[30px]">New Post</h1>
            {courseInfo ? (
              <p className="mt-1 text-[12px] leading-relaxed wrap-anywhere text-[#666]">{courseInfo.code} — {courseInfo.name}</p>
            ) : !courseError ? (
              <p role="status" className="mt-1 text-[12px] text-[#666]">Loading course details…</p>
            ) : null}
          </div>
        </header>

        {courseError && (
          <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-[13px] leading-relaxed text-red-800">
            <p>{courseError}</p>
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`mt-2 min-h-[44px] cursor-pointer rounded-sm font-semibold underline ${focusClass}`}>Try again</button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate aria-label="Create discussion post" aria-busy={submitting} className="rounded-[16px] border border-[#e7e5ee] bg-white p-4 min-[701px]:p-6">
          <fieldset disabled={submitting} className="m-0 min-w-0 border-0 p-0">
            <legend className="sr-only">Post details</legend>
            <label htmlFor="discussion-post-title" className={labelClass}>TITLE</label>
            <input ref={titleRef} id="discussion-post-title" name="title" type="text" required maxLength={POST_CREATION_LIMITS.title} value={title} onChange={(event) => { setTitle(event.target.value.slice(0, POST_CREATION_LIMITS.title)); setTitleError('') }} placeholder="Enter a title for the post" aria-invalid={titleError ? true : undefined} aria-describedby={titleError ? 'discussion-post-title-error' : undefined} className={`${fieldClass} aria-invalid:border-red-500`} />
            {titleError && <p id="discussion-post-title-error" role="alert" className="mt-1 text-[12px] leading-relaxed text-red-700">{titleError}</p>}

            <div className="mt-5">
              <label htmlFor="discussion-post-body" className={labelClass}>BODY <span className="font-normal">(Optional)</span></label>
              <textarea id="discussion-post-body" name="body" rows={5} maxLength={POST_CREATION_LIMITS.body} value={body} onChange={(event) => setBody(event.target.value.slice(0, POST_CREATION_LIMITS.body))} placeholder="What would you like to say?" className={`${fieldClass} min-h-[145px] resize-y min-[701px]:min-h-[clamp(200px,30vh,360px)]`} />
            </div>
          </fieldset>

          {requestError && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-[13px] leading-relaxed wrap-anywhere text-red-800">{requestError}</p>}
          <div className="mt-5 flex items-center justify-between gap-3">
            <button type="button" onClick={returnToBoard} disabled={submitting} className={`min-h-[44px] cursor-pointer rounded-[7px] px-3 py-2 text-[14px] text-[#555] hover:bg-[#eeeaff] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>Cancel</button>
            <button type="submit" disabled={submitting || !courseInfo} className={`min-h-[44px] min-w-[84px] cursor-pointer rounded-[8px] bg-[#6047b7] px-5 py-2 text-[14px] font-normal text-white hover:bg-[#5037ad] disabled:cursor-wait disabled:opacity-65 ${focusClass}`}>{submitting ? 'Posting…' : 'Post'}</button>
          </div>
          {submitting && <p role="status" className="mt-3 text-[12px] leading-relaxed text-[#555]">Creating your post…</p>}
        </form>
      </div>
    </PageLayout>
  )
}
