import { backButtonClass } from '../../../components/navigation/backButtonStyle'
import UserText from '../../../components/UserText'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import ShareCourseInviteDialog from './ShareCourseInviteDialog'
import {
  addCourseStudent,
  deleteDiscussionPage,
  loadCourseSettings,
  regenerateCourseInvite,
  removeCourseStudent,
  updateCourseInfo,
  validateCourseField,
  validateCourseStudent,
} from './discussion-settings-api'

const baseUrl = import.meta.env.BASE_URL
const controlClass = 'inline-flex min-h-[40px] max-w-full cursor-pointer items-center justify-center rounded-md border leading-snug font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60'
const buttonClass = `${controlClass} border-[#d3cbea] bg-white px-control-x py-control-y text-label text-[#6047b7] hover:bg-[#f3efff] focus-visible:outline-[#6047b7]`
const primaryClass = `${controlClass} border-transparent bg-[#6047b7] px-control-x py-control-y text-label text-white hover:bg-[#5037ad] focus-visible:outline-[#6047b7]`
const dangerClass = `${controlClass} border-red-700 bg-red-700 px-control-x py-control-y text-label text-white hover:bg-red-800 focus-visible:outline-red-700`
const compactButtonClass = `${controlClass} border-[#d3cbea] bg-white px-control-x py-control-y text-label text-[#6047b7] hover:bg-[#f3efff] focus-visible:outline-[#6047b7]`
const inputClass = 'block min-h-[40px] w-full min-w-0 rounded-md border border-[#b8b4c4] bg-white px-control-x py-control-y text-body leading-snug text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6047b7] aria-invalid:border-red-700 aria-invalid:bg-red-50'
const emptyStudent = { first_name: '', last_name: '', email: '' }
const initialState = { courseInfo: null, roster: [], rosterError: null, error: null, isLoading: true }
const fieldLabels = { code: 'Course code', name: 'Course name', description: 'Discussion board description (optional)' }
const dialogFieldLabels = { ...fieldLabels, description: 'Discussion board description' }
const fieldLimits = { code: 10, name: 45, description: 100 }

function SettingsDialog({ action, busy, error, onClose, onConfirm }) {
  const id = useId()
  const dialogRef = useRef(null)
  const [value, setValue] = useState(action.value ?? '')
  const [validationError, setValidationError] = useState(null)
  const isEdit = action.type === 'edit'
  const messages = {
    remove: "Are you sure you'd like to delete this student from your roster?",
    regenerate: "Are you sure you'd like to regenerate this student's invite code?",
    deleteCourse: 'Are you sure you want to delete the course?',
  }
  const labels = { remove: 'Delete', regenerate: 'Regenerate', deleteCourse: 'Delete' }

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    dialog.querySelector(isEdit ? 'input, textarea' : '[data-cancel]').focus()
    return () => { if (dialog.open) dialog.close() }
  }, [isEdit])

  function dismiss() {
    if (!busy) onClose()
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={!isEdit ? `${id}-description` : undefined}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[480px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#aaa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); dismiss() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss()
      }}>
      <h2 id={`${id}-title`} className="m-0 text-section leading-snug font-bold tracking-normal text-inherit">
        {isEdit ? `Modify ${dialogFieldLabels[action.field].toLowerCase()}` : messages[action.type]}
      </h2>
      {!isEdit && <p id={`${id}-description`} className="mt-content text-secondary leading-relaxed wrap-anywhere text-[#666]">
        <UserText>{action.type === 'deleteCourse' ? 'This permanently deletes the course and its discussion board. This action cannot be undone.' : `${action.student.first_name} ${action.student.last_name ?? ''} · ${action.student.email}`}</UserText>
      </p>}
      <form onSubmit={(event) => {
        event.preventDefault()
        const nextError = isEdit ? validateCourseField(action.field, value) : null
        setValidationError(nextError)
        if (!nextError && !busy) onConfirm(value)
      }}>
        {isEdit && <div className="mt-field">
          <label htmlFor={`${id}-value`} className="mb-3 block text-label font-semibold">{dialogFieldLabels[action.field]}</label>
          {action.field === 'description' ? (
            <textarea id={`${id}-value`} rows={4} maxLength={fieldLimits[action.field]} value={value} disabled={busy}
              onChange={(event) => { setValue(event.target.value); setValidationError(null) }} className={inputClass} aria-invalid={Boolean(validationError)} aria-describedby={validationError || error ? `${id}-error` : undefined} />
          ) : (
            <input id={`${id}-value`} maxLength={fieldLimits[action.field]} value={value} disabled={busy}
              onChange={(event) => { setValue(event.target.value); setValidationError(null) }} className={inputClass} aria-invalid={Boolean(validationError)} aria-describedby={validationError || error ? `${id}-error` : undefined} />
          )}
        </div>}
        {isEdit && (
          <p className="mt-2 text-right text-secondary text-[#777]">
            {[...value].length}/{fieldLimits[action.field]} characters
          </p>
        )}

        {(validationError || error) && <p id={`${id}-error`} role="alert" className="mt-content text-secondary leading-relaxed text-red-800">{validationError ? `Error: ${validationError}` : error}</p>}
        <div className="mt-section flex flex-wrap justify-end gap-content">
          <button type="button" data-cancel onClick={dismiss} disabled={busy} className={buttonClass}>Cancel</button>
          <button type="submit" disabled={busy} className={action.type === 'deleteCourse' || action.type === 'remove' ? dangerClass : primaryClass}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : labels[action.type]}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function RosterCell({ label, children, className = '' }) {
  return <td className={`min-w-0 align-top min-[1101px]:border-t min-[1101px]:border-[#e5e1ed] min-[1101px]:px-control-x min-[1101px]:py-field ${className}`}>
    <span aria-hidden="true" className="mb-3 block text-label font-semibold uppercase tracking-wide text-[#6a6475] min-[1101px]:hidden">{label}</span>
    {children}
  </td>
}

export default function DiscussionSettings() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const { user, expireSession } = useAuth() ?? {}
  const [state, setState] = useState(initialState)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [student, setStudent] = useState(emptyStudent)
  const [studentErrors, setStudentErrors] = useState({})
  const [action, setAction] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [sharingInvite, setSharingInvite] = useState(false)
  const actionRequestRef = useRef(null)
  const formId = useId()
  const userId = user?.user_id
  const role = user?.role
  const postListPath = `/discussion_pages/${courseId}`

  useEffect(() => {
    const controller = new AbortController()
    setState(initialState)
    if (!userId) return () => controller.abort()
    if (role !== 'Professor' && role !== 'Admin') {
      navigate(postListPath, { replace: true })
      return () => controller.abort()
    }
    async function load() {
      try {
        const result = await loadCourseSettings({ courseId, user: { user_id: userId, role }, baseUrl, signal: controller.signal })
        if (!controller.signal.aborted) setState({ ...result, error: null, isLoading: false })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) { expireSession?.(); navigate('/login', { replace: true }) }
        else if (error.status === 403) navigate(postListPath, { replace: true })
        else setState({ ...initialState, isLoading: false, error: error.message })
      }
    }
    void load()
    return () => controller.abort()
  }, [courseId, userId, role, expireSession, navigate, postListPath, reloadVersion])

  useEffect(() => {
    actionRequestRef.current = null
    setAction(null)
    setActionError(null)
    setNotice('')
    setBusy(false)
    setSharingInvite(false)
    setStudent(emptyStudent)
    setStudentErrors({})
    return () => actionRequestRef.current?.abort()
  }, [courseId])

  function openAction(nextAction) {
    setActionError(null)
    setNotice('')
    setAction(nextAction)
  }

  async function runAction(operation, onSuccess, isAdding = false) {
    if (actionRequestRef.current) return
    const controller = new AbortController()
    actionRequestRef.current = controller
    setBusy(true)
    setActionError(null)
    setNotice('')
    try {
      await operation(controller.signal)
      if (!controller.signal.aborted) onSuccess()
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.status === 401) { expireSession?.(); navigate('/login', { replace: true }) }
      else if (action?.type === 'remove' && /^Error: (User not enrolled in course|Name and email do not match records)$/i.test(error.message)) {
        setAction(null)
        setNotice('This student was already removed. The roster has been refreshed.')
        setReloadVersion((version) => version + 1)
      } else if (
        action?.type === 'deleteCourse' &&
        /course does not exist/i.test(error.message)
      ) {
        navigate('/discussion', { replace: true })
      } else if (error.status === 403) navigate(postListPath, { replace: true })
      else {
        setActionError(error.message)
        if (isAdding) {
          // Legacy accounts without user info are identified by email, so flag the email field.
          if (/does not exist|not registered|email|does(?:n['’]t| not) have a name/i.test(error.message)) setStudentErrors({ email: error.message })
          if (/name and email do not match/i.test(error.message)) setStudentErrors({ first_name: error.message, last_name: error.message })
        }
      }
    } finally {
      if (actionRequestRef.current === controller) actionRequestRef.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function confirmAction(value) {
    const options = { courseId, baseUrl }
    void runAction((signal) => {
      if (action.type === 'edit') return updateCourseInfo({ ...options, field: action.field, value, signal })
      if (action.type === 'remove') return removeCourseStudent({ ...options, userId: action.student.user_id, signal })
      if (action.type === 'regenerate') return regenerateCourseInvite({ ...options, userId: action.student.user_id, signal })
      return deleteDiscussionPage({ ...options, signal })
    }, () => {
      if (action.type === 'deleteCourse') {
        navigate('/discussion', {
          replace: true,
          state: { courseDeletion: 'Course deleted successfully' },
        })
        return
      }
      setNotice(action.type === 'edit' ? 'Course information updated.' : action.type === 'remove' ? 'Student removed from the roster.' : 'Invite code regenerated.')
      setAction(null)
      setReloadVersion((version) => version + 1)
    })
  }

  function addStudent(event) {
    event.preventDefault()
    const errors = validateCourseStudent(student)
    setStudentErrors(errors)
    if (Object.keys(errors).length) return
    void runAction((signal) => addCourseStudent({ courseId, student, baseUrl, signal }), () => {
      setStudent(emptyStudent)
      setStudentErrors({})
      setNotice('Student added to the roster.')
      setReloadVersion((version) => version + 1)
    }, true)
  }

  const course = state.courseInfo
  return (
    <PageLayout className="discussion-settings-page">
      <Link to={postListPath} className={`mb-section ${backButtonClass}`}><span aria-hidden="true">←</span>Back to discussion posts</Link>
      <header className="mb-section flex min-w-0 flex-wrap items-start justify-between gap-field">
        <div className="min-w-0">
          <h1 className="m-0 text-page leading-snug font-bold tracking-normal text-inherit">Course Settings</h1>
          {course && <p className="mt-content text-secondary leading-relaxed wrap-anywhere text-[#666]"><UserText>{course.code}</UserText> — <UserText>{course.name}</UserText></p>}
        </div>
        {course && <button type="button" onClick={() => setSharingInvite(true)} disabled={busy} aria-haspopup="dialog" className={`${primaryClass} ml-auto shrink-0 gap-content`}>
          Share Invite
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m8.5 10.5 7-4m-7 7 7 4" />
            <circle cx="6" cy="12" r="3" /><circle cx="18" cy="5" r="3" /><circle cx="18" cy="19" r="3" />
          </svg>
        </button>}
      </header>
      {notice && <p role="status" className="mb-field rounded-md bg-[#f3efff] p-content text-secondary text-[#5037ad]">{notice}</p>}
      {(state.error || (actionError && !action)) && <p role="alert" className="mb-field rounded-md bg-red-50 p-content text-secondary text-red-800">{state.error || actionError}</p>}
      {state.isLoading && <p role="status" className="text-secondary text-[#666]">Loading course settings…</p>}
      {!state.isLoading && !course && <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={buttonClass}>Try again</button>}
      {course && <div className="grid min-w-0 gap-section">
        <section aria-labelledby="course-info-heading" className="min-w-0 rounded-xl border border-[#ded9e9] bg-white p-card">
          <h2 id="course-info-heading" className="m-0 mb-field text-section leading-snug font-bold tracking-normal text-inherit">Course info</h2>
          <dl className="m-0 grid gap-field">
            {Object.entries(fieldLabels).map(([field, label]) => <div key={field} className="flex min-w-0 flex-col items-start justify-between gap-content border-b border-[#eeeaf5] pb-field min-[640px]:flex-row">
              <div className="min-w-0 flex-1"><dt className="mb-3 text-label font-semibold uppercase tracking-wide text-[#777]">{label}</dt><dd className="m-0 text-body leading-relaxed whitespace-pre-wrap wrap-anywhere"><UserText>{course[field] || 'No description yet.'}</UserText></dd></div>
              <button type="button" aria-label={`Modify ${label.toLowerCase()}`} disabled={busy} onClick={() => openAction({ type: 'edit', field, value: course[field] })} className={`${buttonClass} shrink-0`}>Modify</button>
            </div>)}
            <div className="grid min-w-0 grid-cols-1 gap-field min-[640px]:grid-cols-2">
              <div className="min-w-0"><dt className="mb-3 text-label font-semibold uppercase tracking-wide text-[#777]">Professor first name</dt><dd className="m-0 text-body leading-relaxed wrap-anywhere"><UserText>{course.professorFirst || 'Unavailable'}</UserText></dd></div>
              <div className="min-w-0"><dt className="mb-3 text-label font-semibold uppercase tracking-wide text-[#777]">Professor last name</dt><dd className="m-0 text-body leading-relaxed wrap-anywhere"><UserText>{course.professorLast || 'Unavailable'}</UserText></dd></div>
            </div>
          </dl>
          <p className="mt-content text-secondary leading-relaxed text-[#666]">To modify your name, go to your user settings page</p>
        </section>

        <section aria-labelledby="course-roster-heading" className="min-w-0 rounded-xl border border-[#ded9e9] bg-white p-card">
          <div className="mb-field flex flex-wrap items-center justify-between gap-content">
            <h2 id="course-roster-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-inherit">Course roster</h2>
            <span className="text-secondary text-[#777]">{state.roster.length} {state.roster.length === 1 ? 'student' : 'students'}</span>
          </div>
          {state.rosterError && <p role="alert" className="mb-field rounded-md bg-red-50 p-content text-secondary leading-relaxed text-red-800">{state.rosterError}</p>}
          <form id={formId} onSubmit={addStudent}>
            <table className="block w-full table-fixed border-collapse text-left text-body leading-relaxed min-[1101px]:table">
              <caption className="sr-only">Enrolled and pending students, with an empty row to add a student</caption>
              <thead className="sr-only min-[1101px]:not-sr-only min-[1101px]:table-header-group">
                <tr className="bg-[#f3efff] text-[#4e388f]">{['First Name', 'Last Name', 'Email', 'Status', 'Invite code', 'Actions'].map((label, index) => <th key={label} scope="col" className="px-control-x py-control-y text-label font-semibold wrap-anywhere" style={{ width: [15, 15, 24, 12, 18, 16][index] + '%' }}>{label}</th>)}</tr>
              </thead>
              <tbody className="block min-[1101px]:table-row-group">
                {state.roster.map((entry) => <tr key={entry.user_id} className="mb-field grid min-w-0 grid-cols-1 gap-field rounded-lg border border-[#e5e1ed] p-card min-[640px]:grid-cols-2 min-[1101px]:mb-0 min-[1101px]:table-row min-[1101px]:border-0 min-[1101px]:p-0">
                  <RosterCell label="First Name"><span className="whitespace-pre-wrap wrap-anywhere"><UserText>{entry.first_name}</UserText></span></RosterCell>
                  <RosterCell label="Last Name"><span className="whitespace-pre-wrap wrap-anywhere"><UserText>{entry.last_name || '—'}</UserText></span></RosterCell>
                  <RosterCell label="Email" className="col-span-full"><span className="wrap-anywhere"><UserText>{entry.email}</UserText></span></RosterCell>
                  <RosterCell label="Status"><span className={entry.is_enrolled ? 'text-secondary text-green-800' : 'text-secondary text-amber-800'}>{entry.is_enrolled ? 'Enrolled' : 'Pending'}</span></RosterCell>
                  <RosterCell label="Invite code"><span className="block font-mono wrap-anywhere text-[#6047b7]">{entry.invite_code}</span><button type="button" disabled={busy} aria-label={`Regenerate invite code for ${entry.first_name} ${entry.last_name ?? ''}`} onClick={() => openAction({ type: 'regenerate', student: entry })} className={`${compactButtonClass} mt-content w-full`}>Regenerate</button></RosterCell>
                  <RosterCell label="Actions" className="col-span-full"><button type="button" disabled={busy} aria-label={`Delete student ${entry.first_name} ${entry.last_name ?? ''}`} onClick={() => openAction({ type: 'remove', student: entry })} className={`${controlClass} border-red-200 bg-white px-control-x py-control-y text-label text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}>Delete</button></RosterCell>
                </tr>)}
                <tr className="grid min-w-0 grid-cols-1 gap-field rounded-lg border border-[#d3cbea] bg-[#faf8ff] p-card min-[640px]:grid-cols-2 min-[1101px]:table-row min-[1101px]:border-0 min-[1101px]:p-0">
                  {['first_name', 'last_name', 'email'].map((field, index) => <RosterCell key={field} label={['First Name', 'Last Name', 'Email'][index]} className={field === 'email' ? 'col-span-full' : ''}>
                    <label htmlFor={`${formId}-${field}`} className="sr-only">New student {['first name', 'last name', 'email'][index]}</label>
                    <input id={`${formId}-${field}`} name={field} type={field === 'email' ? 'email' : 'text'} required={field !== 'last_name'} maxLength={field === 'email' ? 254 : 50} value={student[field]} disabled={busy}
                      placeholder={['First name', 'Last name', 'Email address'][index]} aria-invalid={Boolean(studentErrors[field])} aria-describedby={studentErrors[field] ? `${formId}-${field}-error` : undefined} className={inputClass}
                      onChange={(event) => { setStudent((previous) => ({ ...previous, [field]: event.target.value })); setStudentErrors((previous) => ({ ...previous, [field]: undefined })); setActionError(null) }} />
                    {studentErrors[field] && <p id={`${formId}-${field}-error`} className="mt-3 text-secondary leading-relaxed wrap-anywhere text-red-800">{studentErrors[field]}</p>}
                  </RosterCell>)}
                  <td colSpan={3} className="col-span-full px-0 pt-content text-secondary text-[#777] min-[1101px]:border-t min-[1101px]:border-[#e5e1ed] min-[1101px]:px-control-x min-[1101px]:py-field">An invite code will be sent after you add the student.</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-section flex flex-wrap justify-end"><button type="submit" disabled={busy} className={primaryClass}>{busy && !action ? 'Adding…' : 'Add student'}</button></div>
          </form>
        </section>

        <section aria-labelledby="course-danger-heading" className="rounded-xl border border-red-200 bg-red-50/40 p-card">
          <h2 id="course-danger-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-red-800">Danger Zone</h2>
          <p className="mt-content mb-field text-secondary leading-relaxed text-[#666]">Deleting this course permanently removes its discussion board. This action cannot be undone.</p>
          <button type="button" disabled={busy} onClick={() => openAction({ type: 'deleteCourse' })} className={dangerClass}>Delete course</button>
        </section>
      </div>}
      {action && <SettingsDialog key={`${action.type}-${action.field ?? action.student?.user_id ?? ''}`} action={action} busy={busy} error={actionError} onClose={() => { setAction(null); setActionError(null) }} onConfirm={confirmAction} />}
      {course && sharingInvite && <ShareCourseInviteDialog key={courseId} courseId={courseId} onClose={() => setSharingInvite(false)} />}
    </PageLayout>
  )
}
