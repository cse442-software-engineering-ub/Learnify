import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import { registerCourse } from '../../join-course/registerCourse'
import {
  DISCUSSION_PAGES_EMPTY_MESSAGE,
  DISCUSSION_PAGES_LOAD_ERROR,
  INITIAL_DISCUSSION_PAGE_COUNT,
  loadDiscussionPages,
} from './discussion-pages'

const defaultApiUrl = `${import.meta.env.BASE_URL}api/get_enrolled_courses.php`
const courseLinkClass = 'flex min-h-[28px] min-w-0 items-center justify-center rounded-[5px] bg-white px-[4px] py-[4px] text-center text-[8px] leading-relaxed wrap-break-word text-[#6047c3] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]'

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

    if (!/^\\d{1,10}$/.test(code) || Number(code) > 2147483647) {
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
      className="m-auto max-h-[calc(100svh_-_32px)] w-[640px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-[18px] border-2 border-[#222] bg-[#d9d9d9] p-0 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        if (!submitting) closeDialog()
      }}
    >
      <div className="relative p-5 pt-12 min-[701px]:p-8 min-[701px]:pt-12">
        <button
          type="button"
          onClick={closeDialog}
          disabled={submitting}
          aria-label="Close join course popup"
          className="absolute top-2 right-3 cursor-pointer text-[24px] text-[#444]"
        >
          ×
        </button>

        {registeredCourseId !== null ? (
          <div role="status">
            <h2 id={`${id}-title`} className="text-[22px] font-bold">
              Registration Successful
            </h2>
            <p className="mt-4">
              You have successfully joined the course.
            </p>
            <button
              type="button"
              onClick={finishRegistration}
              className="mt-6 min-h-[56px] w-full cursor-pointer rounded-xl bg-[#6047b7] px-4 py-3 font-semibold text-white"
            >
              OK — Open Discussion Page
            </button>
          </div>
        ) : (
          <>
            <h2 id={`${id}-title`} className="text-[22px] font-bold">
              Join a Course
            </h2>
            <p className="mt-3 text-[14px]">
              Enter the numeric registration code from your course invitation.
            </p>
            <form onSubmit={handleSubmit} className="mt-6">
              <label htmlFor={`${id}-code`} className="mb-2 block font-bold">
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
                className="block min-h-[58px] w-full rounded-xl border-2 border-[#292341] bg-white px-4 py-3 text-[22px] text-black"
              />
              <button
                type="submit"
                disabled={submitting}
                className="mt-6 min-h-[56px] w-full cursor-pointer rounded-xl bg-[#6047b7] px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Registering...' : 'Register for Course'}
              </button>
              {message && (
                <p role="alert" className="mt-3 text-[14px] text-red-700">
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
  const isCheckingAuth = Boolean(auth?.isCheckingAuth)
  const canCreate = !isCheckingAuth && user?.role === 'Professor'
  const canJoin = !isCheckingAuth && user?.role === 'Student'
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const visibleCourses = fullPage || isExpanded ? courses : courses.slice(0, INITIAL_DISCUSSION_PAGE_COUNT)
  const Heading = fullPage ? 'h1' : 'h2'

  return (
    <section aria-labelledby={headingId} className={fullPage ? 'min-w-0' : 'min-w-0 rounded-[8px] bg-white p-0 min-[701px]:bg-[#f7f5ff] min-[701px]:p-[13px]'}>
      <div className={fullPage ? 'flex flex-wrap items-center justify-between gap-3' : 'block'}>
        <Heading id={headingId} className={fullPage ? 'm-0 text-[26px] leading-snug font-bold tracking-normal text-inherit' : 'm-0 text-[13px] text-inherit min-[701px]:text-[16px]'}>Discussion Boards</Heading>
        {fullPage && canCreate && (
          <Link
            to="/discussion/create"
            className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-[#6047b7] px-2.5 py-1 text-[12px] leading-tight font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
          >
            <span aria-hidden="true" className="text-[16px] leading-none">+</span>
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
            className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#684dc9] bg-white px-2.5 py-1 text-[12px] leading-tight font-semibold text-[#6047c3] hover:bg-[#f7f5ff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
          >
            <span aria-hidden="true" className="text-[16px] leading-none">+</span>
            Join a Course
          </button>
        )}
      </div>
      <p className={fullPage ? 'mt-2 mb-6 text-[13px] leading-relaxed text-[#777]' : 'm-0 mt-[4px] mb-[12px] text-[8px] text-[#777]'}>{fullPage ? 'Choose a course to open its discussion board.' : 'Your courses, close at hand.'}</p>

      {error && <p role="alert" className={`mb-3 text-red-700 ${fullPage ? 'text-[13px]' : 'text-[11px]'}`}>{error}</p>}

      {isLoading ? (
        <p role="status" className={`text-[#666] ${fullPage ? 'text-[13px]' : 'text-[11px]'}`}>Loading discussion pages…</p>
      ) : courses.length === 0 ? (
        <p className={`leading-relaxed text-[#666] ${fullPage ? 'text-[13px]' : 'text-[11px]'}`}>{canCreate ? 'No discussion pages are available yet.' : DISCUSSION_PAGES_EMPTY_MESSAGE}</p>
      ) : (
        <>
          <div id={coursesId} className={fullPage ? 'grid gap-3 min-[701px]:grid-cols-2' : 'grid grid-cols-2 gap-[8px]'}>
            {visibleCourses.map((course) => (
              <Link key={course.course_id} to={`/discussion_pages/${course.course_id}`} className={fullPage ? 'flex min-h-[64px] min-w-0 items-center rounded-lg border border-[#ddd8fa] bg-[#f7f5ff] p-4 text-[15px] leading-relaxed font-medium wrap-anywhere text-[#6047c3] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]' : courseLinkClass}>
                {course.code}
              </Link>
            ))}
          </div>

          {!fullPage && !isExpanded && courses.length > INITIAL_DISCUSSION_PAGE_COUNT && (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={coursesId}
              onClick={onExpand}
              className="mt-[12px] min-h-[27px] w-full rounded-[5px] border border-[#ddd8fa] bg-white px-2 py-1 text-[8px] text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]"
            >
              View More
            </button>
          )}
        </>
      )}
      {fullPage && canJoin && isJoinOpen && <JoinCourseDialog id={joinDialogId} onClose={() => setIsJoinOpen(false)} />}
    </section>
  )
}

function DiscussionPages({ apiUrl = defaultApiUrl, fullPage = false }) {
  const [state, setState] = useState({ courses: [], isLoading: true, error: null, isExpanded: false })
  const expireSession = useAuth()?.expireSession

  useEffect(() => {
    const controller = new AbortController()
    setState({ courses: [], isLoading: true, error: null, isExpanded: false })

    async function fetchCourses() {
      try {
        const result = await loadDiscussionPages({ apiUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ ...result, isLoading: false, isExpanded: false })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 && expireSession) {
            expireSession()
            return
          }
          setState({ courses: [], isLoading: false, error: DISCUSSION_PAGES_LOAD_ERROR, isExpanded: false })
        }
      }
    }

    void fetchCourses()
    return () => controller.abort()
  }, [apiUrl, expireSession])

  return <DiscussionPagesSection {...state} fullPage={fullPage} onExpand={() => setState((previous) => ({ ...previous, isExpanded: true }))} />
}

export default DiscussionPages
