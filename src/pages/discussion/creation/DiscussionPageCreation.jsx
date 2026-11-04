import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import {
  createDiscussionCourse,
  validateCreationCourse,
  validateCreationRoster,
} from './discussion-creation-api'

const baseUrl = import.meta.env.BASE_URL
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]'
const inputClass = `block min-h-[40px] w-full min-w-0 rounded-[7px] border border-[#333] bg-white px-control-x py-control-y text-body leading-snug text-[#111] placeholder:text-[#595959] aria-invalid:border-red-500 ${focusClass}`
const panelClass = 'min-w-0 rounded-[12px] border border-[#333] bg-[#d9d9d9] p-card'
const labelClass = 'mb-3 block text-label leading-snug font-semibold text-[#111]'

function FieldError({ id, children }) {
  return children ? <p id={id} className="mt-3 text-secondary leading-relaxed wrap-anywhere text-red-700">{children}</p> : null
}

function TrashIcon() {
  return <svg width="16" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

export default function DiscussionPageCreation() {
  const auth = useAuth()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const studentIdRef = useRef(0)
  const [course, setCourse] = useState({ name: '', code: '', description: '' })
  const [students, setStudents] = useState([])
  const [touched, setTouched] = useState({})
  const [attempts, setAttempts] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [requestStatus, setRequestStatus] = useState(0)
  const [uncertainCreation, setUncertainCreation] = useState(null)
  const errors = validateCreationCourse(course)
  const rosterErrors = validateCreationRoster(students)
  const canCreate = auth?.user?.role === 'Professor'

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (attempts) formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [attempts])

  function updateCourse(event) {
    const { name, value } = event.target
    setCourse((current) => ({ ...current, [name]: value }))
    setRequestError('')
    setRequestStatus(0)
  }

  function updateStudent(id, field, value) {
    setStudents((current) => current.map((student) => student.id === id ? { ...student, [field]: value } : student))
  }

  function addStudent() {
    const id = ++studentIdRef.current
    setStudents((current) => [...current, { id, name: '', email: '' }])
    window.requestAnimationFrame(() => document.getElementById(`student-${id}-name`)?.focus())
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current || uncertainCreation || !canCreate || auth?.isCheckingAuth) return
    setAttempts((current) => current + 1)
    setRequestError('')
    setRequestStatus(0)
    if (Object.keys(errors).length || rosterErrors.some((error) => Object.keys(error).length)) return

    pendingRef.current = true
    setSubmitting(true)
    try {
      const result = await createDiscussionCourse({ course, students, user: auth.user, baseUrl })
      if (!mountedRef.current) return
      navigate(`/discussion_pages/${result.courseId}`, {
        replace: true,
        state: {
          courseCreation: {
            courseId: result.courseId,
            registeredCount: result.registrations.filter((registration) => registration.success).length,
            successes: result.registrations.filter((registration) => registration.success).map(({ student }) => ({ name: student.name, email: student.email })),
            failures: result.registrations.filter((registration) => !registration.success).map(({ student, error }) => ({ name: student.name, email: student.email, error })),
          },
        },
      })
    } catch (error) {
      if (mountedRef.current) {
        setRequestError(error.message || 'Could not create the course. Please try again.')
        setRequestStatus(error.status || 0)
        if (error.creationMayHaveSucceeded || error.hasCreatedCourse) {
          setUncertainCreation({ courseId: error.courseId })
        }
      }
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setSubmitting(false)
    }
  }

  if (!auth?.user) {
    return (
      <PageLayout>
        {auth?.sessionError ? <div className="text-secondary"><p role="alert">{auth.sessionError}</p><button type="button" onClick={() => void auth.refreshSession()} className={`mt-field min-h-[40px] rounded-md bg-[#6246c5] px-control-x py-control-y text-label text-white ${focusClass}`}>Try again</button></div> : <p role="status" className="text-secondary text-[#666]">Checking professor access…</p>}
      </PageLayout>
    )
  }

  if (!canCreate) {
    return (
      <PageLayout>
        <h1 className="m-0 text-page font-bold tracking-normal text-[#111]">Professor access required</h1>
        <p role="alert" className="mt-content text-secondary leading-relaxed">Only professors can create courses and discussion boards.</p>
        <Link to="/discussion" className={`mt-section inline-flex min-h-[40px] max-w-full items-center rounded-md border border-[#6246c5] px-control-x py-control-y text-label text-[#6246c5] no-underline ${focusClass}`}>Back to Discussion Boards</Link>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <div className="max-w-[820px]">
        <header className="mb-section">
          <div className="flex items-center gap-content">
            <Link to="/discussion" aria-label="Back to Discussion Boards" className={`-ml-2 flex size-[44px] shrink-0 items-center justify-center rounded-md text-[28px] leading-none text-[#6246c5] no-underline hover:bg-[#eeeaff] ${focusClass}`}><span aria-hidden="true">‹</span></Link>
            <h1 className="m-0 text-page leading-snug font-bold tracking-normal text-[#111]">Create Course</h1>
          </div>
          <p className="mt-content min-[501px]:ml-[52px] text-secondary leading-relaxed text-[#666]">Fill in the course details to create a new discussion board.</p>
        </header>

        <form ref={formRef} noValidate onSubmit={(event) => void handleSubmit(event)} aria-busy={submitting}>
          {(requestError || uncertainCreation) && <div role="alert" className="mb-field rounded-lg border border-red-200 bg-red-50 p-content text-secondary leading-relaxed wrap-anywhere text-red-800"><p>{requestError}</p>{requestStatus === 401 && <Link to="/login" className={`mt-content inline-block text-label font-semibold text-red-800 underline ${focusClass}`}>Log in again</Link>}{uncertainCreation && <><p className="mt-content">The course may already exist. Check it before starting another creation request.</p><Link to={uncertainCreation.courseId ? `/discussion_pages/${uncertainCreation.courseId}` : '/discussion'} className={`mt-content inline-block text-label font-semibold text-red-800 underline ${focusClass}`}>{uncertainCreation.courseId ? 'Open discussion board' : 'Back to Discussion Boards'}</Link></>}</div>}
          <fieldset disabled={submitting || Boolean(uncertainCreation)} className="m-0 min-w-0 border-0 p-0">
            <section aria-labelledby="course-details-heading" className={panelClass}>
              <h2 id="course-details-heading" className="m-0 mb-field text-section leading-snug font-bold tracking-normal text-[#111]">Course Details</h2>
              <div className="grid gap-field">
                {[{ name: 'name', label: 'Course Name', placeholder: 'e.g. College Calculus 1' }, { name: 'code', label: 'Course Number', placeholder: 'e.g. MTH 141' }].map((field) => {
                  const error = (attempts || touched[field.name]) && errors[field.name]
                  return <div key={field.name} className="min-w-0">
                    <label htmlFor={`course-${field.name}`} className={labelClass}>{field.label.toUpperCase()} <span aria-hidden="true" className="text-red-600">*</span></label>
                    <input id={`course-${field.name}`} name={field.name} required value={course[field.name]} placeholder={field.placeholder} autoComplete="off" className={inputClass} onChange={updateCourse} onBlur={() => setTouched((current) => ({ ...current, [field.name]: true }))} aria-invalid={error ? true : undefined} aria-describedby={error ? `course-${field.name}-error` : undefined} />
                    <FieldError id={`course-${field.name}-error`}>{error}</FieldError>
                  </div>
                })}
                <div className="min-w-0">
                  <label htmlFor="course-description" className={`${labelClass} text-[#555]`}>COURSE DESCRIPTION <span className="font-normal">(Optional)</span></label>
                  <textarea id="course-description" name="description" rows={3} value={course.description} placeholder="Brief description of the course" className={`${inputClass} min-h-[128px] resize-y`} onChange={updateCourse} onBlur={() => setTouched((current) => ({ ...current, description: true }))} aria-invalid={(attempts || touched.description) && errors.description ? true : undefined} aria-describedby={(attempts || touched.description) && errors.description ? 'course-description-error' : undefined} />
                  <FieldError id="course-description-error">{(attempts || touched.description) && errors.description}</FieldError>
                </div>
              </div>
            </section>

            <section aria-labelledby="student-roster-heading" className={`${panelClass} mt-section`}>
              <div className="mb-field flex flex-wrap items-center justify-between gap-content">
                <h2 id="student-roster-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-[#111]">Student Roster <span className="text-secondary font-normal text-[#555]">(Optional)</span></h2>
                <button type="button" onClick={addStudent} className={`inline-flex min-h-[40px] max-w-full cursor-pointer items-center justify-center gap-3 rounded-[7px] border border-[#333] bg-white px-control-x py-control-y text-label leading-snug font-semibold text-[#111] hover:bg-[#f7f5ff] ${focusClass}`}><span aria-hidden="true" className="text-[18px]">+</span>Add Student</button>
              </div>
              {students.length === 0 ? <p className="py-content text-center text-secondary leading-relaxed text-[#595959]">No students added yet. Students will receive an invitation email with a registration code.</p> : (
                <div className="grid gap-field">
                  {students.map((student, index) => (
                    <div key={student.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_44px] items-start gap-content min-[701px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px]">
                      {['name', 'email'].map((field) => {
                        const error = (attempts || touched[`student-${student.id}-${field}`]) && rosterErrors[index]?.[field]
                        return <div key={field} className={`min-w-0 ${field === 'email' ? 'col-start-1 min-[701px]:col-start-auto' : ''}`}>
                          <label htmlFor={`student-${student.id}-${field}`} className={`${labelClass} text-[#555]`}>{field.toUpperCase()}<span className="sr-only"> for student {index + 1}</span></label>
                          <input id={`student-${student.id}-${field}`} type={field === 'email' ? 'email' : 'text'} required value={student[field]} placeholder={field === 'email' ? 'Email address' : 'Full name'} autoComplete="off" className={inputClass} onChange={(event) => updateStudent(student.id, field, event.target.value)} onBlur={() => setTouched((current) => ({ ...current, [`student-${student.id}-${field}`]: true }))} aria-invalid={error ? true : undefined} aria-describedby={error ? `student-${student.id}-${field}-error` : undefined} />
                          <FieldError id={`student-${student.id}-${field}-error`}>{error}</FieldError>
                        </div>
                      })}
                      <button type="button" onClick={() => setStudents((current) => current.filter((entry) => entry.id !== student.id))} aria-label={`Remove student ${index + 1}${student.name.trim() ? `: ${student.name.trim()}` : ''}`} className={`col-start-2 row-start-1 mt-8 flex min-h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-md text-red-600 hover:bg-red-50 min-[701px]:col-start-3 ${focusClass}`}><TrashIcon /></button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </fieldset>
          <div className="mt-section flex flex-wrap justify-end">
            <button type="submit" disabled={submitting || Boolean(uncertainCreation) || auth?.isCheckingAuth} className={`min-h-[40px] w-full cursor-pointer rounded-[9px] bg-[#6047b7] px-control-x py-control-y text-label leading-snug font-semibold text-white hover:bg-[#5037ad] disabled:cursor-wait disabled:opacity-65 min-[501px]:w-auto ${focusClass}`}>{submitting ? 'Creating Course…' : 'Create Course'}</button>
          </div>
          {submitting && <p role="status" className="mt-content text-secondary leading-relaxed text-[#666]">Creating the discussion board and registering students…</p>}
        </form>
      </div>
    </PageLayout>
  )
}
