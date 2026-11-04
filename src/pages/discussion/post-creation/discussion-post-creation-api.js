export const POST_CREATION_LIMITS = Object.freeze({ title: 100, body: 3000 });

const CREATE_ERROR = 'Could not create the post. Please try again.';
const MAX_DATABASE_INTEGER = 2147483647;

function requestError(message, status = 0) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function responseError(data, status) {
  const message = typeof data?.error === 'string' && data.error.trim()
    ? data.error.trim()
    : typeof data?.message === 'string' && data.message.trim() ? data.message.trim() : '';
  if (status === 401 || /not authenticated|missing auth[_ ]token|invalid or expired auth[_ ]token/i.test(message)) {
    return requestError('User not authenticated. Please log in again.', 401);
  }
  return requestError(message || CREATE_ERROR, status >= 400 ? status : 400);
}

function fieldValue(value, field) {
  if (field === 'title' && (value === null || (typeof value === 'string' && !value.trim()))) {
    throw requestError('Your post needs a title.', 400);
  }
  if (value === null) return '';
  const label = field === 'title' ? 'Title' : 'Body';
  if (typeof value !== 'string') throw requestError(`${label} must be text.`, 400);
  if ([...value].length > POST_CREATION_LIMITS[field]) {
    throw requestError(`${label} must be ${POST_CREATION_LIMITS[field]} characters or fewer.`, 400);
  }
  return value.trim() ? value : '';
}

export async function createDiscussionPost({ courseId, title = '', body = '', baseUrl = '/', signal } = {}) {
  const id = Number(courseId);
  if ((typeof courseId !== 'number' && typeof courseId !== 'string') || !/^\d+$/.test(String(courseId))
    || !Number.isSafeInteger(id) || id <= 0 || id > MAX_DATABASE_INTEGER) {
    throw requestError('Invalid course ID.', 400);
  }
  const payload = { course_id: id, title: fieldValue(title, 'title'), body: fieldValue(body, 'body') };
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let response;
  let raw;
  try {
    response = await fetch(`${prefix}api/post_discussion_post.php`, {
      method: 'POST',
      credentials: 'include',
      // PHP reads $_POST; an optional body must still be present as body=.
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams(payload).toString(),
      signal,
    });
    raw = await response.text();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw requestError(`${CREATE_ERROR} Check your connection.`);
  }

  let data = {};
  if (raw.trim()) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw responseError(null, response.status);
    }
  }
  if (!response.ok || data?.error || data?.success === false) throw responseError(data, response.status);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw requestError(CREATE_ERROR, response.status);
  return data;
}
