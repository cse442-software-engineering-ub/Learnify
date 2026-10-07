import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import vm from 'node:vm'

const collection = JSON.parse(readFileSync(new URL('../postman/learnify-password-reset.postman_collection.json', import.meta.url), 'utf8'))
const requests = collection.item.flatMap(folder => folder.item)
const byNumber = new Map(requests.map(item => [item.name.match(/^Test (\d+[abc]?)/)[1], item]))
const responseScript = collection.event.find(event => event.listen === 'test').script.exec.join('\n')
const invalidJSON = Symbol('non-JSON response')

// Execute the actual shipped scripts with Postman's variable precedence and
// request bodies. This is a network-free harness, not a Postman/Newman run.
function harness() {
  const config = new Map(collection.variable.map(({ key, value }) => [key, value]))
  const overrides = new Map([
    ['reset_password_url', 'https://example.test/reset'],
    ['login_url', 'https://example.test/login'],
    ['login_failure_status', '401'],
    ['invalid_token_status', '400'],
    ['expired_token_status', '410'],
    ['reused_token_status', '400'],
    ['expired_reset_token', 'expired-fixture'],
    ['unknown_email_status', '404'],
    ['unknown_email_message', 'Account not found'],
  ])
  const local = new Map()
  const runnerData = new Map()
  const globals = new Map()
  const results = []
  let skipped = false
  const variables = (map, fallback = () => undefined) => ({
    get: key => map.has(key) ? map.get(key) : fallback(key),
    set: (key, value) => map.set(key, value),
    has: key => map.has(key), unset: key => map.delete(key),
  })
  const runTest = (name, callback) => {
    try { callback(); results.push({ name, passed: true }) }
    catch (error) { results.push({ name, passed: false, error: error.message }) }
  }
  runTest.skip = name => results.push({ name, skipped: true })
  const form = []
  const headers = new Map()
  const pm = {
    environment: variables(overrides), collectionVariables: variables(config),
    iterationData: variables(runnerData), globals: variables(globals),
    variables: variables(local, key => [runnerData, overrides, config, globals].find(scope => scope.has(key))?.get(key)),
    test: runTest,
    expect: (value, hint) => ({ to: { equal: expected => assert.equal(value, expected, hint) } }),
    info: { iteration: 0 },
    execution: { skipRequest: () => { skipped = true } },
    request: {
      headers: { has: key => headers.has(key.toLowerCase()) },
      body: { urlencoded: { clear: () => { form.length = 0 }, add: value => form.push(value) } },
    },
  }
  const resolve = value => value.replace(/\{\{([^}]+)\}\}/g, (_, key) => String(pm.variables.get(key) ?? `{{${key}}}`))
  return {
    config, overrides, runnerData, globals, local, results, headers,
    get run() { return JSON.parse(local.get('_pr_run') || '{}') },
    get body() { return Object.fromEntries(form.map(({ key, value }) => [resolve(key), resolve(value)])) },
    get failures() { return results.filter(result => result.passed === false) },
    pre(number, { name, iteration } = {}) {
      const item = byNumber.get(number)
      assert.ok(item, 'Unknown test number')
      results.length = 0; skipped = false
      form.length = 0
      form.push(...structuredClone(item.request.body.urlencoded))
      pm.info.requestId = item.id
      pm.info.requestName = name ?? item.name
      if (iteration !== undefined) pm.info.iteration = iteration
      vm.runInContext(item.event[0].script.exec.join('\n'), vm.createContext({ pm }))
      return !skipped
    },
    post(code, body) {
      pm.response = { code, json: () => {
        if (body === invalidJSON) throw new SyntaxError('Not JSON')
        return body
      } }
      vm.runInContext(responseScript, vm.createContext({ pm }))
      return this.failures
    },
  }
}

function createAndConsume(h) {
  assert.ok(h.pre('1'))
  assert.deepEqual(h.post(200, { message: 'Reset request successfully created', reset_token: 'fresh-token' }), [])
  assert.ok(h.pre('2a'))
  assert.equal(h.body.reset_token, 'fresh-token')
  assert.deepEqual(h.post(200, { message: 'Password successfully changed' }), [])
}

function confirmLogin(h, response = { auth_token: 'fresh-session' }) {
  assert.ok(h.pre('2b'))
  assert.deepEqual(h.post(200, response), [])
}

test('collection covers ten scenarios, three fresh logins, and exact supplied negative inputs', () => {
  assert.equal(collection.item.length, 10)
  assert.equal(requests.length, 13)
  new vm.Script(responseScript)
  for (const item of requests) {
    assert.equal(item.request.method, 'POST')
    assert.equal(item.request.auth.type, 'noauth')
    assert.equal(item.protocolProfileBehavior.disableCookies, true)
    assert.equal(item.protocolProfileBehavior.followRedirects, false)
    new vm.Script(item.event[0].script.exec.join('\n'))
  }
  const h = harness()
  for (const [number, body] of [
    ['5', { email: '' }], ['6', {}], ['7', { email: 'janedoegmail.com' }],
    ['8', { email: 'unknownaccount123@gmail.com' }], ['10', { email: "' OR '1'='1" }],
  ]) {
    assert.ok(h.pre(number))
    assert.deepEqual(h.body, body)
  }
})

test('Test 9 replays the identical consumed token only after successful fresh login', () => {
  const h = harness()
  createAndConsume(h)
  assert.equal(h.run.generatedToken, undefined)
  assert.equal(h.pre('9a'), false)
  confirmLogin(h)
  assert.ok(h.pre('9a'))
  assert.deepEqual(h.body, { reset_token: 'fresh-token', password: 'AnotherPassword123!' })
  assert.deepEqual(h.post(400, { Error: 'Reset token already used' }), [])
  assert.ok(h.pre('9b'))
  assert.deepEqual(h.body, { email: 'janedoe@gmail.com', password: 'NewPassword123!' })
  assert.deepEqual(h.post(200, { auth_token: 'new-session' }), [])
  assert.ok(h.pre('9c'))
  assert.deepEqual(h.body, { email: 'janedoe@gmail.com', password: 'AnotherPassword123!' })
  assert.deepEqual(h.post(401, { Error: 'Invalid credentials' }), [])
  assert.equal([...h.config.keys()].some(key => key.startsWith('_pr_')), false)
  assert.equal([...h.overrides.keys()].some(key => key.startsWith('_pr_')), false)
})

test('a new run cannot consume a previous token and Test 1 resets all proof', () => {
  const h = harness()
  createAndConsume(h)
  confirmLogin(h)
  assert.ok(h.run.loginConfirmed)
  h.local.clear()
  assert.equal(h.pre('9a'), false)
  createAndConsume(h)
  confirmLogin(h)
  assert.ok(h.pre('1'))
  assert.equal(h.run.consumedToken, undefined)
  assert.equal(h.run.loginConfirmed, undefined)
  assert.equal(h.pre('2a'), false)
})

test('account, endpoint, password or iteration changes cannot reuse a captured token', () => {
  for (const [key, value] of [
    ['account_email', 'another@example.test'], ['new_password', 'ChangedConfiguration123!'],
    ['reset_password_url', 'https://other.example.test/reset'],
  ]) {
    const h = harness()
    createAndConsume(h); confirmLogin(h)
    h.overrides.set(key, value)
    assert.equal(h.pre('9a'), false, key)
    assert.ok(h.failures.length)
  }
  const h = harness()
  createAndConsume(h); confirmLogin(h)
  assert.equal(h.pre('9a', { iteration: 1 }), false)
})

test('failed reset creation cannot unlock the password change', () => {
  for (const [code, body] of [
    [500, { message: 'Reset request successfully created', reset_token: 'token' }],
    [200, { message: 'Reset request was not created', reset_token: 'token' }],
    [200, { message: 'Reset request successfully created', reset_token: '' }],
    [200, { message: 'Reset request successfully created' }],
    [200, invalidJSON], [200, []], [200, null],
  ]) {
    const h = harness()
    assert.ok(h.pre('1'))
    assert.ok(h.post(code, body).length)
    assert.equal(h.pre('2a'), false)
  }
})

test('negated success messages and failed password changes cannot enable login or replay', () => {
  for (const message of ['Password was not changed', "Password wasn't changed", 'Password change was unsuccessful', 'Password cannot be changed', 'Password change failed']) {
    const h = harness()
    h.pre('1'); h.post(200, { message: 'Reset request successfully created', reset_token: 'token' })
    h.pre('2a')
    assert.ok(h.post(200, { message }).length, message)
    assert.equal(h.run.consumedToken, undefined)
    assert.equal(h.pre('2b'), false)
    assert.equal(h.pre('9a'), false)
  }
})

test('failed repeated login clears earlier confirmation', () => {
  const h = harness()
  createAndConsume(h); confirmLogin(h)
  assert.ok(h.pre('2b'))
  assert.ok(h.post(401, { Error: 'Invalid credentials' }).length)
  assert.equal(h.run.loginConfirmed, undefined)
  assert.equal(h.pre('9a'), false)
})

test('contradictory success and error responses never unlock dependent requests', () => {
  const h = harness()
  h.pre('1')
  assert.ok(h.post(200, { message: 'Reset request successfully created', reset_token: 'token', Error: 'Database failure' }).length)
  assert.equal(h.pre('2a'), false)
  createAndConsume(h)
  h.pre('2b')
  assert.ok(h.post(200, { auth_token: 'session', success: false }).length)
  assert.equal(h.pre('9a'), false)
})

test('fresh login rejects HTTP 200 without a real authentication token', () => {
  for (const evidence of [undefined, null, false, true, 1, 0, [], {}, '', ' ', 'false', 'null', 'undefined', 'true']) {
    const h = harness()
    createAndConsume(h)
    assert.ok(h.pre('2b'))
    assert.ok(h.post(200, { auth_token: evidence }).length)
    assert.equal(h.pre('9a'), false)
  }
})

test('boolean login success flag is matched with its configured type', () => {
  const h = harness()
  h.overrides.set('login_success_mode', 'value')
  h.overrides.set('login_success_path', 'data.authenticated')
  createAndConsume(h)
  h.pre('2b')
  assert.ok(h.post(200, { data: { authenticated: 'true' } }).length)
  confirmLogin(h, { data: { authenticated: true } })
  assert.ok(h.run.loginConfirmed)
})

test('missing or malformed exact rejection status prevents the request', () => {
  for (const value of ['', '4xx', 'NaN', '400.0', '200', '399', '500', '400oops']) {
    const h = harness()
    h.overrides.set('invalid_token_status', value)
    assert.equal(h.pre('3'), false, value)
    assert.equal(h.failures.length, 1)
  }
  const h = harness()
  h.pre('4')
  assert.ok(h.post(400, { Error: 'Reset token expired' }).length)
})

test('strict supplied-token mismatch blocks later consumption', () => {
  const h = harness()
  h.overrides.set('expected_reset_token', 'specific-fixture')
  h.pre('1')
  assert.ok(h.post(200, { message: 'Reset request successfully created', reset_token: 'different-token' }).length)
  assert.equal(h.pre('2a'), false)
})

test('renaming a request does not change its test logic', () => {
  const h = harness()
  assert.ok(h.pre('7', { name: 'My renamed request' }))
  assert.deepEqual(h.post(400, { Error: 'Invalid email' }), [])
})

test('Runner data cannot override email, password or token, and reserved state is rejected', () => {
  const h = harness()
  h.runnerData.set('account_email', 'wrong@example.test')
  h.runnerData.set('new_password', 'WrongPassword123!')
  createAndConsume(h)
  assert.ok(h.pre('2b'))
  assert.deepEqual(h.body, { email: 'janedoe@gmail.com', password: 'NewPassword123!' })
  for (const scope of ['config', 'overrides', 'runnerData', 'globals']) {
    const other = harness()
    other[scope].set('_pr_run', '{}')
    assert.equal(other.pre('1'), false)
  }
})

test('missing endpoints, identical replay passwords and authenticated headers prevent requests', () => {
  const h = harness()
  h.overrides.set('reset_password_url', '')
  assert.equal(h.pre('3'), false)
  h.overrides.set('reset_password_url', 'https://example.test/<forgot_password.php>')
  assert.equal(h.pre('3'), false)
  const other = harness()
  other.overrides.set('rejected_password', 'NewPassword123!')
  createAndConsume(other); confirmLogin(other)
  assert.equal(other.pre('9a'), false)
  for (const header of ['cookie', 'authorization']) {
    const authenticated = harness()
    authenticated.headers.set(header, 'unrelated-session')
    assert.equal(authenticated.pre('1'), false)
  }
})

test('unknown-account and token-error responses cannot disclose nested reset tokens', () => {
  for (const [number, code, body] of [
    ['8', 404, { message: 'Account not found', data: { resetToken: 'other-account-token' } }],
    ['3', 400, { Error: 'Invalid reset token', data: { reset_code: 'exposed-token' } }],
  ]) {
    const h = harness()
    assert.ok(h.pre(number))
    assert.ok(h.post(code, body).length)
  }
})

test('positive email wording is not accepted as an email validation error', () => {
  for (const number of ['7', '10']) {
    const h = harness()
    h.pre(number)
    assert.ok(h.post(400, { Error: 'The email is valid' }).length)
  }
})

test('configured messages and nested response paths check the actual response contract', () => {
  const h = harness()
  h.overrides.set('error_message_path', 'error.detail')
  h.overrides.set('invalid_email_message', 'Email syntax rejected.')
  h.pre('7')
  assert.deepEqual(h.post(400, { error: { detail: 'Email syntax rejected.' } }), [])
  h.pre('7')
  assert.ok(h.post(400, { error: { detail: 'Another rejection.' } }).length)
})

test('unexpected successful replay blocks its dependent login checks', () => {
  const h = harness()
  createAndConsume(h); confirmLogin(h)
  assert.ok(h.pre('9a'))
  assert.ok(h.post(200, { message: 'Password successfully changed' }).length)
  assert.equal(h.pre('9b'), false)
  assert.equal(h.pre('9c'), false)
})

test('replay password authentication failure requires status and error evidence', () => {
  const h = harness()
  createAndConsume(h); confirmLogin(h)
  h.pre('9a'); h.post(400, { Error: 'Reset token already used' })
  h.pre('9c')
  assert.ok(h.post(200, { auth_token: 'wrong-password-session' }).length)
  h.pre('9c')
  assert.ok(h.post(401, {}).length)
  h.pre('9c')
  assert.ok(h.post(401, { auth_token: {}, Error: 'Invalid credentials' }).length)
})

test('negative scenarios preserve all manual verification requirements as skipped', () => {
  const h = harness()
  for (const [number, code, body] of [
    ['3', 400, { Error: 'Invalid reset token' }],
    ['4', 410, { Error: 'Reset token expired' }],
    ['5', 400, { Error: 'Please provide an email' }],
    ['6', 400, { Error: 'Email is required' }],
    ['7', 400, { Error: 'Not a valid email' }],
    ['8', 404, { message: 'Account not found' }],
    ['10', 400, { Error: 'Invalid email' }],
  ]) {
    assert.ok(h.pre(number))
    assert.deepEqual(h.post(code, body), [])
    if (['3', '4', '8', '10'].includes(number)) {
      assert.ok(h.results.some(result => result.skipped && result.name.startsWith('MANUAL:')))
    }
  }
})

test('regeneration preserves local settings and produces deterministic, shareable artifacts', () => {
  const workspace = fileURLToPath(new URL('../', import.meta.url))
  const cache = resolve(workspace, '.cache')
  mkdirSync(cache, { recursive: true })
  const fixture = mkdtempSync(resolve(cache, 'password-reset-generator-'))
  assert.ok(fixture.startsWith(cache + sep))
  try {
    mkdirSync(resolve(fixture, 'scripts'))
    mkdirSync(resolve(fixture, 'postman'))
    const script = resolve(fixture, 'scripts/generate-password-reset-postman.mjs')
    copyFileSync(new URL('../scripts/generate-password-reset-postman.mjs', import.meta.url), script)
    const localFile = resolve(fixture, 'postman/learnify-password-reset.local.postman_environment.json')
    const custom = [
      { key: 'login_url', value: 'https://configured.example.test/login', enabled: true, type: 'default' },
      { key: 'expected_reset_token', value: '', enabled: true, type: 'secret' },
      { key: 'created_message', value: 'Custom disabled setting', enabled: false, type: 'default' },
    ]
    writeFileSync(localFile, JSON.stringify({ id: 'existing-environment', name: 'Existing configuration', values: custom }))
    execFileSync(process.execPath, [script], { cwd: fixture })
    const first = readFileSync(localFile, 'utf8')
    const saved = JSON.parse(first)
    assert.equal(saved.name, 'Existing configuration')
    for (const variable of custom) assert.deepEqual(saved.values.find(value => value.key === variable.key), variable)
    execFileSync(process.execPath, [script], { cwd: fixture })
    assert.equal(readFileSync(localFile, 'utf8'), first)
    assert.equal(readFileSync(resolve(fixture, 'postman/learnify-password-reset.postman_collection.json'), 'utf8'), JSON.stringify(collection, null, 2) + '\n')
    const example = JSON.parse(readFileSync(resolve(fixture, 'postman/learnify-password-reset.postman_environment.json'), 'utf8'))
    for (const key of ['expired_reset_token', 'expected_reset_token']) assert.equal(example.values.find(value => value.key === key).value, '')
  } finally {
    // Check the resolved deletion target is inside this workspace's task cache.
    assert.ok(resolve(fixture).startsWith(cache + sep))
    rmSync(fixture, { recursive: true, force: true })
  }
})
