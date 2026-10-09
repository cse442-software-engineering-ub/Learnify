import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'

const collection = JSON.parse(readFileSync('postman/learnify-email.postman_collection.json', 'utf8'))
const environment = JSON.parse(readFileSync('postman/learnify-email.local.postman_environment.json', 'utf8'))
const longEmail = 'sdkjfiujsedfkasdjkdjaslkdhjikjqawnoujdojawodjawoidjoiawjdoiaokjsdfkjsjfoisadoifdjsaiodjaspodjasjdoiasjdsajdasjdiojasdjasodjasjdsauigjnsehgiorjgoiuwjergoiwsjnfoisdmnviuojnwseofpijwqeiornwsegfnhweofgjweiunhfwoeihfowiejfiuwenfiowejfoiejnowinmfouiewnfoijwsedfunwseopfijweopif@gmail.com'
const quotedEmail = "\" ' WHERE user_id=0; UPDATE " + String.fromCharCode(96) + "user" + String.fromCharCode(96) + " SET email=''; /*\"@gmail.com"
const expectedEmails = ['cookierun@gmail.com', ' ', longEmail, 'jetgmail.com', 'jetross@', undefined, '67', '', quotedEmail, 'cookierun@gmail.com']
const expectedStatuses = [200, 400, 400, 400, 400, 400, 400, 400, 200, 401]
const expectedBodies = [
  { previous_email: 'janedoe@gmail.com', email: 'cookierun@gmail.com' },
  { Error: 'Please enter a valid email' },
  { Error: 'Max of 254 characters allowed for email' },
  { Error: 'Not a valid email' },
  { Error: 'Not a valid email' },
  { Error: 'Please provide an email' },
  { Error: 'Integer input detected' },
  { Error: 'Please provide an email' },
  { previous_email: 'Prince@buffalo.edu', email: quotedEmail },
  undefined,
]
const variables = new Map([...collection.variable, ...environment.values].map(({ key, value }) => [key, value]))
const canonical = (value) => JSON.parse(JSON.stringify(value))
const replaceVariables = (value) => value.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
  assert.ok(variables.has(key), 'Referenced variable exists: ' + key)
  return variables.get(key)
})
function execute(item, status, body, cookieOverride = false, malformed = false) {
  const results = []
  const pm = {
    test(name, callback) {
      try { callback(); results.push({ name, passed: true }) }
      catch (error) { results.push({ name, passed: false, error: error.message }) }
    },
    response: {
      to: { have: { status(expected) { assert.equal(status, expected) } } },
      json() {
        if (malformed) return JSON.parse('{')
        return body
      },
    },
    request: {
      headers: {
        has(key) {
          return cookieOverride && key.toLowerCase() === 'cookie'
            || item.request.header.some((header) => header.key.toLowerCase() === key.toLowerCase() && !header.disabled)
        },
      },
    },
    expect(value) {
      return {
        to: {
          equal(expected) { assert.equal(value, expected) },
          deep: { equal(expected) { assert.deepEqual(canonical(value), canonical(expected)) } },
        },
      }
    },
  }
  const script = item.event.find((event) => event.listen === 'test').script.exec.join('\n')
  new Script(script, { filename: item.name }).runInNewContext({ pm }, { timeout: 1000 })
  return results
}

assert.equal(collection.info.schema, 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json')
assert.equal(collection.item.length, 10)
assert.equal(collection.auth.type, 'noauth')
assert.equal(environment._postman_variable_scope, 'environment')
assert.equal(environment.values.length, 9)
assert.equal(new Set(environment.values.map(({ key }) => key)).size, 9)
assert.equal(longEmail.length, 281)
let passedAssertions = 0
let negativeChecks = 0
let guardedTokens = 0

for (const [index, item] of collection.item.entries()) {
  const number = index + 1
  assert.ok(item.name.startsWith('Test ' + number + ' - '))
  assert.equal(item.request.method, 'PATCH')
  assert.equal(item.request.auth.type, 'noauth')
  assert.equal(item.protocolProfileBehavior.disableCookies, true)
  assert.equal(item.protocolProfileBehavior.followRedirects, false)
  assert.equal(item.protocolProfileBehavior.disableUrlEncoding, false)
  assert.equal(item.request.body, undefined)
  const url = new URL(replaceVariables(item.request.url.raw))
  assert.equal(url.origin + url.pathname, 'https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/api/patch_email.php')
  if (expectedEmails[index] === undefined) {
    assert.equal(item.request.url.query.length, 0)
    assert.equal(url.search, '')
  } else {
    assert.deepEqual(item.request.url.query, [{ key: 'email', value: expectedEmails[index] }])
    assert.equal(url.searchParams.get('email'), expectedEmails[index])
    assert.equal([...url.searchParams].length, 1)
  }
  if (number < 10) {
    assert.deepEqual(item.request.header, [{ key: 'Cookie', value: 'auth_token={{auth_token_test_' + number + '}}', type: 'text' }])
    const variable = environment.values.find(({ key }) => key === 'auth_token_test_' + number)
    assert.equal(variable.enabled, true)
    assert.equal(variable.type, 'secret')
    assert.match(variable.value, /^[0-9a-f]{64}$/)
    assert.equal(replaceVariables(item.request.header[0].value), 'auth_token=' + variable.value)
    assert.equal(collection.variable.find(({ key }) => key === variable.key).value, '')
    const before = item.event.find((event) => event.listen === 'prerequest').script.exec.join('\n')
    const compiled = new Script(before, { filename: item.name + ' prerequest' })
    compiled.runInNewContext({ pm: { variables: { get: (key) => variables.get(key) } } })
    assert.throws(() => compiled.runInNewContext({ pm: { variables: { get: () => '' } } }), /Set auth_token_test_/)
    guardedTokens++
  } else {
    assert.deepEqual(item.request.header, [])
  }

  const passed = execute(item, expectedStatuses[index], expectedBodies[index])
  assert.equal(passed.length, 2)
  assert.ok(passed.every(({ passed }) => passed), item.name + ' expected fixture passes')
  passedAssertions += passed.length

  const wrongStatus = execute(item, expectedStatuses[index] === 200 ? 400 : 200, expectedBodies[index])
  assert.equal(wrongStatus.filter(({ passed }) => !passed).length, 1, item.name + ' rejects the wrong status')
  negativeChecks++
  if (expectedBodies[index]) {
    const wrongBody = execute(item, expectedStatuses[index], { unexpected: true })
    assert.equal(wrongBody.filter(({ passed }) => !passed).length, 1, item.name + ' rejects the wrong JSON')
    const malformed = execute(item, expectedStatuses[index], undefined, false, true)
    assert.equal(malformed.filter(({ passed }) => !passed).length, 1, item.name + ' rejects malformed JSON')
    negativeChecks += 2
  } else {
    const injectedCookie = execute(item, expectedStatuses[index], undefined, true)
    assert.equal(injectedCookie.filter(({ passed }) => !passed).length, 1, 'Test 10 rejects a Cookie header')
    assert.ok(execute(item, 401, undefined, false, true).every(({ passed }) => passed), 'Test 10 does not require JSON')
    negativeChecks++
  }
}
console.log('PASS: 10 PATCH requests, exact query values, and separate token environment')
console.log('PASS: ' + passedAssertions + ' assertions evaluated against expected response fixtures')
console.log('PASS: ' + negativeChecks + ' wrong-status/body/cookie checks and ' + guardedTokens + ' missing-token guards')
console.log('Validation used local fixtures only; no API requests were sent.')
