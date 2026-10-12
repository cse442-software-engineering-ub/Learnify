
import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { createDemoAuthService, createApiAuthService, DEMO_TOKEN, INVALID_TOKEN_MESSAGE, validatePassword } from '../src/authService.js'

function storage() {
  const items = new Map()
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: key => items.delete(key) }
}
function fixture() {
  let clock = 1000000
  const local = storage()
  const session = storage()
  const create = () => createDemoAuthService({ storage: local, sessionStorage: session, cryptoProvider: webcrypto, now: () => clock })
  return { auth: create(), refresh: create, advance: ms => { clock += ms } }
}
const isInvalid = error => error.code === 'INVALID_TOKEN' && error.message === INVALID_TOKEN_MESSAGE

test('task 1: valid email token changes password, allows both supplied account emails, rejects old password', async () => {
  const { auth } = fixture()
  await auth.validateToken(DEMO_TOKEN)
  await auth.resetPassword(DEMO_TOKEN, 'NewPassword123!')
  assert.equal((await auth.login('johndoe@gmail.com', 'NewPassword123!')).user.username, 'JohnDoe')
  assert.equal((await auth.login('darrenhui05@gmail.com', 'NewPassword123!')).user.username, 'JohnDoe')
  await assert.rejects(auth.login('johndoe@gmail.com', 'password'), { code: 'INVALID_CREDENTIALS' })
})
test('task 2: validating a token never consumes it', async () => {
  const { auth } = fixture()
  for (let i = 0; i < 3; i++) assert.deepEqual(await auth.validateToken(DEMO_TOKEN), { valid: true })
})
test('task 3: unused token remains valid after recreating the service on refresh', async () => {
  const f = fixture()
  await f.auth.validateToken(DEMO_TOKEN)
  assert.deepEqual(await f.refresh().validateToken(DEMO_TOKEN), { valid: true })
})
for (const [description, token] of [
  ['task 4: arbitrary invalid token', 'invalid123'],
  ['task 5: expired token', 'expired-token'],
  ['task 6: missing token', null],
  ['task 7: modified token', DEMO_TOKEN.slice(0, -1) + 'a'],
  ['empty token', ''],
  ['inherited object property', 'toString'],
]) {
  test(description + ' cannot validate or reset', async () => {
    const { auth } = fixture()
    await assert.rejects(auth.validateToken(token), isInvalid)
    await assert.rejects(auth.resetPassword(token, 'NewPassword123!'), isInvalid)
    assert.equal((await auth.login('JohnDoe', 'password')).user.username, 'JohnDoe')
  })
}
test('task 8: empty password leaves token and old password intact', async () => {
  const { auth } = fixture()
  await assert.rejects(auth.resetPassword(DEMO_TOKEN, ''), { code: 'PASSWORD_INVALID', message: 'Please enter a new password.' })
  await auth.validateToken(DEMO_TOKEN)
  await auth.login('JohnDoe', 'password')
})
test('task 9: used token stays invalid across refresh', async () => {
  const f = fixture()
  await f.auth.resetPassword(DEMO_TOKEN, 'NewPassword123!')
  await assert.rejects(f.refresh().validateToken(DEMO_TOKEN), isInvalid)
  await assert.rejects(f.refresh().resetPassword(DEMO_TOKEN, 'AnotherPassword123!'), isInvalid)
})
test('story 1: request, verify correct code, reset and log in', async () => {
  const { auth } = fixture()
  const request = await auth.requestReset('darrenhui05@gmail.com')
  const { token } = await auth.verifyCode(request.requestId, request.demoEmail.code)
  await auth.resetPassword(token, 'NewPassword123!')
  await auth.login('johndoe@gmail.com', 'NewPassword123!')
})
test('story 2: wrong verification code preserves existing password', async () => {
  const { auth } = fixture()
  const request = await auth.requestReset('johndoe@gmail.com')
  await assert.rejects(auth.verifyCode(request.requestId, 'wrong-code'), isInvalid)
  await auth.login('JohnDoe', 'password')
})
test('story 3: unconfirmed email cannot request a reset', async () => {
  const { auth } = fixture()
  await assert.rejects(auth.requestReset('unconfirmed@gmail.com'), { code: 'ACCOUNT_UNCONFIRMED' })
})
test('unknown email cannot request a reset', async () => {
  const { auth } = fixture()
  await assert.rejects(auth.requestReset('missing@example.com'), { code: 'ACCOUNT_NOT_FOUND' })
})
test('expiry is rechecked at submission even after successful validation', async () => {
  const f = fixture()
  await f.auth.validateToken(DEMO_TOKEN)
  f.advance(30 * 60 * 1000)
  await assert.rejects(f.auth.resetPassword(DEMO_TOKEN, 'NewPassword123!'), isInvalid)
  await f.auth.login('JohnDoe', 'password')
})
test('reset invalidates all outstanding tokens for that account', async () => {
  const { auth } = fixture()
  const other = await auth.requestReset('johndoe@gmail.com')
  await auth.resetPassword(DEMO_TOKEN, 'NewPassword123!')
  await assert.rejects(auth.validateToken(other.demoEmail.token), isInvalid)
})
test('refresh preserves the new password and session; logout ends the session', async () => {
  const f = fixture()
  await f.auth.resetPassword(DEMO_TOKEN, 'NewPassword123!')
  await f.auth.login('JohnDoe', 'NewPassword123!')
  assert.equal((await f.refresh().getCurrentUser()).username, 'JohnDoe')
  await f.auth.logout()
  assert.equal(await f.auth.getCurrentUser(), null)
})
test('password validation rejects weak values and accepts the task password', () => {
  for (const value of ['', 'short', 'abcdefgh', 'Password123', 'PASSWORD123!', 'password123!', 'Password!!!']) assert.ok(validatePassword(value))
  assert.equal(validatePassword('NewPassword123!'), '')
})
test('production adapter sends the exact token to the backend with credentials', async () => {
  let captured
  const auth = createApiAuthService('/api/auth/', async (url, options) => {
    captured = { url, options }
    return new Response(JSON.stringify({ valid: true }), { status: 200 })
  })
  await auth.validateToken(DEMO_TOKEN)
  assert.equal(captured.url, '/api/auth/validate-reset-token')
  assert.equal(captured.options.credentials, 'include')
  assert.deepEqual(JSON.parse(captured.options.body), { token: DEMO_TOKEN })
})
test('backend invalid-token response preserves the acceptance-test error', async () => {
  const auth = createApiAuthService('/api/auth', async () => new Response(JSON.stringify({ message: INVALID_TOKEN_MESSAGE, code: 'INVALID_TOKEN' }), { status: 400 }))
  await assert.rejects(auth.validateToken('invalid123'), isInvalid)
})
test('network errors do not masquerade as invalid tokens', async () => {
  const auth = createApiAuthService('/api/auth', async () => { throw new Error('offline') })
  await assert.rejects(auth.validateToken(DEMO_TOKEN), { code: 'NETWORK_ERROR' })
})
