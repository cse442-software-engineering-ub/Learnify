export const JOINING_COURSE_MESSAGE = 'One moment, please. Joining course...'
export const INVALID_INVITE_ERROR = 'Error: Invite code is invalid. Please contact your professor!'
export const CHECK_INVITE_ERROR = 'Error: Failed to check invite code. Please check your network connection!'
export const JOIN_INVITE_ERROR = 'Error: Failed to join course. Please check your network connection!'

export class InviteCodeError extends Error {
  constructor(reason) {
    super(INVALID_INVITE_ERROR)
    this.name = 'InviteCodeError'
    this.reason = reason
  }
}

const cookieName = 'shared_invite_code'
const defaultBaseUrl = import.meta.env?.BASE_URL ?? '/'
const errorKey = (userId) => `learnify.course-invite-error.${userId}`

export function getPendingSharedInvite() {
  const cookie = document.cookie.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${cookieName}=`))
  if (!cookie) return null
  try { return decodeURIComponent(cookie.slice(cookieName.length + 1)) || null } catch { return null }
}

export function rememberSharedInvite(code) {
  const previousCode = getPendingSharedInvite()
  if (previousCode) clearPendingSharedInvite(previousCode)
  document.cookie = `${cookieName}=${encodeURIComponent(code)}; Path=/; Max-Age=604800; SameSite=Lax${window.location.protocol === 'https:' ? '; Secure' : ''}`
  if (getPendingSharedInvite() !== code) throw new Error('Please enable cookies to accept this course invitation.')
}

export function clearPendingSharedInvite(code) {
  // A request in another tab must not discard a newer accepted invitation.
  if (getPendingSharedInvite() !== code) return
  const paths = new Set(['/', defaultBaseUrl, defaultBaseUrl.replace(/\/$/, '')])
  const segments = window.location.pathname.split('/').filter(Boolean)
  while (segments.length) {
    paths.add(`/${segments.join('/')}`)
    paths.add(`/${segments.join('/')}/`)
    segments.pop()
  }
  for (const path of paths) if (path) document.cookie = `${cookieName}=; Path=${path}; Max-Age=0; SameSite=Lax`
}

export function getSavedInviteError(userId) {
  try { return sessionStorage.getItem(errorKey(userId)) || null } catch { return null }
}

export function saveInviteError(userId, message) {
  try {
    if (message) sessionStorage.setItem(errorKey(userId), message)
    else sessionStorage.removeItem(errorKey(userId))
  } catch { /* The current page still displays feedback if storage is disabled. */ }
}

async function requestInviteAcceptance({ endpoint, code, method = 'GET', baseUrl = defaultBaseUrl, signal, fallback }) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timeout = setTimeout(abort, 8000)
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const query = method === 'GET' ? `?${new URLSearchParams({ shared_invite_code: code })}` : ''

  try {
    const response = await fetch(`${prefix}api/${endpoint}${query}`, {
      method, credentials: 'include', cache: 'no-store', signal: controller.signal,
      ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shared_invite_code: code }) } : {}),
    })
    if (response.status === 401 || response.status === 403) {
      const error = new Error(response.status === 403 ? 'Error: Your account cannot join this course.' : fallback)
      error.status = response.status
      throw error
    }
    const data = await response.json()
    // Local Overrides return application errors with a successful HTTP status.
    if (data?.is_valid === false || data?.error === 'Invite code is invalid') return null
    if (data?.error === 'Invite code too long') throw new InviteCodeError('tooLong')
    if (data?.error === 'Invite code not provided') throw new InviteCodeError('missing')
    if (!response.ok || !data || typeof data !== 'object' || Array.isArray(data) || data.error) throw new Error(fallback)
    return data
  } catch (error) {
    if (signal?.aborted || error?.status || error instanceof InviteCodeError) throw error
    throw new Error(fallback)
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}

export async function checkSharedInvite(options) {
  const data = await requestInviteAcceptance({ ...options, endpoint: 'check_invite_code.php', fallback: CHECK_INVITE_ERROR })
  if (data === null) return null
  if (data.is_valid !== true || typeof data.professor_first !== 'string' || !data.professor_first.trim()
    || (data.professor_last != null && typeof data.professor_last !== 'string')
    || typeof data.course_name !== 'string' || !data.course_name.trim()
    || typeof data.course_code !== 'string' || !data.course_code.trim()) throw new Error(CHECK_INVITE_ERROR)
  return data
}

export async function joinSharedInvite(options) {
  const data = await requestInviteAcceptance({ ...options, endpoint: 'join_discussion_shared_invite.php', method: 'POST', fallback: JOIN_INVITE_ERROR })
  if (data === null) throw new Error(INVALID_INVITE_ERROR)
  if (!['Joined course successfully', 'User already member of course'].includes(data.message)) throw new Error(JOIN_INVITE_ERROR)
  return data
}
