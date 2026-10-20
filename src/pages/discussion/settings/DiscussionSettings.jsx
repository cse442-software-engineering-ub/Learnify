import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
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
const controlClass = 'inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-md border leading-snug font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60'
const buttonClass = `${controlClass} border-[#d3cbea] bg-white px-3 py-1.5 text-[12px] text-[#6047b7] hover:bg-[#f3efff] focus-visible:outline-[#6047b7]`
const primaryClass = `${controlClass} border-transparent bg-[#6047b7] px-3 py-1.5 text-[12px] text-white hover:bg-[#5037ad] focus-visible:outline-[#6047b7]`
const dangerClass = `${controlClass} border-red-700 bg-red-700 px-3 py-1.5 text-[12px] text-white hover:bg-red-800 focus-visible:outline-red-700`
const compactButtonClass = `${controlClass} border-[#d3cbea] bg-white px-1 py-1.5 text-[10px] text-[#6047b7] hover:bg-[#f3efff] focus-visible:outline-[#6047b7]`
const inputClass = 'block min-h-[38px] w-full min-w-0 rounded-md border border-[#b8b4c4] bg-white px-2.5 py-2 text-[13px] leading-snug text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6047b7] aria-invalid:border-red-700 aria-invalid:bg-red-50'
const emptyStudent = { first_name: '', last_name: '', email: '' }
const initialState = { courseInfo: null, roster: [], rosterError: null, error: null, isLoading: true }
const fieldLabels = { code: 'Course code', name: 'Course name', description: 'Discussion board description' }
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
      className="m-auto max-h-[calc(100svh_-_32px)] w-[480px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#aaa] bg-white p-6 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); dismiss() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dismiss()
      }}>
      <h2 id={`${id}-title`} className="m-0 text-[19px] leading-snug font-bold tracking-normal text-inherit">
        {isEdit ? `Modify ${fieldLabels[action.field].toLowerCase()}` : messages[action.type]}
      </h2>
      {!isEdit && <p id={`${id}-description`} className="mt-3 text-[13px] leading-relaxed wrap-anywhere text-[#666]">
        {action.type === 'deleteCourse' ? 'This permanently deletes the course and its discussion board. This action cannot be undone.' : `${action.student.first_name} ${action.student.last_name ?? ''} · ${action.student.email}`}
      </p>}
      <form onSubmit={(event) => {
        event.preventDefault()
        const nextError = isEdit ? validateCourseField(action.field, value) : null
        setValidationError(nextError)
        if (!nextError && !busy) onConfirm(value)
      }}>
        {isEdit && <div className="mt-5">
          <label htmlFor={`${id}-value`} className="mb-2 block text-[12px] font-semibold">{fieldLabels[action.field]}</label>
          {action.field === 'description' ? (
            <textarea id={`${id}-value`} rows={4} maxLength={fieldLimits[action.field]} value={value} disabled={busy}
              onChange={(event) => { setValue(event.target.value); setValidationError(null) }} className={inputClass} aria-invalid={Boolean(validationError)} aria-describedby={validationError || error ? `${id}-error` : undefined} />
          ) : (
            <input id={`${id}-value`} required maxLength={fieldLimits[action.field]} value={value} disabled={busy}
              onChange={(event) => { setValue(event.target.value); setValidationError(null) }} className={inputClass} aria-invalid={Boolean(validationError)} aria-describedby={validationError || error ? `${id}-error` : undefined} />
          )}
        </div>}
        {(validationError || error) && <p id={`${id}-error`} role="alert" className="mt-4 text-[13px] leading-relaxed text-red-800">{validationError || error}</p>}
        <div className="mt-6 flex justify-end gap-3">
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
  return <td className={`min-w-0 align-top min-[701px]:border-t min-[701px]:border-[#e5e1ed] min-[701px]:px-3 min-[701px]:py-3 ${className}`}>
    <span aria-hidden="true" className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#6a6475] min-[701px]:hidden">{label}</span>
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
      } else if (error.status === 403) navigate(postListPath, { replace: true })
      else {
        setActionError(error.message)
        if (isAdding) {
          if (/does not exist|not registered|email/i.test(error.message)) setStudentErrors({ email: error.message })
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
      if (action.type === 'deleteCourse') { navigate('/home', { replace: true }); return }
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
      <Link to={postListPath} className={`${buttonClass} mb-5 gap-2`}><span aria-hidden="true">←</span>Back to discussion posts</Link>
      <header className="mb-6 min-w-0">
        <h1 className="m-0 text-[26px] leading-snug font-bold tracking-normal text-inherit">Course Settings</h1>
        {course && <p className="mt-2 text-[16px] leading-relaxed wrap-anywhere text-[#666]">{course.code} — {course.name}</p>}
      </header>
      {notice && <p role="status" className="mb-5 rounded-md bg-[#f3efff] p-3 text-[13px] text-[#5037ad]">{notice}</p>}
      {(state.error || (actionError && !action)) && <p role="alert" className="mb-5 rounded-md bg-red-50 p-3 text-[13px] text-red-800">{state.error || actionError}</p>}
      {state.isLoading && <p role="status" className="text-[13px] text-[#666]">Loading course settings…</p>}
      {!state.isLoading && !course && <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={buttonClass}>Try again</button>}
      {course && <div className="grid min-w-0 gap-6">
        <section aria-labelledby="course-info-heading" className="min-w-0 rounded-xl border border-[#ded9e9] bg-white p-4 min-[701px]:p-5">
          <h2 id="course-info-heading" className="m-0 mb-4 text-[18px] leading-snug font-bold tracking-normal text-inherit">Course info</h2>
          <dl className="m-0 grid gap-4">
            {Object.entries(fieldLabels).map(([field, label]) => <div key={field} className="flex min-w-0 items-start justify-between gap-3 border-b border-[#eeeaf5] pb-4">
              <div className="min-w-0 flex-1"><dt className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#777]">{label}</dt><dd className="m-0 text-[14px] leading-relaxed whitespace-pre-wrap wrap-anywhere">{course[field] || 'No description yet.'}</dd></div>
              <button type="button" aria-label={`Modify ${label.toLowerCase()}`} disabled={busy} onClick={() => openAction({ type: 'edit', field, value: course[field] })} className={`${buttonClass} shrink-0`}>Modify</button>
            </div>)}
            <div className="grid min-w-0 grid-cols-2 gap-4">
              <div className="min-w-0"><dt className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#777]">Professor first name</dt><dd className="m-0 text-[14px] leading-relaxed wrap-anywhere">{course.professorFirst || 'Unavailable'}</dd></div>
              <div className="min-w-0"><dt className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#777]">Professor last name</dt><dd className="m-0 text-[14px] leading-relaxed wrap-anywhere">{course.professorLast || 'Unavailable'}</dd></div>
            </div>
          </dl>
          <p className="mt-3 text-[12px] leading-relaxed text-[#666]">To modify your name, go to your user settings page</p>
        </section>

        <section aria-labelledby="course-roster-heading" className="min-w-0 rounded-xl border border-[#ded9e9] bg-white p-4 min-[701px]:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="course-roster-heading" className="m-0 text-[18px] leading-snug font-bold tracking-normal text-inherit">Course roster</h2>
            <span className="text-[12px] text-[#777]">{state.roster.length} {state.roster.length === 1 ? 'student' : 'students'}</span>
          </div>
          {state.rosterError && <p role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-[13px] leading-relaxed text-red-800">{state.rosterError}</p>}
          <form id={formId} onSubmit={addStudent}>
            <table className="block w-full table-fixed border-collapse text-left text-[12px] leading-relaxed min-[701px]:table">
              <caption className="sr-only">Enrolled and pending students, with an empty row to add a student</caption>
              <thead className="sr-only min-[701px]:not-sr-only min-[701px]:table-header-group">
                <tr className="bg-[#f3efff] text-[#4e388f]">{['First Name', 'Last Name', 'Email', 'Status', 'Invite code', 'Actions'].map((label, index) => <th key={label} scope="col" className="px-3 py-2 font-semibold" style={{ width: [15, 15, 24, 12, 18, 16][index] + '%' }}>{label}</th>)}</tr>
              </thead>
              <tbody className="block min-[701px]:table-row-group">
                {state.roster.map((entry) => <tr key={entry.user_id} className="mb-3 grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-[#e5e1ed] p-3 min-[701px]:mb-0 min-[701px]:table-row min-[701px]:border-0 min-[701px]:p-0">
                  <RosterCell label="First Name"><span className="whitespace-pre-wrap wrap-anywhere">{entry.first_name}</span></RosterCell>
                  <RosterCell label="Last Name"><span className="whitespace-pre-wrap wrap-anywhere">{entry.last_name || '—'}</span></RosterCell>
                  <RosterCell label="Email" className="col-span-2"><span className="wrap-anywhere">{entry.email}</span></RosterCell>
                  <RosterCell label="Status"><span className={entry.is_enrolled ? 'text-green-800' : 'text-amber-800'}>{entry.is_enrolled ? 'Enrolled' : 'Pending'}</span></RosterCell>
                  <RosterCell label="Invite code"><span className="block font-mono wrap-anywhere text-[#6047b7]">{entry.invite_code}</span><button type="button" disabled={busy} aria-label={`Regenerate invite code for ${entry.first_name} ${entry.last_name ?? ''}`} onClick={() => openAction({ type: 'regenerate', student: entry })} className={`${compactButtonClass} mt-2 w-full`}>Regenerate</button></RosterCell>
                  <RosterCell label="Actions" className="col-span-2"><button type="button" disabled={busy} aria-label={`Delete student ${entry.first_name} ${entry.last_name ?? ''}`} onClick={() => openAction({ type: 'remove', student: entry })} className={`${controlClass} border-red-200 bg-white px-3 py-1.5 text-[12px] text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}>Delete</button></RosterCell>
                </tr>)}
                <tr className="grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-[#d3cbea] bg-[#faf8ff] p-3 min-[701px]:table-row min-[701px]:border-0 min-[701px]:p-0">
                  {['first_name', 'last_name', 'email'].map((field, index) => <RosterCell key={field} label={['First Name', 'Last Name', 'Email'][index]} className={field === 'email' ? 'col-span-2' : ''}>
                    <label htmlFor={`${formId}-${field}`} className="sr-only">New student {['first name', 'last name', 'email'][index]}</label>
                    <input id={`${formId}-${field}`} name={field} type={field === 'email' ? 'email' : 'text'} required={field !== 'last_name'} maxLength={field === 'email' ? 254 : 50} value={student[field]} disabled={busy}
                      placeholder={['First name', 'Last name', 'Email address'][index]} aria-invalid={Boolean(studentErrors[field])} aria-describedby={studentErrors[field] ? `${formId}-${field}-error` : undefined} className={inputClass}
                      onChange={(event) => { setStudent((previous) => ({ ...previous, [field]: event.target.value })); setStudentErrors((previous) => ({ ...previous, [field]: undefined })); setActionError(null) }} />
                    {studentErrors[field] && <p id={`${formId}-${field}-error`} className="mt-1 text-[11px] leading-relaxed wrap-anywhere text-red-800">{studentErrors[field]}</p>}
                  </RosterCell>)}
                  <td colSpan={3} className="col-span-2 px-0 pt-1 text-[11px] text-[#777] min-[701px]:border-t min-[701px]:border-[#e5e1ed] min-[701px]:px-3 min-[701px]:py-3">An invite code will be sent after you add the student.</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-4 flex justify-end"><button type="submit" disabled={busy} className={primaryClass}>{busy && !action ? 'Adding…' : 'Add student'}</button></div>
          </form>
        </section>

        <section aria-labelledby="course-danger-heading" className="rounded-xl border border-red-200 bg-red-50/40 p-4 min-[701px]:p-5">
          <h2 id="course-danger-heading" className="m-0 text-[18px] leading-snug font-bold tracking-normal text-red-800">Danger Zone</h2>
          <p className="mt-2 mb-4 text-[13px] leading-relaxed text-[#666]">Deleting this course permanently removes its discussion board. This action cannot be undone.</p>
          <button type="button" disabled={busy} onClick={() => openAction({ type: 'deleteCourse' })} className={dangerClass}>Delete course</button>
        </section>
      </div>}
      {action && <SettingsDialog key={`${action.type}-${action.field ?? action.student?.user_id ?? ''}`} action={action} busy={busy} error={actionError} onClose={() => { setAction(null); setActionError(null) }} onConfirm={confirmAction} />}
    </PageLayout>
  )
}
