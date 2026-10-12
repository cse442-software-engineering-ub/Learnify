
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { DEMO_TOKEN, INVALID_TOKEN_MESSAGE } from '../src/authService.js'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const baseUrl = process.env.LEARNIFY_TEST_URL || 'http://127.0.0.1:5173'
let browser
before(async () => {
  browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
  })
})
after(async () => { await browser?.close() })

async function freshPage(t, viewport = { width: 1280, height: 788 }) {
  const context = await browser.newContext({ viewport })
  t.after(() => context.close())
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(() => assert.deepEqual(errors, [], 'no uncaught browser errors'))
  return page
}
async function openValid(page, extra = '') {
  await page.goto(baseUrl + '/reset-password?reset-token=' + DEMO_TOKEN + extra)
  await page.getByLabel('New Password', { exact: true }).waitFor()
}
async function login(page, password) {
  await page.getByLabel('Email or Username').fill('johndoe@gmail.com')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log In', exact: true }).click()
}
async function requestCode(page, email = 'darrenhui05@gmail.com') {
  await page.goto(baseUrl + '/login')
  await page.getByRole('link', { name: 'Forgot Password?' }).click()
  await page.getByLabel('Email:', { exact: true }).fill(email)
  await page.getByRole('button', { name: 'Send Reset Link' }).click()
  await page.getByRole('heading', { name: 'Check Your Email' }).waitFor()
  assert.ok((await page.getByRole('status').textContent()).includes(email))
  return page.evaluate(() => JSON.parse(sessionStorage.getItem('learnify.resetRequest')).demoEmail.code)
}

test('tasks 1 and 9 + story 4: reset, success redirect, reject old password, accept new password, reject reuse', async t => {
  const page = await freshPage(t)
  await openValid(page)
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.getByLabel('New Password', { exact: true }).fill('NewPassword123!')
  await page.getByRole('button', { name: 'Reset Password', exact: true }).click()
  await page.getByRole('heading', { name: 'Password Updated!' }).waitFor()
  assert.ok(new URL(page.url()).pathname.endsWith('/login'))
  await page.getByRole('button', { name: 'Back to Login' }).click()
  await login(page, 'password')
  await page.getByRole('alert').filter({ hasText: 'Incorrect email or password' }).waitFor()
  await login(page, 'NewPassword123!')
  await page.getByRole('heading', { name: 'Welcome, JohnDoe!' }).waitFor()
  await page.goto(baseUrl + '/reset-password?reset-token=' + DEMO_TOKEN)
  await page.getByRole('alert').filter({ hasText: INVALID_TOKEN_MESSAGE }).waitFor()
  assert.equal(await page.getByLabel('New Password', { exact: true }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Reset Password', exact: true }).count(), 0)
})

test('tasks 2 and 3: valid form stays usable after refresh', async t => {
  const page = await freshPage(t)
  await openValid(page)
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.reload()
  await page.getByLabel('New Password', { exact: true }).waitFor()
  assert.equal(await page.getByRole('alert').count(), 0)
  await page.getByLabel('New Password', { exact: true }).fill('NewPassword123!')
  assert.equal(await page.getByLabel('New Password', { exact: true }).inputValue(), 'NewPassword123!')
  assert.ok(await page.getByRole('button', { name: 'Reset Password', exact: true }).isVisible())
})

for (const [name, route] of [
  ['task 4: invalid token', '/reset-password?reset-token=invalid123'],
  ['task 5: expired token', '/reset-password?reset-token=expired-token'],
  ['task 6: missing token', '/reset-password'],
  ['task 7: modified token', '/reset-password?reset-token=' + DEMO_TOKEN.slice(0, -1) + 'a'],
]) {
  test(name + ' hides password and submit controls', async t => {
    const page = await freshPage(t)
    await page.goto(baseUrl + route)
    await page.getByRole('alert').filter({ hasText: INVALID_TOKEN_MESSAGE }).waitFor()
    assert.equal(await page.getByLabel('New Password', { exact: true }).count(), 0)
    assert.equal(await page.getByRole('button', { name: 'Reset Password', exact: true }).count(), 0)
    await page.getByRole('button', { name: 'Request New Link' }).click()
    await page.getByLabel('Email:', { exact: true }).waitFor()
  })
}

test('task 8: empty password shows field error and stays on reset page', async t => {
  const page = await freshPage(t)
  await openValid(page)
  await page.getByRole('button', { name: 'Reset Password', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: 'Please enter a new password.' }).waitFor()
  assert.ok(new URL(page.url()).pathname.endsWith('/reset-password'))
  assert.equal(await page.getByLabel('New Password', { exact: true }).getAttribute('aria-invalid'), 'true')
  await page.reload()
  await page.getByLabel('New Password', { exact: true }).waitFor()
  assert.equal(await page.getByRole('alert').count(), 0)
})

test('story 1: email, correct code, matching passwords and successful login', async t => {
  const page = await freshPage(t)
  const code = await requestCode(page)
  await page.getByLabel('Verification Code').fill(code)
  await page.getByRole('button', { name: 'Verify Code', exact: true }).click()
  await page.getByLabel('New Password', { exact: true }).fill('NewPassword123!')
  await page.getByLabel('Confirm New Password').fill('NewPassword123!')
  await page.getByRole('button', { name: 'Reset Password', exact: true }).click()
  await page.getByRole('heading', { name: 'Password Updated!' }).waitFor()
  await page.getByRole('button', { name: 'Back to Login' }).click()
  await login(page, 'NewPassword123!')
  await page.getByRole('heading', { name: 'Welcome, JohnDoe!' }).waitFor()
})

test('story 2: incorrect code cannot open password form and old login still works', async t => {
  const page = await freshPage(t)
  await requestCode(page)
  await page.getByLabel('Verification Code').fill('wrong-code')
  await page.getByRole('button', { name: 'Verify Code', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: INVALID_TOKEN_MESSAGE }).waitFor()
  assert.equal(await page.getByLabel('New Password', { exact: true }).count(), 0)
  await page.getByRole('link', { name: 'Log in', exact: true }).click()
  await login(page, 'password')
  await page.getByRole('heading', { name: 'Welcome, JohnDoe!' }).waitFor()
})

test('story 3: unconfirmed email explains verification and cannot reset', async t => {
  const page = await freshPage(t)
  await page.goto(baseUrl + '/forgot-password')
  await page.getByLabel('Email:', { exact: true }).fill('unconfirmed@gmail.com')
  await page.getByRole('button', { name: 'Send Reset Link' }).click()
  await page.getByRole('alert').filter({ hasText: 'Please complete account verification' }).waitFor()
  assert.equal(await page.getByLabel('New Password', { exact: true }).count(), 0)
  assert.ok(new URL(page.url()).pathname.endsWith('/forgot-password'))
})

test('mismatched confirmation cannot change the password', async t => {
  const page = await freshPage(t)
  const code = await requestCode(page)
  await page.getByLabel('Verification Code').fill(code)
  await page.getByRole('button', { name: 'Verify Code', exact: true }).click()
  await page.getByLabel('New Password', { exact: true }).fill('NewPassword123!')
  await page.getByLabel('Confirm New Password').fill('DifferentPassword123!')
  await page.getByRole('button', { name: 'Reset Password', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: 'Your passwords do not match.' }).waitFor()
  await page.getByRole('link', { name: 'Log in', exact: true }).click()
  await login(page, 'password')
  await page.getByRole('heading', { name: 'Welcome, JohnDoe!' }).waitFor()
})

for (const viewport of [{ width: 1280, height: 788 }, { width: 360, height: 788 }, { width: 320, height: 640 }, { width: 820, height: 788 }]) {
  test('responsive form fits at ' + viewport.width + 'px', async t => {
    const page = await freshPage(t, viewport)
    await openValid(page)
    const box = await page.locator('.auth-card').boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= viewport.width)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    if (viewport.width === 1280) assert.deepEqual(box, { x: 699, y: 260, width: 446, height: 344 })
    if (viewport.width === 360) assert.deepEqual(box, { x: 18, y: 234, width: 324, height: 344 })
  })
}
