import { useEffect, useRef, useState } from 'react'
import './App.css'

const storageKey = 'learnify.personal-information'
const emptyProfile = { firstName: '', lastName: '', email: '', username: '' }
const base = import.meta.env.BASE_URL

function readProfile() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey))
    return Object.fromEntries(Object.keys(emptyProfile).map(key => [key, typeof stored?.[key] === 'string' ? stored[key] : '']))
  } catch {
    return { ...emptyProfile }
  }
}

function Icon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" /><path d="M9 21V12h6v9" /></>,
    notes: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 12h8M8 16h8M8 8h2" /></>,
    discussion: <path d="M21 4H3v17l5-4h13Z" />,
    schedule: <><rect x="3" y="5" width="18" height="16" rx="1" /><path d="M7 2v6M17 2v6M3 11h18" /></>,
    flashcards: <path d="M3 4h6l3 3h9v13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />,
    group: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2ZM16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2M6 17h6" /></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function PasswordRecovery({ onClose, initialEmail }) {
  const dialog = useRef(null)
  const [email, setEmail] = useState(initialEmail)
  const [message, setMessage] = useState('')

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="recovery-dialog" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <form onSubmit={event => { event.preventDefault(); setMessage('Password recovery is currently unavailable. Please try again later.') }}>
        <div className="dialog-heading">
          <h2>Reset Password</h2>
          <button type="button" className="close-button" aria-label="Close password recovery" onClick={onClose}>×</button>
        </div>
        <p>Enter the email address associated with your Learnify account.</p>
        <label className="field">Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="Email" required autoFocus /></label>
        {message && <p className="form-message" role="status">{message}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary">Send Reset Link</button>
        </div>
      </form>
    </dialog>
  )
}

function NotesDemo() {
  const [note, setNote] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  async function loadNote() {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/get_note.php')
      if (!response.ok) throw new Error('Unable to load note')
      setNote(await response.json())
    } catch {
      setError('The note could not be loaded. Please try again.')
    } finally {
      setLoading(false)
    }
  }
  return <><p className="breadcrumb">YOUR ACCOUNT / NOTES</p><h1>Notes</h1><p className="page-description">Retrieve and view your Learnify notes.</p><section className="information-card notes-card"><h2>Notes Demo</h2><p>Load a note from Learnify.</p><button className="button button-primary" onClick={loadNote} disabled={loading}>{loading ? 'Loading…' : 'Load Demo Note'}</button>{error && <p role="alert">{error}</p>}{note && <article className="demo-note"><h2>{note.title}</h2><p>{note.content}</p></article>}</section></>
}

function App() {
  const [savedProfile, setSavedProfile] = useState(readProfile)
  const [profile, setProfile] = useState(savedProfile)
  const [tab, setTab] = useState('personal')
  const [status, setStatus] = useState('')
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const isNotes = /\/notes\/?$/.test(window.location.pathname)
  const navItems = [
    { label: 'Home', icon: 'home', href: base },
    { label: 'Notes', icon: 'notes', href: base + 'notes' },
    { label: 'Discussion', icon: 'discussion', href: base + 'discussion' },
    { label: 'Schedule', icon: 'schedule', href: base + 'schedule' },
    { label: 'Flashcards', icon: 'flashcards', href: base + 'flashcards' },
    { label: 'Study Group', icon: 'group', href: base + 'study-group' },
  ]

  function changeField(event) {
    setProfile({ ...profile, [event.target.name]: event.target.value })
    setStatus('')
  }

  function saveProfile(event) {
    event.preventDefault()
    const updated = Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value.trim()]))
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
      setSavedProfile(updated)
      setProfile(updated)
      setStatus('Your changes have been saved on this device.')
    } catch {
      setStatus('Your changes could not be saved. Please try again.')
    }
  }

  function selectTab(nextTab) {
    setTab(nextTab)
    setStatus('')
  }

  function onTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'personal' : event.key === 'End' ? 'security' : tab === 'personal' ? 'security' : 'personal'
    selectTab(next)
    document.getElementById(next + '-tab').focus()
  }

  return (
    <div className="site-frame">
      <p className="reference-caption">/account-settings — Change Information</p>
      <header className="site-header">
        <a className="brand" href={base} aria-label="Learnify home"><img src={base + 'learnify-logo.png'} alt="Learnify" width="170" height="48" /></a>
        <nav className="header-navigation" aria-label="Main navigation">
          <a href={base + 'about'}>About</a>
          <a href={base + 'contact'}>Contact</a>
          <span className="account-links"><a href={base + 'login'}>Login</a><span aria-hidden="true">/</span><a href={base + 'register'}>Create Account</a></span>
        </nav>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <nav aria-label="Study tools">
            {navItems.map(item => <a key={item.label} href={item.href} className={'sidebar-link' + ((isNotes ? item.icon === 'notes' : item.icon === 'discussion') ? ' is-active' : '')}><Icon name={item.icon} /><span>{item.label}</span></a>)}
          </nav>
        </aside>
        <main className="settings-main" id="main-content">
          {isNotes ? <NotesDemo /> : <>
            <p className="breadcrumb">YOUR ACCOUNT / SETTINGS</p>
            <h1>Account Settings</h1>
            <p className="page-description">Update your personal information and manage your account details.</p>
            <div className="settings-tabs" role="tablist" aria-label="Account settings" onKeyDown={onTabKeyDown}>
              <button id="personal-tab" role="tab" aria-selected={tab === 'personal'} aria-controls="personal-panel" tabIndex={tab === 'personal' ? 0 : -1} className={'settings-tab personal-tab' + (tab === 'personal' ? ' selected' : '')} onClick={() => selectTab('personal')}>Personal Information</button>
              <button id="security-tab" role="tab" aria-selected={tab === 'security'} aria-controls="security-panel" tabIndex={tab === 'security' ? 0 : -1} className={'settings-tab security-tab' + (tab === 'security' ? ' selected' : '')} onClick={() => selectTab('security')}>Security</button>
            </div>
            <section id="personal-panel" role="tabpanel" aria-labelledby="personal-tab" hidden={tab !== 'personal'}>
              <form className="information-card" onSubmit={saveProfile}>
                <div className="card-heading"><h2>Personal Information</h2><p>Change your name and email address associated with Learnify.</p></div>
                <div className="profile-fields">
                  <label className="field">First name<input name="firstName" value={profile.firstName} onChange={changeField} placeholder="First Name" autoComplete="given-name" maxLength="80" required /></label>
                  <label className="field">Last name<input name="lastName" value={profile.lastName} onChange={changeField} placeholder="Last Name" autoComplete="family-name" maxLength="80" required /></label>
                  <label className="field">Email address<input name="email" type="email" value={profile.email} onChange={changeField} placeholder="Email" autoComplete="email" maxLength="254" required /></label>
                  <label className="field">Username<input name="username" value={profile.username} onChange={changeField} placeholder="User1202" autoComplete="username" maxLength="40" required /></label>
                </div>
                <p className="save-notice" role="status">{status || 'Your updated details will appear across your Learnify account after saving.'}</p>
                <div className="form-actions"><button type="button" className="button button-outline" onClick={() => { setProfile({ ...savedProfile }); setStatus('') }}>Cancel</button><button type="submit" className="button button-primary">Save Changes</button></div>
              </form>
              <section className="security-card" aria-labelledby="security-summary-heading"><div><h2 id="security-summary-heading">Password &amp; Security</h2><p>Need to reset your password? Use the password recovery flow.</p></div><button className="button button-soft" onClick={() => setRecoveryOpen(true)}>Reset Password</button></section>
            </section>
            <section id="security-panel" role="tabpanel" aria-labelledby="security-tab" hidden={tab !== 'security'}><section className="security-card"><div><h2>Password &amp; Security</h2><p>Need to reset your password? Use the password recovery flow.</p></div><button className="button button-soft" onClick={() => setRecoveryOpen(true)}>Reset Password</button></section></section>
          </>}
        </main>
      </div>
      {recoveryOpen && <PasswordRecovery initialEmail={profile.email} onClose={() => setRecoveryOpen(false)} />}
    </div>
  )
}

export default App
