const SETTINGS_ERROR = 'Error: Failed to load course settings';
const ROSTER_ERROR = 'Error: Roster failed to load';
const INVALID_ROSTER_ERROR = 'Error: Roster failed to load. Invalid information provided';
const MAX_DATABASE_INTEGER = 2147483647;
const FIELD_LIMITS = { code: 10, name: 45, description: 100 };
const FIELD_LABELS = { code: 'Course code', name: 'Course name', description: 'Description' };

function apiUrl(baseUrl, endpoint, params) {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const query = params ? `?${new URLSearchParams(params)}` : '';
  return `${prefix}api/${endpoint}${query}`;
}

function requestError(message, status = 0) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function positiveInteger(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= MAX_DATABASE_INTEGER ? number : null;
}

function requireCourseId(value) {
  const id = positiveInteger(value);
  if (id === null) throw requestError('Error: Discussion board does not exist', 404);
  return id;
}

function requireUserId(value) {
  const id = positiveInteger(value);
  if (id === null) throw requestError('Error: Invalid user ID', 400);
  return id;
}

function responseMessage(data) {
  // post_roster.php returns an array of error/record objects on a name mismatch.
  const records = Array.isArray(data) ? data : [data];
  for (const record of records) {
    if (typeof record?.error === 'string' && record.error.trim()) return record.error.trim();
  }
  for (const record of records) {
    if (typeof record?.message === 'string' && record.message.trim()) return record.message.trim();
  }
  return null;
}

function hasResponseError(data) {
  return (Array.isArray(data) ? data : [data]).some((record) => record && typeof record === 'object'
    && Object.hasOwn(record, 'error') && record.error !== null && record.error !== false);
}

function errorFromResponse(data, status, fallback) {
  const message = responseMessage(data);
  if (status === 401 || (message && /not authenticated|missing auth[_ ]token|invalid or expired auth[_ ]token/i.test(message))) {
    return requestError('Error: User not authenticated', 401);
  }
  const inferredStatus = message && /not authorized|not professor|not enrolled|not member|access denied|forbidden/i.test(message) ? 403
    : message && /(?:course|discussion board) does not exist/i.test(message) ? 404 : 400;
  return requestError(message ? `Error: ${message.replace(/^Error:\s*/i, '')}` : fallback, status >= 400 ? status : inferredStatus);
}

async function readResponse(url, options, fallback, allowEmpty = false, invalidJsonMessage = fallback, networkErrorMessage = fallback) {
  let response;
  let raw;
  try {
    response = await fetch(url, options);
    raw = await response.text();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw requestError(networkErrorMessage);
  }

  let data;
  try {
    data = allowEmpty && !raw.trim() ? {} : JSON.parse(raw);
  } catch {
    throw errorFromResponse(null, response.status, response.ok ? invalidJsonMessage : fallback);
  }
  if (!response.ok || hasResponseError(data)) throw errorFromResponse(data, response.status, fallback);
  return data;
}

export function validateCourseField(field, value) {
  if (!Object.hasOwn(FIELD_LIMITS, field)) return 'Invalid course field';
  if (typeof value !== 'string') return `${FIELD_LABELS[field]} must be text`;
  if (field !== 'description' && !value.trim()) return `${FIELD_LABELS[field]} cannot be empty`;
  if ([...value].length > FIELD_LIMITS[field]) return `${FIELD_LABELS[field]} must be ${FIELD_LIMITS[field]} characters or fewer`;
  return null;
}

export function validateCourseStudent(student) {
  const errors = {};
  if (typeof student?.first_name !== 'string' || !student.first_name.trim()) errors.first_name = 'First name is required';
  else if ([...student.first_name].length > 50) errors.first_name = 'First name must be 50 characters or fewer';
  if (student?.last_name != null && typeof student.last_name !== 'string') errors.last_name = 'Last name must be text';
  else if (typeof student?.last_name === 'string' && [...student.last_name].length > 50) errors.last_name = 'Last name must be 50 characters or fewer';
  if (typeof student?.email !== 'string' || !student.email.trim()) errors.email = 'Email is required';
  else if (student.email.length > 254) errors.email = 'Email must be 254 characters or fewer';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email.trim())) errors.email = 'Enter a valid email address';
  return errors;
}

function parseCourseInfo(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || typeof data['course code'] !== 'string' || !data['course code'].trim()
    || typeof data['course name'] !== 'string' || !data['course name'].trim()
    || (data.description != null && typeof data.description !== 'string')
    || (data.professor_first != null && typeof data.professor_first !== 'string')
    || (data.professor_last != null && typeof data.professor_last !== 'string')
    || positiveInteger(data.professor_user_id) === null) throw requestError(SETTINGS_ERROR);
  return {
    code: data['course code'],
    name: data['course name'],
    description: data.description ?? '',
    professorId: positiveInteger(data.professor_user_id),
    professorFirst: (data.professor_first ?? '').trim(),
    professorLast: (data.professor_last ?? '').trim(),
  };
}

function enrollmentBoolean(value) {
  if (value === true || value === 1 || value === '1' || value === 'True') return true;
  if (value === false || value === 0 || value === '0' || value === 'False') return false;
  return null;
}

function inviteInteger(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 && number <= MAX_DATABASE_INTEGER ? number : null;
}

function parseRoster(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw requestError(INVALID_ROSTER_ERROR);
  if (!Object.hasOwn(data, 'enrolled_students') && Object.keys(data).length === 0) return [];
  const students = data.enrolled_students;
  // The PHP endpoint returns [] when empty; populated rosters must be keyed objects.
  if (!students || typeof students !== 'object'
    || (Array.isArray(students) && students.length !== 0)) throw requestError(INVALID_ROSTER_ERROR);
  const roster = [];
  const seenIds = new Set();
  // Some roster responses place additional student-ID records beside the wrapper.
  const entries = [...Object.entries(students), ...Object.entries(data).filter(([key]) => /^\d+$/.test(key))];
  for (const [key, student] of entries) {
    const id = positiveInteger(key);
    const enrolled = enrollmentBoolean(student?.is_enrolled);
    const invite = inviteInteger(student?.invite_code);
    if (id === null || seenIds.has(id) || !student || typeof student !== 'object' || Array.isArray(student)
      || typeof student.first_name !== 'string' || !student.first_name.trim()
      || (student.last_name != null && typeof student.last_name !== 'string')
      || typeof student.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)
      || enrolled === null || invite === null) throw requestError(INVALID_ROSTER_ERROR);
    seenIds.add(id);
    roster.push({
      user_id: id,
      first_name: student.first_name,
      last_name: student.last_name ?? '',
      email: student.email,
      is_enrolled: enrolled,
      invite_code: String(invite),
    });
  }
  return roster;
}

export async function loadCourseSettings({ courseId, user, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  if (!user) throw requestError('Error: User not authenticated', 401);
  if (user.role !== 'Admin' && user.role !== 'Professor') throw requestError('Error: User not authorized', 403);
  const options = { method: 'GET', credentials: 'include', signal };
  const courseInfo = parseCourseInfo(await readResponse(apiUrl(baseUrl, 'get_discussion_info.php', { course_id: id }), options, SETTINGS_ERROR));
  if (user.role !== 'Admin' && positiveInteger(user.user_id) !== courseInfo.professorId) {
    throw requestError('Error: User not professor of course', 403);
  }
  try {
    const data = await readResponse(apiUrl(baseUrl, 'get_course_roster.php', { course_id: id }), options, ROSTER_ERROR, false, INVALID_ROSTER_ERROR);
    return { courseInfo, roster: parseRoster(data), rosterError: null };
  } catch (error) {
    if (error?.name === 'AbortError' || error?.status === 401 || error?.status === 403) throw error;
    return { courseInfo, roster: [], rosterError: error.message || ROSTER_ERROR };
  }
}

function jsonOptions(method, data, signal) {
  return { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal };
}

export async function updateCourseInfo({ courseId, field, value, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  const invalid = validateCourseField(field, value);
  if (invalid) throw requestError(`Error: ${invalid}`, 400);
  return readResponse(
    apiUrl(baseUrl, 'modify_course_info.php', {
      course_id: id,
      field,
      new_info: field === 'description' && !value.trim() ? '' : value,
    }),
    { method: 'PATCH', credentials: 'include', signal },
    'Error: Failed to update course information',
    true
  );
}

export async function addCourseStudent({ courseId, student, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  const errors = validateCourseStudent(student);
  if (Object.keys(errors).length) throw requestError(`Error: ${Object.values(errors)[0]}`, 400);
  // Existing PHP POST handlers read parameters from $_GET rather than JSON bodies.
  return readResponse(apiUrl(baseUrl, 'post_roster.php', {
    course_id: id,
    first_name: student.first_name.trim(),
    last_name: typeof student.last_name === 'string' && student.last_name.trim() ? student.last_name.trim() : 'null',
    email: student.email.trim(),
  }), { method: 'POST', credentials: 'include', signal }, 'Error: Failed to add student', true);
}

export async function removeCourseStudent({ courseId, userId, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  const studentId = requireUserId(userId);
  // delete_course_roster.php reads course_id and user_id from the query string only.
  return readResponse(apiUrl(baseUrl, 'delete_course_roster.php', { course_id: id, user_id: studentId }), { method: 'DELETE', credentials: 'include', signal }, 'Error: Failed to remove student', true);
}

export async function regenerateCourseInvite({ courseId, userId, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  const studentId = requireUserId(userId);
  // patch_course_roster.php reads the query string (or a form-encoded body), not
  // JSON, so a JSON body reached it as "Missing Required Information".
  return readResponse(apiUrl(baseUrl, 'patch_course_roster.php', { course_id: id, user_id: studentId }), { method: 'PATCH', credentials: 'include', signal }, 'Error: Failed to regenerate invite code', true);
}

export async function deleteDiscussionPage({ courseId, baseUrl = '/', signal } = {}) {
  const id = requireCourseId(courseId);
  const fallback = 'Error: Failed to delete course';
  return readResponse(
    `${apiUrl(baseUrl, 'delete_course.php')}?course_id=${encodeURIComponent(id)}`,
    jsonOptions('DELETE', { course_id: id }, signal),
    fallback,
    true,
    fallback,
    'Error: Failed to delete course. Please check your network connection'
  );
}

