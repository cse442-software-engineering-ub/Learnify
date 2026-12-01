import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'

const learnifyLogo = `${import.meta.env.BASE_URL}images/Learnify_Logo.png`

// Shared authentication drives navigation; explicit props support other callers.
function Navbar({
  isAuthenticated,
  onLogout,
  homeHref,
  loginHref = '/login',
  logoutHref = loginHref,
  signupHref = '/signup',
}) {
  const auth = useAuth()
  const navigate = useNavigate()
  const requestPendingRef = useRef(false)
  const mountedRef = useRef(true)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const authenticated = isAuthenticated ?? auth?.isAuthenticated ?? false
  const logoHref = homeHref ?? (authenticated ? '/home' : '/')
  const logoutPending = isLoggingOut || Boolean(auth?.isLoggingOut)
  const linkClassName = 'min-w-0 rounded-sm text-inherit no-underline wrap-anywhere hover:text-[#c4b5fd] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c4b5fd]'

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  async function handleLogout() {
    if (requestPendingRef.current || logoutPending) return
    requestPendingRef.current = true
    setIsLoggingOut(true)
    setLogoutError('')

    try {
      const logout = onLogout ?? auth?.logout
      if (!logout) throw new Error('Logout is not available yet.')
      await logout()
      if (mountedRef.current) navigate(logoutHref, { replace: true })
    } catch (error) {
      if (mountedRef.current && error?.name !== 'AbortError') setLogoutError(error.message || 'Could not log out. Please try again.')
    } finally {
      requestPendingRef.current = false
      if (mountedRef.current) setIsLoggingOut(false)
    }
  }

  return (
    <header className="flex min-h-[var(--header-height,3.75rem)] w-full min-w-0 flex-wrap items-center justify-between gap-3 bg-black p-3 font-[Arial,Helvetica,sans-serif] min-[701px]:min-h-[var(--header-height,4.875rem)] min-[701px]:px-6">
      <Link to={logoHref} aria-label="Learnify home" className={linkClassName}>
        <img
          src={learnifyLogo}
          alt="Learnify"
          className="block h-auto w-[88px] min-[390px]:w-[112px] min-[701px]:w-[140px]"
        />
      </Link>

      <div className="flex min-w-0 max-w-full flex-col items-end gap-content text-white">
        <nav
          aria-label="Account navigation"
          className={`flex max-w-full flex-wrap items-center gap-2 text-label font-semibold leading-normal min-[701px]:gap-content ${authenticated ? 'w-[min(14rem,50vw)] justify-center' : 'justify-end'}`}
        >
          {!authenticated && isAuthenticated === undefined && auth?.isCheckingAuth ? (
            <span role="status" className="text-secondary">Checking session…</span>
          ) : authenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              disabled={logoutPending}
              className={`${linkClassName} relative left-[25%] cursor-pointer border-0 bg-transparent p-0 [font:inherit] disabled:cursor-wait disabled:opacity-65`}
            >
              {logoutPending ? 'Logging out…' : 'Logout'}
            </button>
          ) : (
            <>
              <Link to={loginHref} className={linkClassName}>Login</Link>
              <span aria-hidden="true">/</span>
              <Link to={signupHref} className={linkClassName}>Create Account</Link>
            </>
          )}
        </nav>
        {logoutError && <p role="alert" className="m-0 max-w-[min(100%,17.5rem)] text-right text-secondary leading-relaxed text-[#fca5a5] wrap-anywhere">{logoutError}</p>}
      </div>
    </header>
  )
}

export default Navbar
