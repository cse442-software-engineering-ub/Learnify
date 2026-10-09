import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestPasswordReset, resetPassword } from '../src/password-reset.js'

test('forgot-password posts JSON to the deployment prefix and shows the server message', async () => {
  let sent
  const message = await requestPasswordReset('  janedoe@gmail.com  ', {
    baseUrl: '/CSE442/2026-Fall/cse-442t/',
    fetchImpl: async (url, options) => {
      sent = { url, ...options }
      return { ok: true, json: async () => ({ message: 'Reset request successfully created', reset_token: 'secret' }) }
    },
  })
  assert.equal(sent.url, '/CSE442/2026-Fall/cse-442t/api/forgot_password.php')
  assert.equal(sent.method, 'POST')
  assert.equal(sent.credentials, 'omit')
  assert.equal(sent.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(sent.body), { email: 'janedoe@gmail.com' })
  assert.equal(message, 'Reset request successfully created')
})

test('reset-password sends the token and exact new password without trimming', async () => {
  await resetPassword('a'.repeat(64), ' NewPassword123! ', {
    fetchImpl: async (url, options) => {
      assert.equal(url, '/api/reset_password.php')
      assert.deepEqual(JSON.parse(options.body), { reset_token: 'a'.repeat(64), password: ' NewPassword123! ' })
      return { ok: true, json: async () => ({ message: 'Password was successfully changed' }) }
    },
  })
})

test('expired, invalid, reused and rate-limited errors reach the form', async () => {
  for (const error of ['Reset token has expired', 'Reset token is invalid', 'Reset token has already been used', 'Too many requests. Please try again later']) {
    await assert.rejects(resetPassword('token', 'NewPassword123!', {
      fetchImpl: async () => ({ ok: false, json: async () => ({ Error: error }) }),
    }), { message: error })
  }
})

test('connection failure, non-JSON and contradictory success cannot look successful', async () => {
  for (const fetchImpl of [
    async () => { throw new Error('network') },
    async () => ({ ok: true, json: async () => { throw new Error('HTML') } }),
    async () => ({ ok: true, json: async () => ({}) }),
    async () => ({ ok: true, json: async () => ({ message: 'Success', Error: 'Failed' }) }),
  ]) await assert.rejects(requestPasswordReset('janedoe@gmail.com', { fetchImpl }))
})
