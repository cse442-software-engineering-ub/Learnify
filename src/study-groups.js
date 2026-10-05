export const COURSES = [
  { code: 'CSE115', name: 'Introduction to Computer Science I' },
  { code: 'CSE116', name: 'Introduction to Computer Science II' },
  { code: 'CSE191', name: 'Discrete Structures' },
  { code: 'CSE220', name: 'Systems Programming' },
  { code: 'CSE250', name: 'Data Structures' },
  { code: 'CSE312', name: 'Web Applications' },
  { code: 'CSE331', name: 'Algorithms and Complexity' },
  { code: 'CSE341', name: 'Computer Organization' },
  { code: 'CSE421', name: 'Introduction to Operating Systems' },
  { code: 'CSE442', name: 'Software Engineering' },
]

export const EMPTY_GROUP = {
  group_name: '', course_code: '', group_size: '6', description: '',
  meeting_date: '', start_time: '', location: '', visibility: 'public',
}

const buildEnvironment = import.meta.env || {}
const apiBase = (buildEnvironment.VITE_API_BASE_URL || buildEnvironment.BASE_URL || '/').replace(/\/$/, '')

export function normalizeDate(value) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const match = /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/.exec(trimmed)
  const iso = match ? `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}` : trimmed
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const date = new Date(`${iso}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso && Number(iso.slice(0, 4)) >= 1000 ? iso : null
}

export function normalizeTime(value) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(trimmed)
  if (!match || Number(match[2]) > 59) return null
  let hour = Number(match[1])
  if (match[3]) {
    if (hour < 1 || hour > 12) return null
    hour = hour % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0)
  } else if (hour > 23) return null
  return `${String(hour).padStart(2, '0')}:${match[2]}`
}

export function validateGroup(form) {
  const errors = {}
  if (!form.group_name.trim()) errors.group_name = 'Group name is required.'
  else if ([...form.group_name.trim()].length > 120) errors.group_name = 'Group name must be 120 characters or fewer.'
  if (!COURSES.some((course) => course.code === form.course_code)) errors.course_code = 'Please select a valid class.'
  const size = Number(form.group_size)
  if (!Number.isInteger(size) || size < 2 || size > 100) errors.group_size = 'Group size must be a whole number between 2 and 100.'
  if (normalizeDate(form.meeting_date) === null) errors.meeting_date = 'Choose a valid meeting date.'
  if (normalizeTime(form.start_time) === null) errors.start_time = 'Enter a valid time, such as 7:00 PM.'
  return errors
}

export function groupPayload(form) {
  const payload = { group_name: form.group_name.trim(), course_code: form.course_code, group_size: Number(form.group_size) }
  if (form.description.trim()) payload.description = form.description.trim()
  if (form.meeting_date.trim()) payload.meeting_date = normalizeDate(form.meeting_date)
  if (form.start_time.trim()) payload.start_time = normalizeTime(form.start_time)
  if (form.location.trim()) payload.location = form.location.trim()
  if (form.visibility === 'private') payload.visibility = 'private'
  return payload
}

function authHeaders() {
  // The existing login flow can provide this token or a PHP session cookie.
  const token = window.sessionStorage.getItem('auth_token') || window.localStorage.getItem('auth_token')
  return token ? { auth_token: token } : {}
}

async function readResponse(response, unauthorizedMessage = 'Please log in to create a study group.') {
  let data
  try { data = await response.json() }
  catch { throw new Error('The study group service is unavailable. Please try again later.') }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error('The study group service is unavailable. Please try again later.')
  if (!response.ok) {
    if (response.status === 401) throw new Error(unauthorizedMessage)
    throw new Error(data.error || 'Something went wrong. Please try again.')
  }
  return data
}

export async function createStudyGroup(form) {
  const validationErrors = validateGroup(form)
  if (Object.keys(validationErrors).length) throw new Error(Object.values(validationErrors)[0])
  const payload = groupPayload(form)
  let response
  try {
    response = await fetch(`${apiBase}/study-groups/create`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() },
      credentials: 'include', body: JSON.stringify(payload),
    })
  } catch { throw new Error('Could not connect. Check your connection and try again.') }
  const data = await readResponse(response)
  if (!Number.isInteger(data.group_id) || data.group_id < 1) throw new Error('The server did not confirm group creation. Please check your groups before trying again.')
  return { ...payload, visibility: form.visibility, group_id: data.group_id, member_count: 1 }
}

export async function getStudyGroups(signal) {
  let response
  try {
    response = await fetch(`${apiBase}/api/study_groups.php?action=list`, { headers: authHeaders(), credentials: 'include', signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Could not load study groups. Check your connection and try again.')
  }
  const data = await readResponse(response, 'Your session has expired. Please log in again.')
  if (!Array.isArray(data.groups)) throw new Error('Could not load study groups. Please try again later.')
  return data.groups
}
