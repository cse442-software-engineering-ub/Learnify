import { backButtonClass } from '../../../components/navigation/backButtonStyle'
import UserText from '../../../components/UserText'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import {
  DISCUSSION_EMPTY_MESSAGE,
  deleteDiscussionPost,
  leaveCourse,
  formatDiscussionDate,
  loadDiscussionList,
} from './discussion-list-api'

const baseUrl = import.meta.env.BASE_URL
const controlClass = 'inline-flex min-h-[40px] max-w-full text-center cursor-pointer items-center justify-center rounded-md border px-control-x py-control-y text-label no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const buttonClass = `${controlClass} border-[#ddd8fa] bg-white text-[#6246c5] hover:bg-[#eeeaff]`
const newPostClass = `${controlClass} border-[#6246c5] bg-[#6246c5] text-white hover:bg-[#5037ad]`
const initialState = { courseInfo: null, posts: [], failedCount: 0, error: null, postsError: null, postsAvailable: false, isLoading: true }

export default function DiscussionList() {
  const { courseId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const auth = useAuth()
  const user = auth?.user
  const expireSession = auth?.expireSession
  const [state, setState] = useState(initialState)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [deletingPostId, setDeletingPostId] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [showLeaveDialog, setShowLeaveDialog] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState(null)
  const leaveDialogRef = useRef(null)

  useLayoutEffect(() => {
    if (!showLeaveDialog) return

    const dialog = leaveDialogRef.current
    dialog.showModal()
    dialog.querySelector('[data-cancel]').focus()

    return () => {
      if (dialog.open) dialog.close()
    }
  }, [showLeaveDialog])
  const creation = location.state?.courseCreation
  const courseCreation = creation && Number(creation.courseId) === Number(courseId) ? creation : null
  const registrationSuccesses = Array.isArray(courseCreation?.successes) ? courseCreation.successes : []
  const registrationFailures = Array.isArray(courseCreation?.failures) ? courseCreation.failures : []
  const registeredCount = Number.isSafeInteger(courseCreation?.registeredCount) && courseCreation.registeredCount >= 0 ? courseCreation.registeredCount : 0
  const postCreated = Number(location.state?.postCreation?.courseId) === Number(courseId)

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

  const isStaff = Boolean(!auth?.isCheckingAuth && user && state.courseInfo && (
    user.role === 'Admin' || Number(user.user_id) === Number(state.courseInfo.professorId)
  ))

  const isCourseProfessor = Boolean(
    user && state.courseInfo &&
    Number(user.user_id) === Number(state.courseInfo.professorId)
  )

  async function handleLeaveCourse() {
    if (isLeaving || isCourseProfessor) return

    setIsLeaving(true)
    setLeaveError(null)

    try {
      await leaveCourse({ courseId, baseUrl })
      navigate('/discussion', {
        replace: true,
        state: { courseLeft: 'Course left successfully' },
      })
    } catch (error) {
      if (error.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
      } else if (
        /user is not (?:a )?(?:member of|enrolled in) (?:the )?course/i.test(error.message)
      ) {
        navigate('/discussion', { replace: true })
      } else {
        setLeaveError(error.message)
      }
    } finally {
      setIsLeaving(false)
    }
  }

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
      <Link to="/discussion" className={`mb-section ${backButtonClass}`}>
        <span aria-hidden="true">←</span>
        Back to Discussion Boards
      </Link>
      {postCreated && <p role="status" className="mb-section rounded-lg bg-[#eeeaff] p-content text-secondary text-[#5037ad]">Post created successfully.</p>}
      {courseCreation && (
        <div className="mb-section rounded-lg bg-[#6047b7] p-card text-secondary leading-relaxed text-white shadow-sm">
          <p role="status" className="m-0 font-semibold">Course created successfully.</p>
          {registeredCount > 0 && <p className="mt-3">{registeredCount} {registeredCount === 1 ? 'student was' : 'students were'} registered successfully.</p>}
          {registrationSuccesses.length > 0 && (
            <ul aria-label="Successfully registered students" className="mt-content list-disc space-y-3 pl-6">
              {registrationSuccesses.map((student, index) => (
                <li key={`${student.email}-${index}`} className="wrap-anywhere">
                  <UserText>{student.name || student.email || 'Student'}</UserText><UserText>{student.name && student.email ? ` (${student.email})` : ''}</UserText>
                </li>
              ))}
            </ul>
          )}
          {registrationFailures.length > 0 && (
            <div role="alert" className="mt-content rounded-md border border-red-200 bg-red-50 p-content text-red-800">
              <p className="m-0 font-semibold">{registrationFailures.length} {registrationFailures.length === 1 ? 'student could' : 'students could'} not be registered:</p>
              <ul className="mt-content list-disc space-y-3 pl-6">
                {registrationFailures.map((failure, index) => (
                  <li key={`${failure.email}-${index}`} className="wrap-anywhere">
                    {failure.name || failure.email || 'Student'}{failure.name && failure.email ? ` (${failure.email})` : ''}: {failure.error || 'Registration failed.'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {(state.error || actionError || location.state?.discussionPostError) && (
        <p role="alert" className="mb-section rounded-md bg-red-50 p-content text-secondary text-red-800">
          {state.error || actionError || location.state?.discussionPostError}
        </p>
      )}
      {state.postsError && <p role="alert" className="mb-section rounded-md bg-red-50 p-content text-secondary text-red-800">{state.postsError}</p>}
      {state.failedCount > 0 && <p role="alert" className="mb-section rounded-md bg-red-50 p-content text-secondary text-red-800">Error: {state.failedCount} {state.failedCount === 1 ? 'post' : 'posts'} failed to load</p>}

      <header className="mb-section flex min-w-0 flex-wrap items-start justify-between gap-field">
        {state.courseInfo && (
          <div className="min-w-0 flex-[1_1_260px]">
            <h1 className="m-0 text-page leading-snug font-bold tracking-normal wrap-anywhere text-[#111]">
              <UserText>{state.courseInfo.code}</UserText> — <UserText>{state.courseInfo.name}</UserText>
            </h1>
            {state.courseInfo.description.trim() && <p className="mt-content text-body leading-relaxed wrap-anywhere text-[#666]"><UserText>{state.courseInfo.description}</UserText></p>}
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-content">
          {isStaff && <Link to={`/discussion_pages/${courseId}/settings.html`} className={buttonClass}>Settings</Link>}
          <div className="flex flex-wrap items-center gap-content">
            {state.courseInfo && user && !isCourseProfessor && (
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                    setLeaveError(null)
                    setShowLeaveDialog(true)
                  }}
              >
                Leave Course
              </button>
            )}
            {state.courseInfo && !state.error && <Link to={`/discussion_pages/${courseId}/create_post.html`} className={newPostClass}>New Post</Link>}
          </div>
        </div>
      </header>

      {showLeaveDialog && (
        <dialog
          ref={leaveDialogRef}
          aria-labelledby="leave-course-title"
          aria-describedby="leave-course-description"
          className="m-auto max-h-[calc(100svh_-_32px)] w-[480px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#aaa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40"
          onCancel={(event) => {
            event.preventDefault()
            if (!isLeaving) setShowLeaveDialog(false)
          }}
        >
          <h2
            id="leave-course-title"
            className="m-0 text-section leading-snug font-bold tracking-normal text-inherit"
          >
            Are you sure you want to leave this course?
          </h2>

          <p
            id="leave-course-description"
            className="mt-content text-secondary leading-relaxed wrap-anywhere text-[#666]"
          >
            If you change your mind, you can contact your professor for a new invite link.
          </p>

          {leaveError && (
            <p role="alert" className="mt-content text-secondary leading-relaxed text-red-800">
              {leaveError}
            </p>
          )}

          <div className="mt-section flex flex-wrap justify-end gap-content">
            <button
              type="button"
              data-cancel
              disabled={isLeaving}
              className={buttonClass}
              onClick={() => {
                setShowLeaveDialog(false)
                setLeaveError(null)
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isLeaving}
              onClick={() => void handleLeaveCourse()}
              className={`${controlClass} border-red-700 bg-red-700 text-white hover:bg-red-800 disabled:cursor-wait disabled:opacity-60`}
            >
              {isLeaving ? 'Leaving…' : 'Leave'}
            </button>
          </div>
        </dialog>
      )}

      {state.isLoading ? (
        <p role="status" className="text-secondary text-[#666]">Loading course details…</p>
      ) : !state.error && !state.postsError && !state.postsAvailable ? (
        <p className="rounded-lg border border-[#ddd] bg-[#faf9ff] px-card py-section text-center text-secondary leading-relaxed text-[#666]">{DISCUSSION_EMPTY_MESSAGE}</p>
      ) : !state.error && !state.postsError ? (
        <section aria-label="Discussion posts">
          <div className="mb-field flex flex-wrap items-center justify-between gap-content">
            <p className="m-0 text-secondary font-semibold">{state.posts.length} {state.posts.length === 1 ? 'post' : 'posts'}</p>
          </div>
          {state.posts.length === 0 && state.failedCount === 0 ? (
            <p className="rounded-lg border border-[#ddd] bg-[#faf9ff] px-card py-section text-center text-secondary leading-relaxed text-[#666]">{DISCUSSION_EMPTY_MESSAGE}</p>
          ) : (
            <div className="grid gap-field">
              {state.posts.map((post) => (
                <article key={post.post_id} className="relative flex min-w-0 flex-wrap items-start justify-between gap-content rounded-lg border border-[#ddd] bg-white p-card transition-colors hover:border-[#c4b5fd] hover:bg-[#faf9ff] focus-within:border-[#6246c5]">
                  <Link to={`/discussion_posts/${courseId}/${post.post_id}`} className="min-w-0 flex-[1_1_200px] text-inherit no-underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">
                    <h2 className="m-0 text-body leading-relaxed font-semibold tracking-normal wrap-anywhere text-[#6246c5]"><UserText>{post.title}</UserText></h2>
                    <p className="mt-content text-secondary leading-relaxed wrap-anywhere text-[#666]">
                      By <UserText>{post.authorName}</UserText> | Date posted: {formatDiscussionDate(post.created_at)} | Replies: {post.no_replies}
                    </p>
                  </Link>
                  {(user?.user_id != null && Number(user.user_id) === Number(post.user_id)) && (
                    <button
                      type="button"
                      aria-label={`Delete post: ${post.title}`}
                      disabled={deletingPostId !== null}
                      onClick={() => void handleDelete(post.post_id)}
                      className="relative z-10 min-h-[40px] max-w-full cursor-pointer rounded-md border border-red-200 px-control-x py-control-y text-label text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60"
                    >
                      {deletingPostId === post.post_id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </PageLayout>
  )
}
