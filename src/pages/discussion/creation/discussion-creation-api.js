export const COURSE_CREATION_LIMITS = Object.freeze({ name: 45, code: 10, description: 100 });

const MAX_DATABASE_INTEGER = 2147483647;
const COURSE_ERROR = 'Could not create the course. Please try again.';
const REGISTRATION_ERROR = 'Could not register this student. Please try again.';
const encoder = new TextEncoder();

function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// The PHP endpoints use strlen, which measures UTF-8 bytes rather than characters.
function byteLength(value) {
  return encoder.encode(value).length;
}

function lengthError(value, maximum, label) {
  if (byteLength(value) <= maximum) return null;
  return byteLength(value) === value.length
    ? `${label} must be ${maximum} characters or fewer.`
    : `${label} must fit within ${maximum} UTF-8 bytes.`;
}

export function validateCreationCourse(course = {}) {
  const errors = {};
  const labels = { name: 'Course Name', code: 'Course Number', description: 'Course Description' };
  for (const [field, maximum] of Object.entries(COURSE_CREATION_LIMITS)) {
    const value = typeof course[field] === 'string' ? course[field] : '';
    if (field !== 'description' && !value.trim()) errors[field] = `${labels[field]} is required.`;
    else if (field !== 'description' && value.trim() === 'null') errors[field] = `${labels[field]} cannot be "null".`;
    else {
      const error = lengthError(value, maximum, labels[field]);
      if (error) errors[field] = error;
    }
  }
  return errors;
}

export function splitStudentName(value) {
  const [first_name = '', ...remaining] = trimmed(value).split(/\s+/);
  return { first_name, last_name: remaining.join(' ') || 'null' };
}

export function validateCreationRoster(students = []) {
  const emails = new Map();
  const errors = students.map((student, index) => {
    const rowErrors = {};
    const name = trimmed(student?.name);
    const email = trimmed(student?.email);
    if (!name) rowErrors.name = 'Student Name is required.';
    else {
      const { first_name, last_name } = splitStudentName(name);
      const firstError = lengthError(first_name, 50, 'First name');
      const lastError = lengthError(last_name, 50, 'Last name');
      if (firstError || lastError) rowErrors.name = firstError || lastError;
      else if (first_name === 'null') rowErrors.name = 'Enter a valid student name.';
    }
    if (!email) rowErrors.email = 'Student Email is required.';
    else if (byteLength(email) > 254) rowErrors.email = 'Student Email must be 254 bytes or fewer.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) rowErrors.email = 'Enter a valid email address.';
    else {
      const normalized = email.toLowerCase();
      if (!emails.has(normalized)) emails.set(normalized, []);
      emails.get(normalized).push(index);
    }
    return rowErrors;
  });
  for (const indices of emails.values()) {
    if (indices.length < 2) continue;
    for (const index of indices) errors[index].email = 'This student email is already in the roster.';
  }
  return errors;
}

function positiveInteger(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= MAX_DATABASE_INTEGER ? number : null;
}

function requestError(message, status = 0) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function apiUrl(baseUrl, endpoint, params) {
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${prefix}api/${endpoint}?${new URLSearchParams(params)}`;
}

function responseError(data) {
  // Name mismatches are returned as an array of error and account-detail records.
  const records = Array.isArray(data) ? data : [data];
  for (const record of records) {
    if (record && typeof record === 'object' && Object.hasOwn(record, 'error')
      && record.error != null && record.error !== false) {
      return typeof record.error === 'string' && record.error.trim() ? record.error.trim() : 'The service rejected the request.';
    }
  }
  return null;
}

function failureMessage(message, status, fallback) {
  if (status === 401 || /not authenticated|missing auth[_ ]token|invalid or expired auth[_ ]token/i.test(message ?? '')) {
    return requestError('User not authenticated. Please log in again.', 401);
  }
  if (status === 403 || /not authorized|not professor|access denied|forbidden/i.test(message ?? '')) {
    return requestError(message || 'User not authorized.', 403);
  }
  if (status >= 500) return requestError(fallback, status);
  return requestError(message || fallback, status);
}

async function postQuery(url, signal, fallback) {
  let response;
  let raw;
  try {
    response = await fetch(url, { method: 'POST', credentials: 'include', signal });
    raw = await response.text();
  } catch (error) {
    const failure = error?.name === 'AbortError' ? error : requestError(`${fallback} Check your connection.`);
    failure.requestMayHaveReachedServer = true;
    throw failure;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    const failure = failureMessage(null, response.status, fallback);
    failure.invalidResponse = true;
    throw failure;
  }
  const error = responseError(data);
  if (!response.ok || error) throw failureMessage(error, response.status, fallback);
  return data;
}

export async function createDiscussionCourse({ course = {}, students = [], user, baseUrl = '/', signal } = {}) {
  if (!user) throw requestError('User not authenticated. Please log in again.', 401);
  if (user.role !== 'Professor') throw requestError('Only professors can create courses.', 403);
  const professorId = positiveInteger(user.user_id);
  if (professorId === null) throw requestError('The professor account has an invalid user ID.', 400);
  const courseErrors = validateCreationCourse(course);
  const rosterErrors = validateCreationRoster(students);
  if (Object.keys(courseErrors).length || rosterErrors.some((errors) => Object.keys(errors).length)) {
    const error = requestError('Please correct the highlighted fields.', 400);
    error.validationErrors = { course: courseErrors, roster: rosterErrors };
    throw error;
  }

  let data;
  try {
    data = await postQuery(apiUrl(baseUrl, 'post_discussion_page.php', {
      name: trimmed(course.name),
      code: trimmed(course.code),
      professor_id: professorId,
      description: trimmed(course.description) || 'null',
    }), signal, COURSE_ERROR);
  } catch (error) {
    // A lost response or a server error can arrive after the database insert.
    // Let the form prevent a blind retry that could create a duplicate course.
    if (error.requestMayHaveReachedServer || (error.invalidResponse && (error.status < 400 || error.status >= 500))) {
      error.creationMayHaveSucceeded = true;
    }
    throw error;
  }
  const courseId = positiveInteger(data?.course_id);
  if (data?.message !== 'Course created' || courseId === null) {
    const error = requestError('The course service returned an invalid response. Check your discussions before creating this course again.', 200);
    error.creationMayHaveSucceeded = true;
    if (courseId !== null) {
      error.hasCreatedCourse = true;
      error.courseId = courseId;
    }
    throw error;
  }

  const registrations = [];
  // Once a course exists, keep its ID even if any roster requests fail.
  // Registration failures are results, so the caller never repeats course creation.
  for (const student of students) {
    try {
      const result = await postQuery(apiUrl(baseUrl, 'post_roster.php', {
        course_id: courseId,
        ...splitStudentName(student.name),
        email: trimmed(student.email),
      }), signal, REGISTRATION_ERROR);
      if (result?.message !== 'User added to course roster'
        || positiveInteger(result.course_id) !== courseId) {
        throw requestError('The registration service returned an invalid response.');
      }
      registrations.push({ student, success: true });
    } catch (error) {
      registrations.push({ student, success: false, error: error?.name === 'AbortError' ? 'Student registration was interrupted.' : error.message || REGISTRATION_ERROR });
    }
  }
  return { courseId, registrations };
}
