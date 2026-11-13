export const DISCUSSION_EMPTY_MESSAGE = 'No posts yet. Be the first to start a discussion!';
export const DISCUSSION_POSTS_LOAD_ERROR = 'Error: Failed to load discussion posts';

const LOAD_ERROR = 'Error: Failed to load discussion page';
const DELETE_ERROR = 'Error: Failed to delete post';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function apiUrl(baseUrl, endpoint) {
  return `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}api/${endpoint}`;
}

function requestError(message, status = 0) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function errorFromResponse(data, status, fallback) {
  const message = typeof data?.error === 'string' && data.error.trim()
    ? data.error.trim()
    : typeof data?.message === 'string' && data.message.trim()
      ? data.message.trim()
      : null;
  const isAuthenticationError = status === 401 || (message && /not authenticated|missing auth[_ ]token|invalid or expired auth[_ ]token/i.test(message));
  if (isAuthenticationError) return requestError('Error: User not authenticated', 401);
  if (!message) return requestError(fallback, status);

  const normalizedMessage = /^discussion board does not exist$/i.test(message)
    ? 'Discussion board does not exist'
    : message.replace(/^Error:\s*/i, '');
  const inferredStatus = /does not exist/i.test(normalizedMessage) ? 404
    : /not member|not enrolled|not professor|access denied/i.test(normalizedMessage) ? 403
      : 400;
  return requestError(`Error: ${normalizedMessage}`, status >= 400 ? status : inferredStatus);
}

async function readResponse(url, options, fallback = LOAD_ERROR, allowEmpty = false) {
  let response;
  let raw;
  try {
    response = await fetch(url, options);
    raw = await response.text();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw requestError(fallback);
  }

  let data;
  try {
    data = allowEmpty && !raw.trim() ? {} : JSON.parse(raw);
  } catch {
    throw errorFromResponse(null, response.status, fallback);
  }

  if (!response.ok || data?.error) throw errorFromResponse(data, response.status, fallback);
  return { data, raw };
}

function positiveInteger(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

// Scan valid JSON before its duplicate object keys are lost to JSON.parse.
// Only immediate keys of the top-level posts object identify posts; keys in
// titles, author metadata, and nested values must not affect the count.
function postKeyCounts(raw) {
  let cursor = 0;
  const counts = new Map();
  const skipWhitespace = () => {
    while (/\s/.test(raw[cursor] ?? '') && cursor < raw.length) cursor += 1;
  };
  const readString = () => {
    const start = cursor++;
    while (cursor < raw.length) {
      const character = raw[cursor++];
      if (character === '\\') cursor += 1;
      else if (character === '"') break;
    }
    return JSON.parse(raw.slice(start, cursor));
  };
  const readValue = (path) => {
    skipWhitespace();
    if (raw[cursor] === '{') {
      cursor += 1;
      skipWhitespace();
      if (raw[cursor] === '}') {
        cursor += 1;
        return;
      }
      while (cursor < raw.length) {
        skipWhitespace();
        const key = readString();
        skipWhitespace();
        cursor += 1; // colon (the complete JSON was already validated)
        if (path.length === 1 && path[0] === 'posts') {
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        readValue([...path, key]);
        skipWhitespace();
        if (raw[cursor++] === '}') break;
      }
    } else if (raw[cursor] === '[') {
      cursor += 1;
      skipWhitespace();
      if (raw[cursor] === ']') {
        cursor += 1;
        return;
      }
      let index = 0;
      while (cursor < raw.length) {
        readValue([...path, index++]);
        skipWhitespace();
        if (raw[cursor++] === ']') break;
      }
    } else if (raw[cursor] === '"') {
      readString();
    } else {
      while (cursor < raw.length && !/[\s,\]}]/.test(raw[cursor])) cursor += 1;
    }
  };
  readValue([]);
  return counts;
}

export function formatDiscussionDate(value) {
  if (typeof value !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!match) return '';
  const [, year, month, day, hour, minute, second] = match.map((part) => part === undefined ? undefined : Number(part));
  if (year < 1 || month < 1 || month > 12 || day < 1 || (hour !== undefined && (hour > 23 || minute > 59 || second > 59))) return '';

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${MONTHS[month - 1]} ${day} ${year}`;
}

function parseCourseInfo(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || typeof data['course code'] !== 'string' || typeof data['course name'] !== 'string') {
    throw requestError(LOAD_ERROR);
  }
  return {
    code: data['course code'],
    name: data['course name'],
    description: typeof (data.description ?? data['course description']) === 'string' ? (data.description ?? data['course description']) : '',
    professorId: positiveInteger(data.professor_user_id),
  };
}

function parsePosts(data, raw, courseId) {
  // The PHP endpoint returns [] when empty; populated lists must be keyed objects.
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || !data.posts || typeof data.posts !== 'object'
    || (Array.isArray(data.posts) && data.posts.length !== 0)) {
    throw requestError(DISCUSSION_POSTS_LOAD_ERROR);
  }

  const counts = postKeyCounts(raw);
  let failedCount = [...counts.values()].reduce((total, count) => total + (count > 1 ? count : 0), 0);
  const posts = [];
  const seenIds = new Set();
  for (const [key, post] of Object.entries(data.posts)) {
    if (counts.get(key) > 1) continue;
    const postId = positiveInteger(key);
    const userId = positiveInteger(post?.user_id);
    const replies = typeof post?.no_replies === 'number' || typeof post?.no_replies === 'string' ? Number(post.no_replies) : NaN;
    const valid = post && typeof post === 'object' && !Array.isArray(post)
      && postId !== null && userId !== null && !seenIds.has(postId)
      && positiveInteger(post.course_id) === courseId
      && typeof post.title === 'string' && post.title.trim().length > 0
      && (post.body == null || typeof post.body === 'string')
      && formatDiscussionDate(post.created_at) !== ''
      && Number.isSafeInteger(replies) && replies >= 0;
    if (!valid) {
      failedCount += 1;
      continue;
    }
    seenIds.add(postId);
    posts.push({ ...post, post_id: postId, user_id: userId, no_replies: replies });
  }
  return { posts, failedCount };
}

function authorName(data) {
  const user = data?.user_info ?? data;
  if (!user || typeof user !== 'object' || Array.isArray(user)
    || (user.first_name != null && typeof user.first_name !== 'string')
    || (user.last_name != null && typeof user.last_name !== 'string')) return null;
  const name = [user.first_name, user.last_name].filter((part) => typeof part === 'string').map((part) => part.trim()).filter(Boolean).join(' ');
  return name || null;
}

export async function loadDiscussionList({ courseId, baseUrl = '/', signal, loadPosts = true } = {}) {
  const id = positiveInteger(courseId);
  if (id === null) throw requestError('Error: Discussion board does not exist', 404);
  const options = { method: 'GET', credentials: 'include', signal };
  if (!loadPosts) {
    const response = await readResponse(apiUrl(baseUrl, `get_discussion_info.php?course_id=${id}`), options);
    return { courseInfo: parseCourseInfo(response.data), posts: [], failedCount: 0, error: null, postsError: null, postsAvailable: false };
  }
  const [infoResult, listResult] = await Promise.allSettled([
    readResponse(apiUrl(baseUrl, `get_discussion_info.php?course_id=${id}`), options),
    readResponse(apiUrl(baseUrl, `get_discussion_post_list.php?course_id=${id}`), options, DISCUSSION_POSTS_LOAD_ERROR),
  ]);

  // Course information remains useful even when the separate posts service is
  // unavailable. Session expiry and cancellation still stop the whole load.
  for (const result of [infoResult, listResult]) {
    if (result.status === 'rejected' && (result.reason?.name === 'AbortError' || result.reason?.status === 401)) {
      throw result.reason;
    }
  }
  if (infoResult.status === 'rejected') throw infoResult.reason;
  const courseInfo = parseCourseInfo(infoResult.value.data);
  let parsed;
  try {
    if (listResult.status === 'rejected') throw listResult.reason;
    parsed = parsePosts(listResult.value.data, listResult.value.raw, id);
  } catch (error) {
    if (error.status === 404) {
      return { courseInfo, posts: [], failedCount: 0, error: null, postsError: null, postsAvailable: false };
    }
    return { courseInfo, posts: [], failedCount: 0, error: null, postsError: error.message || DISCUSSION_POSTS_LOAD_ERROR, postsAvailable: true };
  }
  const withAuthors = await Promise.all(parsed.posts.map(async (post) => {
    try {
      const response = await readResponse(apiUrl(baseUrl, `get_user_info.php?user_id=${post.user_id}`), options);
      const name = authorName(response.data);
      return name === null ? null : { ...post, authorName: name };
    } catch (error) {
      if (error?.name === 'AbortError' || error?.status === 401) throw error;
      return null;
    }
  }));

  const posts = withAuthors.filter(Boolean).sort((a, b) => (
    Date.parse(b.created_at.replace(' ', 'T')) - Date.parse(a.created_at.replace(' ', 'T'))
    || b.post_id - a.post_id
  ));
  return { courseInfo, posts, failedCount: parsed.failedCount + withAuthors.length - posts.length, error: null, postsError: null, postsAvailable: true };
}

export async function deleteDiscussionPost({ postId, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(postId);
  if (id === null) throw requestError('Error: Invalid post ID', 400);
  await readResponse(apiUrl(baseUrl, `delete_post.php?post_id=${id}`), {
    method: 'DELETE',
    credentials: 'include',
    signal,
  }, DELETE_ERROR, true);
}


export async function leaveCourse({ courseId, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(courseId);
  if (id === null) throw requestError('Error: Invalid course ID', 400);

  await readResponse(apiUrl(baseUrl, `delete_course_enrollment.php?course_id=${id}`), {
    method: 'DELETE',
    credentials: 'include',
    signal,
  }, 'Error: Failed to leave course', true);
}
