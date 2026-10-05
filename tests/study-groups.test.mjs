import assert from 'node:assert/strict'
import { test, beforeEach, afterEach } from 'node:test'
import { EMPTY_GROUP, createStudyGroup, getStudyGroups, groupPayload, normalizeDate, normalizeTime, validateGroup } from '../src/study-groups.js'

const validForm = { ...EMPTY_GROUP, group_name: 'Algorithms Study Crew', course_code: 'CSE331', group_size: '5' }
const originalFetch = globalThis.fetch
const originalWindow = globalThis.window
let requests

beforeEach(() => {
  requests = []
  const storage = { getItem: (key) => key === 'auth_token' ? 'test-token' : null }
  globalThis.window = { sessionStorage: storage, localStorage: storage }
  globalThis.fetch = async (url, options) => {
    requests.push({ url, ...options })
    return new Response(JSON.stringify({ group_id: 50 }), { status: 200 })
  }
})

afterEach(() => {
  globalThis.fetch = originalFetch
  globalThis.window = originalWindow
})

test('valid creation sends the exact JSON contract and returns the created group', async () => {
  const group = await createStudyGroup(validForm)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, '/study-groups/create')
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].headers['Content-Type'], 'application/json')
  assert.equal(requests[0].headers.auth_token, 'test-token')
  assert.equal(requests[0].credentials, 'include')
  assert.deepEqual(JSON.parse(requests[0].body), { group_name: 'Algorithms Study Crew', course_code: 'CSE331', group_size: 5 })
  assert.equal(group.group_id, 50)
  assert.equal(group.member_count, 1)
})

test('missing and whitespace-only group names block the request with the required error', async () => {
  for (const group_name of ['', '   ']) {
    const form = { ...validForm, group_name, course_code: 'CSE442', group_size: '4' }
    assert.equal(validateGroup(form).group_name, 'Group name is required.')
    await assert.rejects(createStudyGroup(form), { message: 'Group name is required.' })
  }
  assert.equal(requests.length, 0)
})

test('missing and unknown course selections block the request with the required error', async () => {
  for (const course_code of ['', 'CSE999']) {
    const form = { ...validForm, group_name: 'Web Dev Squad', course_code, group_size: '6' }
    assert.equal(validateGroup(form).course_code, 'Please select a valid class.')
    await assert.rejects(createStudyGroup(form), { message: 'Please select a valid class.' })
  }
  assert.equal(requests.length, 0)
})

test('empty, fractional, and out-of-range member counts cannot reach the server', async () => {
  for (const group_size of ['', '0', '1', '-4', '2.5', '101', 'abc']) {
    await assert.rejects(createStudyGroup({ ...validForm, group_size }), /Group size must be a whole number/)
  }
  assert.equal(requests.length, 0)
})

test('optional fields are normalized and included only when supplied', () => {
  assert.deepEqual(groupPayload({ ...validForm, group_name: '  Algorithms Study Crew  ', description: ' Exam review ', meeting_date: '10 / 05 / 2026', start_time: '7:00 PM', location: ' Library 204 ', visibility: 'private' }), {
    group_name: 'Algorithms Study Crew', course_code: 'CSE331', group_size: 5,
    description: 'Exam review', meeting_date: '2026-10-05', start_time: '19:00', location: 'Library 204', visibility: 'private',
  })
})

test('meeting dates and times reject invalid calendar values and convert noon/midnight correctly', () => {
  assert.equal(normalizeDate('02/29/2028'), '2028-02-29')
  assert.equal(normalizeDate('02/29/2026'), null)
  assert.equal(normalizeDate('13/05/2026'), null)
  assert.equal(normalizeTime('12:00 AM'), '00:00')
  assert.equal(normalizeTime('12:00 PM'), '12:00')
  assert.equal(normalizeTime('19:00'), '19:00')
  assert.equal(normalizeTime('25:00'), null)
  assert.equal(normalizeTime('7:60 PM'), null)
})

test('duplicate and authorization responses preserve useful errors', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'A study group with this name already exists for this course' }), { status: 400 })
  await assert.rejects(createStudyGroup(validForm), /A study group with this name already exists for this course/)
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  await assert.rejects(createStudyGroup(validForm), /Please log in to create a study group/)
})

test('transport failures and non-JSON responses cannot report successful creation', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
  await assert.rejects(createStudyGroup(validForm), /Could not connect/)
  globalThis.fetch = async () => new Response('<html>Not found</html>', { status: 404 })
  await assert.rejects(createStudyGroup(validForm), /service is unavailable/)
  globalThis.fetch = async () => new Response(JSON.stringify({}), { status: 200 })
  await assert.rejects(createStudyGroup(validForm), /did not confirm group creation/)
  globalThis.fetch = async () => new Response('null', { status: 200 })
  await assert.rejects(createStudyGroup(validForm), /service is unavailable/)
})

test('session cookies remain usable when no token is stored', async () => {
  globalThis.window = { sessionStorage: { getItem: () => null }, localStorage: { getItem: () => null } }
  await createStudyGroup(validForm)
  assert.equal(requests[0].headers.auth_token, undefined)
  assert.equal(requests[0].credentials, 'include')
})

test('invalid optional session details block creation before any request', async () => {
  await assert.rejects(createStudyGroup({ ...validForm, meeting_date: '02/30/2026' }), /Choose a valid meeting date/)
  await assert.rejects(createStudyGroup({ ...validForm, start_time: '24:00' }), /Enter a valid time/)
  assert.equal(requests.length, 0)
})

test('the group list loads server records and preserves request cancellation', async () => {
  globalThis.fetch = async (url, options) => {
    requests.push({ url, ...options })
    return new Response(JSON.stringify({ groups: [{ ...groupPayload(validForm), group_id: 50, member_count: 1 }] }))
  }
  const controller = new AbortController()
  const groups = await getStudyGroups(controller.signal)
  assert.equal(groups[0].group_name, 'Algorithms Study Crew')
  assert.equal(requests[0].url, '/api/study_groups.php?action=list')
  assert.equal(requests[0].signal, controller.signal)
})
