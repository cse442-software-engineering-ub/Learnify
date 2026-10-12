
export const DEMO_TOKEN = '0047fed1835a6c684eb5f5ecf212b0e34e6f7048f128a7746815f233dce58deb'
export const INVALID_TOKEN_MESSAGE = 'Sorry, this verification code is invalid'
const STATE_KEY = 'learnify.demo.auth.v1'
const SESSION_KEY = 'learnify.demo.session.v1'

export class AuthError extends Error {
  constructor(message, code = 'REQUEST_FAILED') {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

export function validatePassword(password) {
  if (!password) return 'Please enter a new password.'
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'Use at least 8 characters, including uppercase, lowercase, a number, and a symbol.'
  }
  return ''
}

async function hashPassword(password, cryptoProvider) {
  const digest = await cryptoProvider.subtle.digest('SHA-256', new TextEncoder().encode(password))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

// Browser-only test adapter. Production credentials, tokens, and email must be
// managed by the server via createApiAuthService, never by this adapter.
export function createDemoAuthService({ storage, sessionStorage, cryptoProvider = globalThis.crypto, now = Date.now }) {
  function readState() {
    try { return JSON.parse(storage.getItem(STATE_KEY)) } catch {
      throw new AuthError('Demo account data could not be read. Clear the demo data and try again.')
    }
  }
  function writeState(state) {
    try { storage.setItem(STATE_KEY, JSON.stringify(state)) } catch {
      throw new AuthError('Your browser could not save the account update. Allow local storage and try again.')
    }
  }
  async function getState() {
    let state = readState()
    if (!state) {
      const passwordHash = await hashPassword('password', cryptoProvider)
      // Re-read after hashing to avoid overwriting another request's state.
      state = readState()
      if (!state) {
        state = {
          accounts: [
            { id: 'john', username: 'JohnDoe', email: 'darrenhui05@gmail.com', aliases: ['johndoe@gmail.com'], confirmed: true, passwordHash },
            { id: 'unconfirmed', username: 'UnconfirmedUser', email: 'unconfirmed@gmail.com', aliases: [], confirmed: false, passwordHash },
          ],
          tokens: {
            [DEMO_TOKEN]: { accountId: 'john', expiresAt: now() + 30 * 60 * 1000, used: false },
            'expired-token': { accountId: 'john', expiresAt: now() - 1, used: false },
          },
        }
        writeState(state)
      }
    }
    const temporaryAccount = state.accounts.find(account => account.id === 'john')
    if (temporaryAccount?.email === 'johndoe@gmail.com') {
      temporaryAccount.email = 'darrenhui05@gmail.com'
      temporaryAccount.aliases = ['johndoe@gmail.com']
      writeState(state)
    }
    return state
  }
  function findAccount(state, identifier) {
    const input = identifier.trim().toLowerCase()
    return state.accounts.find(a => [a.email, a.username, ...a.aliases].some(value => value.toLowerCase() === input))
  }
  function validToken(state, token) {
    if (typeof token !== 'string' || !Object.hasOwn(state.tokens, token)) return null
    const record = state.tokens[token]
    const account = state.accounts.find(a => a.id === record.accountId)
    return !record.used && record.expiresAt > now() && account?.confirmed ? record : null
  }
  function userDetails(account) {
    return { id: account.id, username: account.username, email: account.email }
  }
  return {
    isDemo: true,
    async requestReset(email) {
      const state = await getState()
      const account = findAccount(state, email)
      if (!account) throw new AuthError('We could not find an account with that email.', 'ACCOUNT_NOT_FOUND')
      if (!account.confirmed) throw new AuthError('Please complete account verification before resetting your password. Check your original verification email.', 'ACCOUNT_UNCONFIRMED')
      const token = Array.from(cryptoProvider.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')
      const code = String(cryptoProvider.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
      state.tokens[token] = { accountId: account.id, email: email.trim().toLowerCase(), code, expiresAt: now() + 30 * 60 * 1000, used: false }
      writeState(state)
      return { requestId: token, demoEmail: { code, token } }
    },
    async verifyCode(requestId, code) {
      const state = await getState()
      const record = validToken(state, requestId)
      if (!record?.code || record.code !== code.trim()) throw new AuthError(INVALID_TOKEN_MESSAGE, 'INVALID_TOKEN')
      return { token: requestId }
    },
    async validateToken(token) {
      const state = await getState()
      if (!validToken(state, token)) throw new AuthError(INVALID_TOKEN_MESSAGE, 'INVALID_TOKEN')
      return { valid: true }
    },
    async resetPassword(token, password) {
      const error = validatePassword(password)
      if (error) throw new AuthError(error, 'PASSWORD_INVALID')
      const passwordHash = await hashPassword(password, cryptoProvider)
      // Revalidate immediately before committing, including after the async hash.
      const state = await getState()
      const record = validToken(state, token)
      if (!record) throw new AuthError(INVALID_TOKEN_MESSAGE, 'INVALID_TOKEN')
      const account = state.accounts.find(a => a.id === record.accountId)
      account.passwordHash = passwordHash
      for (const entry of Object.values(state.tokens)) if (entry.accountId === account.id) entry.used = true
      writeState(state)
      sessionStorage.removeItem(SESSION_KEY)
      return { success: true }
    },
    async login(identifier, password) {
      const passwordHash = await hashPassword(password, cryptoProvider)
      const state = await getState()
      const account = findAccount(state, identifier)
      if (!account || account.passwordHash !== passwordHash) throw new AuthError('Incorrect email or password. Please try again.', 'INVALID_CREDENTIALS')
      if (!account.confirmed) throw new AuthError('Please complete account verification before logging in.', 'ACCOUNT_UNCONFIRMED')
      const user = userDetails(account)
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user))
      return { user }
    },
    async getCurrentUser() {
      const user = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
      const state = await getState()
      const account = state.accounts.find(a => a.id === user?.id && a.confirmed)
      return account ? userDetails(account) : null
    },
    async logout() { sessionStorage.removeItem(SESSION_KEY) },
  }
}

export function createApiAuthService(baseUrl, fetcher = globalThis.fetch) {
  async function request(endpoint, body, method = 'POST') {
    let response
    try {
      response = await fetcher(baseUrl.replace(/\/$/, '') + endpoint, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
      })
    } catch {
      throw new AuthError('Unable to connect. Please check your connection and try again.', 'NETWORK_ERROR')
    }
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new AuthError(data?.message || 'Something went wrong. Please try again.', data?.code)
    if (!data) throw new AuthError('The server returned an unexpected response. Please try again.')
    return data
  }
  return {
    isDemo: false,
    requestReset: email => request('/forgot-password', { email }),
    verifyCode: (requestId, code) => request('/verify-reset-code', { requestId, code }),
    validateToken: token => request('/validate-reset-token', { token }),
    resetPassword: (token, password) => request('/reset-password', { token, password }),
    login: (email, password) => request('/login', { email, password }),
    async getCurrentUser() {
      try { return (await request('/me', undefined, 'GET')).user } catch (error) {
        if (error.code === 'UNAUTHENTICATED') return null
        throw error
      }
    },
    logout: () => request('/logout', {}),
  }
}
