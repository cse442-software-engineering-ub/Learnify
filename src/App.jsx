import { useEffect, useRef, useState } from 'react'
import { COURSES, EMPTY_GROUP, createStudyGroup, getStudyGroups, validateGroup } from './study-groups.js'
import './App.css'
import ForgotPassword from './ForgotPassword.jsx'

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
const appPath = (path) => `${basePath}/${path}`
const groupsPath = appPath('study-groups')
const createPath = appPath('study-groups/create')
const startTimes = Array.from({ length: 96 }, (_, index) => {
  const hour = Math.floor(index / 4)
  const minutes = String((index % 4) * 15).padStart(2, '0')
  return {
    value: `${String(hour).padStart(2, '0')}:${minutes}`,
    label: `${hour % 12 || 12}:${minutes} ${hour < 12 ? 'AM' : 'PM'}`,
  }
})

function ArrowLeft() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M12.5 8h-9m4-4-4 4 4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Header() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href={groupsPath} aria-label="Learnify home">
          <img src={appPath('learnify-logo.svg')} alt="Learnify" width="200" height="56" />
        </a>
        <nav className="header-nav" aria-label="Main navigation">
          <a href={appPath('about')}>About</a>
          <a href={appPath('contact')}>Contact</a>
          <div className="account-links">
            <a href={appPath('login')}>Login</a>
            <span aria-hidden="true">/</span>
            <a href={appPath('register')}>Create Account</a>
          </div>
        </nav>
      </div>
    </header>
  )
}

function Field({ name, label, error, className = '', children }) {
  return (
    <div className={`form-field ${className}`}>
      <label htmlFor={name}>{label}</label>
      {children}
      {error && <p className="field-error" id={`${name}-error`} role="alert">{error}</p>}
    </div>
  )
}

function CreateGroup({ navigate, onCreated }) {
  const [form, setForm] = useState({ ...EMPTY_GROUP })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submissionInProgress = useRef(false)
  const formRef = useRef(null)

  function changeField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setRequestError('')
  }

  function fieldProps(name) {
    return {
      id: name,
      name,
      value: form[name],
      onChange: changeField,
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? `${name}-error` : undefined,
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (submissionInProgress.current) return
    const validationErrors = validateGroup(form)
    setErrors(validationErrors)
    setRequestError('')
    const firstInvalidField = Object.keys(validationErrors)[0]
    if (firstInvalidField) {
      formRef.current.elements.namedItem(firstInvalidField)?.focus()
      return
    }
    // Lock synchronously, before React renders the disabled button.
    submissionInProgress.current = true
    setSubmitting(true)
    try {
      const group = await createStudyGroup(form)
      onCreated(group)
      navigate(groupsPath)
    } catch (error) {
      setRequestError(error.message)
    } finally {
      submissionInProgress.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="content create-content">
      <a className="button button-outline back-link" href={groupsPath} onClick={(event) => { event.preventDefault(); navigate(groupsPath) }}>
        <ArrowLeft /> All groups
      </a>
      <div className="page-heading">
        <h1>Create a Study Group</h1>
        <p>Set up a space for classmates to meet, collaborate, and ask questions.</p>
      </div>
      <form className="group-form" onSubmit={submit} noValidate ref={formRef} aria-busy={submitting}>
        <fieldset disabled={submitting}>
          <legend className="sr-only">Study group details</legend>
          <div className="form-grid">
            <Field name="group_name" label="Group name" error={errors.group_name} className="half-field">
              <input {...fieldProps('group_name')} placeholder="e.g., CSE 312 Exam Prep" maxLength={120} required autoComplete="off" />
            </Field>
            <Field name="course_code" label="Course" error={errors.course_code} className="half-field">
              <div className="select-wrap">
                <select {...fieldProps('course_code')} className={form.course_code ? '' : 'placeholder-value'} required>
                  <option value="" disabled>Select a course</option>
                  {COURSES.map((course) => <option key={course.code} value={course.code}>{course.code} — {course.name}</option>)}
                </select>
              </div>
            </Field>
            <Field name="description" label="Description" className="full-field">
              <textarea {...fieldProps('description')} placeholder="What will your group study or work on?" maxLength={2000} rows={3} />
            </Field>
            <Field name="meeting_date" label="Meeting date" error={errors.meeting_date} className="third-field">
              <input
                {...fieldProps('meeting_date')}
                type="date"
                className={form.meeting_date ? '' : 'placeholder-value'}
                onClick={(event) => event.currentTarget.showPicker?.()}
              />
            </Field>
            <Field name="start_time" label="Start time" error={errors.start_time} className="third-field">
              <div className="select-wrap">
                <select {...fieldProps('start_time')} className={form.start_time ? '' : 'placeholder-value'}>
                  <option value="">Select a time</option>
                  {startTimes.map((time) => <option key={time.value} value={time.value}>{time.label}</option>)}
                </select>
              </div>
            </Field>
            <Field name="location" label="Location or link" className="third-field">
              <input {...fieldProps('location')} placeholder="Library room or meeting URL" maxLength={500} />
            </Field>
            <Field name="group_size" label="Maximum members" error={errors.group_size} className="third-field">
              <input {...fieldProps('group_size')} type="number" min="2" max="100" step="1" required />
            </Field>
            <Field name="visibility" label="Group visibility" className="two-thirds-field">
              <div className="select-wrap">
                <select {...fieldProps('visibility')}>
                  <option value="public">Public — anyone can request to join</option>
                  <option value="private">Private — only invited members can view</option>
                </select>
              </div>
            </Field>
          </div>
        </fieldset>
        <p className="form-note">Members can post questions, share resources, and coordinate future sessions.</p>
        {requestError && <p className="request-error" role="alert">{requestError}</p>}
        <div className="form-actions">
          <button className="button button-outline" type="button" disabled={submitting} onClick={() => navigate(groupsPath)}>Cancel</button>
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting && <span className="button-spinner" aria-hidden="true" />}
            {submitting ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>
    </div>
  )
}

function GroupList({ navigate, createdGroup, clearCreated }) {
  const [groups, setGroups] = useState(createdGroup ? [createdGroup] : [])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getStudyGroups(controller.signal)
      .then((loadedGroups) => {
        if (controller.signal.aborted) return
        const newlyCreated = createdGroup && !loadedGroups.some((group) => group.group_id === createdGroup.group_id)
        setGroups(newlyCreated ? [createdGroup, ...loadedGroups] : loadedGroups)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [createdGroup, loadAttempt])
  function retry() {
    setLoading(true)
    setError('')
    setLoadAttempt((current) => current + 1)
  }
  return (
    <div className="content list-content">
      <div className="list-heading">
        <div className="page-heading">
          <h1>Study Groups</h1>
          <p>Find your people. Learn together.</p>
        </div>
        <a className="button button-primary" href={createPath} onClick={(event) => { event.preventDefault(); clearCreated(); navigate(createPath) }}>
          <span className="plus-icon" aria-hidden="true">+</span> Create a study group
        </a>
      </div>
      {createdGroup && <p className="success-message" role="status">Your study group has been created.</p>}
      {error && (
        <div className="list-error" role="alert">
          <p>{error}</p>
          <button className="button button-outline" onClick={retry}>Try again</button>
        </div>
      )}
      {loading && !groups.length && <p className="list-status" role="status">Loading study groups…</p>}
      {!loading && !error && !groups.length && (
        <div className="empty-state">
          <svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M8 11a3 3 0 0 1 3-3h10a5 5 0 0 1 3 1 5 5 0 0 1 3-1h10a3 3 0 0 1 3 3v25H27a5 5 0 0 0-3 1 5 5 0 0 0-3-1H8V11Zm16-2v28M13 16h6m-6 6h6m10-6h6m-6 6h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <h2>Good things start with a group.</h2>
          <p>Create the first study group and bring your classmates together.</p>
          <button className="button button-primary" onClick={() => navigate(createPath)}>Create a study group</button>
        </div>
      )}
      <div className="group-list" aria-label="Study groups">
        {groups.map((group) => (
          <article className="study-group-card" key={group.group_id}>
            <div className="group-card-top">
              <span className="course-badge">{group.course_code}</span>
              <span className="group-visibility">{group.visibility === 'private' ? 'Private group' : 'Public group'}</span>
            </div>
            <h2>{group.group_name}</h2>
            {group.description && <p className="group-description">{group.description}</p>}
            <div className="group-card-meta">
              <span>{group.member_count ?? 1} of {group.group_size} members</span>
              {group.meeting_date && <span>{new Date(`${group.meeting_date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
              {group.location && <span>{group.location}</span>}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

function App() {
  const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ''))
  const [createdGroup, setCreatedGroup] = useState(null)
  const isGroupList = path === groupsPath
  const isCreatePage = path === createPath
  const isResetPassword = path === appPath('reset-password')
  const isForgotPassword = path === appPath('forgot-password') || path === basePath || path === ''
  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname.replace(/\/$/, ''))
    window.addEventListener('popstate', updatePath)
    return () => window.removeEventListener('popstate', updatePath)
  }, [])
  useEffect(() => {
    document.title = `${isResetPassword ? 'Reset Password' : isForgotPassword ? 'Forgot Password' : isGroupList ? 'Study Groups' : isCreatePage ? 'Create a Study Group' : 'Page not found'} | Learnify`
  }, [isGroupList, isCreatePage, isForgotPassword, isResetPassword])
  function navigate(nextPath) {
    window.history.pushState({}, '', nextPath)
    setPath(nextPath)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  if (isForgotPassword || isResetPassword) return <ForgotPassword key={isResetPassword ? 'reset' : 'forgot'} reset={isResetPassword} />
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header />
      <main className="main-surface" id="main-content">
        {isGroupList
          ? <GroupList navigate={navigate} createdGroup={createdGroup} clearCreated={() => setCreatedGroup(null)} />
          : isCreatePage
            ? <CreateGroup navigate={navigate} onCreated={setCreatedGroup} />
            : <div className="content list-content"><div className="page-heading"><h1>Page not found</h1><p>We couldn’t find the page you’re looking for.</p></div><a className="button button-outline" href={groupsPath}>Back to study groups</a></div>}
      </main>
    </>
  )
}

export default App
