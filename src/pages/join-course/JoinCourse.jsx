import UserText from '../../components/UserText'
import './JoinCourse.css'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import Navbar from '../../components/layout/navbar/Navbar'
import { checkSharedInvite, clearPendingSharedInvite, getPendingSharedInvite, InviteCodeError, rememberSharedInvite } from './course-invite-acceptance'

const messages = {
  missing: ['No Invite Code', "Sorry, this invite link doesn't have an invite code. Please contact your professor to get a new invite link."],
  invalid: ['Invalid Invite Link', 'Sorry, this invite link is invalid. Please contact your professor to get a new invite link.'],
  tooLong: ['Invalid Invite Link', 'Sorry, the provided invite code is too long. Please re-enter the link or contact your professor to get a new invite link.'],
  professor: ['Professors can\'t join courses', 'Sorry, this link is valid but only students can join courses.'],
  error: ['Failed to retrieve course information', "Sorry, we're unable to retrieve this course's information. Please check your network connection and try again."],
}

export default function JoinCourse() {
  const [searchParams] = useSearchParams()
  const code = searchParams.get('shared_invite_code')?.trim() ?? ''
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState({ code: null, status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!code) return
    const controller = new AbortController()
    setState({ code, status: 'loading' })
    setActionError('')

    async function loadInvite() {
      try {
        const course = await checkSharedInvite({ code, signal: controller.signal })
        if (!controller.signal.aborted) setState({ code, status: course ? 'ready' : 'invalid', course })
      } catch (error) {
        if (!controller.signal.aborted) setState({ code, status: error instanceof InviteCodeError ? error.reason : 'error' })
      }
    }

    const retry = () => setAttempt((value) => value + 1)
    window.addEventListener('online', retry)
    void loadInvite()
    return () => {
      controller.abort()
      window.removeEventListener('online', retry)
    }
  }, [code, attempt])

  function acceptInvite(createAccount = false) {
    try {
      // Opening an invitation alone never queues an enrollment.
      rememberSharedInvite(code)
      navigate(auth?.isAuthenticated ? '/home' : createAccount ? '/signup' : '/login')
    } catch (error) {
      setActionError(error.message)
    }
  }

  function returnHome() {
    // Leaving an invitation that cannot be accepted discards any pending invite.
    const pendingCode = getPendingSharedInvite()
    if (pendingCode) clearPendingSharedInvite(pendingCode)
    if (auth?.isAuthenticated) navigate('/home')
    else window.location.assign(import.meta.env.BASE_URL)
  }

  const inviteStatus = !code ? 'missing' : state.code === code ? state.status : 'loading'
  // A valid invitation depends on the account role, which loads after login.
  const status = inviteStatus === 'ready' && auth?.isAuthenticated
    ? !auth.user ? 'loading' : auth.user.role === 'Professor' ? 'professor' : 'ready'
    : inviteStatus
  const message = messages[status]
  const accountPending = Boolean(auth?.isCheckingAuth || auth?.isLoggingOut)

  return (
    <div className="course-invite-layout">
      <Navbar logoutHref={`${location.pathname}${location.search}`} />
      <main className="course-invite-main">
        <section className="course-invite-card" aria-labelledby="course-invite-title" aria-busy={status === 'loading'}>
          {status === 'loading' ? (
            <p role="status">Loading course information...</p>
          ) : status === 'ready' ? (
            <>
              <h1 id="course-invite-title"><UserText>{[state.course.professor_first, state.course.professor_last].filter(Boolean).join(' ')}</UserText> has invited you to <UserText>{state.course.course_name}</UserText>!</h1>
              <p>Do you already have a Learnify account?</p>
              <div className="course-invite-actions">
                <button type="button" onClick={() => acceptInvite()} disabled={accountPending}>Yes</button>
                <button type="button" onClick={() => acceptInvite(true)} disabled={accountPending || Boolean(auth?.isAuthenticated)}>No, Create Account</button>
              </div>
              {actionError && <p role="alert" className="course-invite-error">{actionError}</p>}
            </>
          ) : (
            <>
              <h1 id="course-invite-title">{message[0]}</h1>
              <p role={status === 'error' ? 'alert' : undefined}>{message[1]}</p>
              <div className="course-invite-actions">
                {status === 'error' ? (
                  <button type="button" onClick={() => window.location.reload()}>Try Again</button>
                ) : (
                  <button type="button" onClick={returnHome}>{auth?.isAuthenticated ? 'Return Home' : 'Return to Landing Page'}</button>
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  )
}
