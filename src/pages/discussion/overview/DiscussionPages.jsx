import UserText from '../../../components/UserText'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import { registerCourse } from '../../join-course/registerCourse'
import {
  checkSharedInvite,
  clearPendingSharedInvite,
  getPendingSharedInvite,
  getSavedInviteError,
  INVALID_INVITE_ERROR,
  JOINING_COURSE_MESSAGE,
  joinSharedInvite,
  saveInviteError,
} from '../../join-course/course-invite-acceptance'
import {
  DISCUSSION_PAGES_EMPTY_MESSAGE,
  DISCUSSION_PAGES_LOAD_ERROR,
  INITIAL_DISCUSSION_PAGE_COUNT,
  loadDiscussionPages,
} from './discussion-pages'

const defaultApiUrl = `${import.meta.env.BASE_URL}api/get_enrolled_courses.php`
const courseLinkClass = 'flex min-h-[40px] min-w-0 items-center justify-center rounded-[5px] bg-white px-control-x py-control-y text-center text-label leading-relaxed wrap-anywhere text-[#6047c3] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]'

function JoinCourseDialog({ id, onClose }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const [registrationCode, setRegistrationCode] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [registeredCourseId, setRegisteredCourseId] = useState(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    inputRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  function closeDialog() {
    dialogRef.current?.close()
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || registeredCourseId !== null) return

    const code = registrationCode.trim()

    if (!/^\d{1,10}$/.test(code) || Number(code) > 2147483647) {
      setMessage('Please enter a valid numeric registration code.')
      return
    }

    setSubmitting(true)
    setMessage('')

    try {
      const data = await registerCourse(code)
      setRegisteredCourseId(data.course_id)
    } catch (error) {
      setMessage(error.message || 'Unable to register for this course.')
    } finally {
      setSubmitting(false)
    }
  }

  function finishRegistration() {
    if (registeredCourseId === null) return
    const courseId = registeredCourseId
    closeDialog()
    navigate(`/discussion_pages/${courseId}`)
  }

  return (
    <dialog
      id={id}
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[640px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-[10px] border border-[#ddd8fa] bg-white p-0 text-[#111] shadow-xl [color-scheme:light] backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        if (!submitting) closeDialog()
      }}
    >
      <div className="relative p-card pt-16">
        <button
          type="button"
          onClick={closeDialog}
          disabled={submitting}
          aria-label="Close join course popup"
          className="absolute top-2 right-2 flex size-[44px] cursor-pointer items-center justify-center rounded-md text-[1.5rem] text-[#444]"
        >
          ×
        </button>

        {registeredCourseId !== null ? (
          <div role="status">
            <h2 id={`${id}-title`} className="text-section font-bold">
              Registration Successful
            </h2>
            <p className="mt-content text-body">
              You have successfully joined the course.
            </p>
            <button
              type="button"
              onClick={finishRegistration}
              className="mt-section min-h-[44px] w-full cursor-pointer rounded-xl bg-[#6047b7] px-control-x py-control-y text-label font-semibold text-white"
            >
              OK — Open Discussion Page
            </button>
          </div>
        ) : (
          <>
            <h2 id={`${id}-title`} className="text-section font-bold">
              Join a Course
            </h2>
            <p className="mt-content text-secondary">
              Enter the numeric registration code from your course invitation.
            </p>
            <form onSubmit={handleSubmit} className="mt-section">
              <label htmlFor={`${id}-code`} className="mb-3 block text-label font-bold">
                Registration Code
              </label>
              <input
                id={`${id}-code`}
                ref={inputRef}
                type="text"
                inputMode="numeric"
                maxLength={10}
                required
                autoComplete="off"
                value={registrationCode}
                onChange={(event) => {
                  setRegistrationCode(event.target.value)
                  setMessage('')
                }}
                disabled={submitting}
                placeholder="e.g. 123456789"
                className="block min-h-[44px] w-full rounded-xl border-2 border-[#292341] bg-white px-control-x py-control-y text-body text-black"
              />
              <button
                type="submit"
                disabled={submitting}
                className="mt-section min-h-[44px] w-full cursor-pointer rounded-xl bg-[#6047b7] px-control-x py-control-y text-label font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Registering...' : 'Register for Course'}
              </button>
              {message && (
                <p role="alert" className="mt-content text-secondary text-red-700">
                  {message}
                </p>
              )}
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}

export function DiscussionPagesSection({
  courses = [],
  isLoading = false,
  error = null,
  isJoining = false,
  inviteError = null,
  onRetryInvite,
  isExpanded = false,
  onExpand,
  fullPage = false,
}) {
  const sectionId = useId()
  const headingId = `${sectionId}-heading`
  const coursesId = `${sectionId}-courses`
  const joinDialogId = `${sectionId}-join-course`
  const auth = useAuth()
  const user = auth?.user
  // Background session checks retain the user; keep their actions and open dialog mounted.
  const canCreate = user?.role === 'Professor'
  const canJoin = user?.role === 'Student'
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const visibleCourses = fullPage || isExpanded ? courses : courses.slice(0, INITIAL_DISCUSSION_PAGE_COUNT)
  const Heading = fullPage ? 'h1' : 'h2'

  return (
    <section aria-labelledby={headingId} className={fullPage ? 'min-w-0' : 'min-w-0 rounded-[12px] bg-[#f7f5ff] p-3 min-[701px]:p-card'}>
      <div className={fullPage ? 'flex flex-wrap items-center justify-between gap-field' : 'block'}>
        <Heading id={headingId} className={fullPage ? 'm-0 text-page leading-snug font-bold tracking-normal wrap-anywhere text-inherit' : 'm-0 text-section leading-snug text-inherit'}>Discussion Boards</Heading>
        {fullPage && canCreate && (
          <Link
            to="/discussion/create"
            className="inline-flex min-h-[40px] max-w-full cursor-pointer items-center justify-center gap-3 rounded-[7px] bg-[#6047b7] px-control-x py-control-y text-label leading-tight font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
          >
            <span aria-hidden="true" className="text-body leading-none">+</span>
            Create Course
          </Link>
        )}
        {fullPage && canJoin && (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isJoinOpen}
            aria-controls={isJoinOpen ? joinDialogId : undefined}
            onClick={() => setIsJoinOpen(true)}
            className="inline-flex min-h-[40px] max-w-full cursor-pointer items-center justify-center gap-3 rounded-[7px] border border-[#684dc9] bg-white px-control-x py-control-y text-label leading-tight font-semibold text-[#6047c3] hover:bg-[#f7f5ff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
          >
            <span aria-hidden="true" className="text-body leading-none">+</span>
            Join a Course
          </button>
        )}
      </div>
      <p className={fullPage ? 'mt-content mb-section text-secondary leading-relaxed text-[#777]' : 'm-0 mt-content mb-field text-secondary text-[#777]'}>{fullPage ? 'Choose a course to open its discussion board.' : 'Your courses, close at hand.'}</p>

      {isJoining ? (
        <p role="status" className="text-secondary text-[#666]">{JOINING_COURSE_MESSAGE}</p>
      ) : isLoading ? (
        <p role="status" className="text-secondary text-[#666]">Loading discussion pages…</p>
      ) : courses.length === 0 ? (
        <p className="text-secondary leading-relaxed text-[#666]">{canCreate ? 'No discussion pages are available yet.' : DISCUSSION_PAGES_EMPTY_MESSAGE}</p>
      ) : (
        <>
          <div id={coursesId} className={fullPage ? 'grid gap-field min-[701px]:grid-cols-2' : 'grid grid-cols-2 gap-1.5 min-[701px]:gap-content'}>
            {visibleCourses.map((course) => (
              <Link key={course.course_id} to={`/discussion_pages/${course.course_id}`} className={fullPage ? 'flex min-h-[48px] min-w-0 items-center rounded-lg border border-[#ddd8fa] bg-[#f7f5ff] p-card text-label leading-relaxed font-medium wrap-anywhere text-[#6047c3] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]' : courseLinkClass}>
                <UserText>{course.code}</UserText>
              </Link>
            ))}
          </div>

          {!fullPage && !isExpanded && courses.length > INITIAL_DISCUSSION_PAGE_COUNT && (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={coursesId}
              onClick={onExpand}
              className="mt-field min-h-[40px] w-full rounded-[5px] border border-[#ddd8fa] bg-white px-control-x py-control-y text-label text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
            >
              View More
            </button>
          )}
        </>
      )}
      {error && <p role="alert" className="mt-content text-secondary text-red-700">{error}</p>}
      {inviteError && (
        <div className="mt-content text-secondary text-red-700">
          <p role="alert">{inviteError}</p>
          {onRetryInvite && <button type="button" onClick={onRetryInvite} className="mt-content min-h-[40px] cursor-pointer rounded-md border border-red-300 px-control-x py-control-y text-label underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-red-700">Try Again</button>}
        </div>
      )}
      {fullPage && canJoin && isJoinOpen && <JoinCourseDialog id={joinDialogId} onClose={() => setIsJoinOpen(false)} />}
    </section>
  )
}

function DiscussionPages({ apiUrl = defaultApiUrl, fullPage = false }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [deletionNotice] = useState(() => location.state?.courseDeletion || '')
  const [leaveNotice] = useState(() => location.state?.courseLeft || '')

  useEffect(() => {
    if (location.state?.courseDeletion || location.state?.courseLeft) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  const [state, setState] = useState(() => ({ courses: [], isLoading: true, error: null, isExpanded: false, isJoining: Boolean(getPendingSharedInvite()), inviteError: null }))
  const [attempt, setAttempt] = useState(0)
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const userId = auth?.user?.user_id

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    const code = getPendingSharedInvite()
    let inviteError = code ? null : getSavedInviteError(userId)
    let validationFailed = false
    setState({ courses: [], isLoading: true, error: null, isExpanded: false, isJoining: Boolean(code), inviteError })

    async function fetchCourses() {
      if (code) {
        saveInviteError(userId, null)
        try {
          const course = await checkSharedInvite({ code, signal: controller.signal })
          if (controller.signal.aborted) return
          if (!course) {
            validationFailed = true
            throw new Error(INVALID_INVITE_ERROR)
          }
          await joinSharedInvite({ code, signal: controller.signal })
          if (controller.signal.aborted) return
          clearPendingSharedInvite(code)
        } catch (error) {
          if (controller.signal.aborted) return
          if (error.status === 401) {
            expireSession?.()
            return
          }
          inviteError = error.message
          // Invalid codes are consumed; connection failures can be retried.
          if (inviteError === INVALID_INVITE_ERROR || error.status === 403) {
            clearPendingSharedInvite(code)
            saveInviteError(userId, inviteError)
          }
        }
        setState((previous) => ({ ...previous, isJoining: false, inviteError: validationFailed ? 'Invite code is invalid' : inviteError }))
      }

      try {
        const result = await loadDiscussionPages({ apiUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ ...result, isLoading: false, isExpanded: false, isJoining: false, inviteError })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 && expireSession) {
            expireSession()
            return
          }
          setState({ courses: [], isLoading: false, error: DISCUSSION_PAGES_LOAD_ERROR, isExpanded: false, isJoining: false, inviteError })
        }
      }
    }

    const retry = () => {
      if (getPendingSharedInvite()) setAttempt((value) => value + 1)
    }
    window.addEventListener('online', retry)
    void fetchCourses()
    return () => {
      controller.abort()
      window.removeEventListener('online', retry)
    }
  }, [apiUrl, expireSession, userId, attempt])

  return (
    <>
      {fullPage && (deletionNotice || leaveNotice) && (
        <p role="status" className="mb-field rounded-md bg-[#f3efff] p-content text-secondary text-[#5037ad]">
          {deletionNotice || leaveNotice}
        </p>
      )}
      <DiscussionPagesSection
        {...state}
        fullPage={fullPage}
        onRetryInvite={state.inviteError && getPendingSharedInvite() ? () => setAttempt((value) => value + 1) : undefined}
        onExpand={() => setState((previous) => ({ ...previous, isExpanded: true }))}
      />
    </>
  )
}

export default DiscussionPages
