import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { logIn } from './login-api'

const userInfoApiUrl = `${import.meta.env.BASE_URL}api/get_user_info.php`
const loginApiUrl = `${import.meta.env.BASE_URL}api/login.php`
const defaultLogoutApiUrl = `${import.meta.env.BASE_URL}api/logout.php`

export const AuthContext = createContext(null)

export async function loadSessionUser({ apiUrl = userInfoApiUrl, signal } = {}) {
  const response = await fetch(apiUrl, { method: 'GET', credentials: 'include', signal })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('Could not check your login session.')

  const data = await response.json()
  const user = data?.user_info
  if (!user || typeof user !== 'object' || Array.isArray(user) || !Number.isSafeInteger(user.user_id) || user.user_id <= 0) {
    throw new Error('The account service returned an invalid response.')
  }
  return user
}

export function AuthProvider({ children, profileApiUrl = userInfoApiUrl, logoutApiUrl = defaultLogoutApiUrl }) {
  const [session, setSession] = useState({ user: null, isAuthenticated: false, isCheckingAuth: true, sessionError: null })
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const profileRequestRef = useRef(null)
  const logoutRequestRef = useRef(null)
  const sessionVersionRef = useRef(0)
  const authRequestPendingRef = useRef(false)
  const mountedRef = useRef(true)

  const cancelProfileRequest = useCallback(() => {
    sessionVersionRef.current += 1
    profileRequestRef.current?.abort()
  }, [])

  const expireSession = useCallback(() => {
    cancelProfileRequest()
    if (mountedRef.current) {
      setSession({ user: null, isAuthenticated: false, isCheckingAuth: false, sessionError: null })
    }
  }, [cancelProfileRequest])

  const refreshSession = useCallback(async ({ background = false } = {}) => {
    cancelProfileRequest()
    const version = sessionVersionRef.current
    const controller = new AbortController()
    profileRequestRef.current = controller
    // Only foreground checks should replace the current page with session UI.
    if (!background) setSession((current) => ({ ...current, isCheckingAuth: true, sessionError: null }))

    try {
      const user = await loadSessionUser({ apiUrl: profileApiUrl, signal: controller.signal })
      if (mountedRef.current && !controller.signal.aborted && version === sessionVersionRef.current) {
        setSession({ user, isAuthenticated: user !== null, isCheckingAuth: false, sessionError: null })
      }
      return user
    } catch {
      if (mountedRef.current && !controller.signal.aborted && version === sessionVersionRef.current) {
        setSession((current) => {
          if (background && !current.isCheckingAuth) return current
          // A replacement background request must still resolve an initial check.
          return { ...current, isCheckingAuth: false, sessionError: 'Could not check your login session. Please try again.' }
        })
      }
      return undefined
    } finally {
      if (profileRequestRef.current === controller) profileRequestRef.current = null
    }
  }, [cancelProfileRequest, profileApiUrl])

  useEffect(() => {
    mountedRef.current = true
    // Remove obsolete token copies saved by the earlier frontend implementation.
    try {
      window.sessionStorage.removeItem('learnify.session-token')
    } catch {
      // Cookie authentication also works when browser storage is unavailable.
    }
    void refreshSession()

    const checkVisibleSession = () => {
      if (document.visibilityState === 'visible' && !authRequestPendingRef.current && !profileRequestRef.current) {
        void refreshSession({ background: true })
      }
    }
    window.addEventListener('focus', checkVisibleSession)
    window.addEventListener('pageshow', checkVisibleSession)
    document.addEventListener('visibilitychange', checkVisibleSession)

    return () => {
      mountedRef.current = false
      window.removeEventListener('focus', checkVisibleSession)
      window.removeEventListener('pageshow', checkVisibleSession)
      document.removeEventListener('visibilitychange', checkVisibleSession)
      cancelProfileRequest()
      logoutRequestRef.current?.abort()
    }
  }, [cancelProfileRequest, refreshSession])

  const login = useCallback(async ({ apiUrl = loginApiUrl, email, password, rememberMe = false, signal }) => {
    if (authRequestPendingRef.current) throw new Error('Please wait for the current account request to finish.')
    authRequestPendingRef.current = true
    try {
      await logIn({ apiUrl, email, password, rememberMe, signal })
      if (mountedRef.current && !signal?.aborted) {
        cancelProfileRequest()
        setSession({ user: null, isAuthenticated: true, isCheckingAuth: false, sessionError: null })
        void refreshSession()
      }
    } finally {
      authRequestPendingRef.current = false
    }
  }, [cancelProfileRequest, refreshSession])

  const logout = useCallback(async () => {
    if (!logoutApiUrl) throw new Error('Logout is not available yet.')
    if (authRequestPendingRef.current) throw new Error('Please wait for the current account request to finish.')

    authRequestPendingRef.current = true
    const controller = new AbortController()
    logoutRequestRef.current = controller
    setIsLoggingOut(true)
    cancelProfileRequest()
    setSession((current) => ({ ...current, isCheckingAuth: false }))

    try {
      const response = await fetch(logoutApiUrl, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
      })
      if (response.status === 404) throw new Error('Logout is currently unavailable. Please try again later.')
      if (!response.ok && response.status !== 401) throw new Error('Could not log out. Please try again.')

      const user = await loadSessionUser({ apiUrl: profileApiUrl, signal: controller.signal })
      if (user !== null) throw new Error('Your session is still active. Please try again.')

      if (mountedRef.current && !controller.signal.aborted) {
        expireSession()
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      if (error instanceof TypeError || error instanceof SyntaxError) throw new Error('Could not log out. Please try again.')
      throw error
    } finally {
      authRequestPendingRef.current = false
      if (logoutRequestRef.current === controller) logoutRequestRef.current = null
      if (mountedRef.current) setIsLoggingOut(false)
    }
  }, [cancelProfileRequest, expireSession, logoutApiUrl, profileApiUrl])

  const value = useMemo(() => ({ ...session, isLoggingOut, login, logout, refreshSession, expireSession }), [session, isLoggingOut, login, logout, refreshSession, expireSession])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

function SessionCheck({ auth, children }) {
  if (auth?.isCheckingAuth) {
    return <main className="flex min-h-screen items-center justify-center p-6"><p role="status" className="text-secondary">Checking session…</p></main>
  }

  if (auth?.sessionError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="text-secondary">{auth.sessionError}</p>
        <button type="button" onClick={() => void auth.refreshSession()} className="rounded-md bg-[#6246c5] px-5 py-2 font-semibold text-white hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">Try again</button>
      </main>
    )
  }

  return children
}

// Routes that opt in with returnAfterLogin (e.g. shared quiz links) send the
// user back to the requested page after logging in instead of to /home.
export function RequireAuth({ children, returnAfterLogin = false }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth?.isAuthenticated) return children

  const state = returnAfterLogin ? { from: `${location.pathname}${location.search}` } : undefined
  return <SessionCheck auth={auth}><Navigate to="/login" replace state={state} /></SessionCheck>
}

export function RequireGuest({ children }) {
  const auth = useAuth()
  if (auth?.isAuthenticated) return <Navigate to="/home" replace />

  return <SessionCheck auth={auth}>{children}</SessionCheck>
}
