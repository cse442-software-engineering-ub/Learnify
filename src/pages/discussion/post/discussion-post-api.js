const POST_ERROR = 'Error: Post failed to load';
const REPLIES_ERROR = 'Error: replies failed to load';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function requestError(message, status = 0) {
  return Object.assign(new Error(message), { status });
}

function positiveInteger(value) {
  if ((typeof value !== 'string' && typeof value !== 'number') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Validate the calendar before constructing a Date: JavaScript otherwise rolls
// invalid dates such as February 30 into the following month.
function parseTimestamp(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fraction, zone] = match;
  const [year, month, day, hour, minute, second] = [yearText, monthText, dayText, hourText ?? 0, minuteText ?? 0, secondText ?? 0].map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return null;
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month - 1, day);
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) return null;
  const milliseconds = Number((fraction ?? '').slice(0, 3).padEnd(3, '0'));
  let timestamp;
  if (zone) {
    calendar.setUTCHours(hour, minute, second, milliseconds);
    const zoneHours = zone === 'Z' ? 0 : Number(zone.slice(1, 3));
    const zoneMinutes = zone === 'Z' ? 0 : Number(zone.slice(4, 6));
    if (zoneHours > 23 || zoneMinutes > 59) return null;
    const direction = zone.startsWith('-') ? -1 : 1;
    timestamp = calendar.getTime() - direction * (zoneHours * 60 + zoneMinutes) * 60_000;
  } else {
    const local = new Date(0);
    local.setFullYear(year, month - 1, day);
    local.setHours(hour, minute, second, milliseconds);
    timestamp = local.getTime();
  }
  return { year, month, day, timestamp, hasTime: hourText !== undefined };
}

export function formatPostDate(value, now = Date.now()) {
  const date = parseTimestamp(value);
  if (!date) return '';
  const elapsed = Number(now) - date.timestamp;
  if (date.hasTime && elapsed >= 0 && elapsed < 10 * 60_000) return 'Just now';
  return `${MONTHS[date.month - 1]} ${date.day}, ${date.year}`;
}

function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
}

function responseError(data, status, fallback) {
  const message = typeof data?.error === 'string' ? data.error : '';
  if (status === 401 || /not authenticated|missing auth[_ ]token|invalid or expired auth[_ ]token/i.test(message)) {
    return requestError('Error: User not authenticated', 401);
  }
  if (status === 403 || /not authorized|not member|not enrolled|access denied|forbidden/i.test(message)) {
    return requestError('Error: User not authorized to view post', 403);
  }
  if (status === 404 && /post not found|post does not exist/i.test(message)) {
    return requestError('Error: Post not found', 404);
  }

  return requestError(fallback, status);
}

async function readJson(baseUrl, endpoint, params, signal, fallback) {
  checkAbort(signal);
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let response;
  let raw;
  try {
    response = await fetch(`${prefix}api/${endpoint}?${new URLSearchParams(params)}`, {
      method: 'GET', credentials: 'include', signal,
    });
    raw = await response.text();
  } catch (error) {
    checkAbort(signal);
    if (error?.name === 'AbortError') throw error;
    throw requestError(fallback);
  }
  checkAbort(signal);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw responseError(null, response.status, fallback);
  }
  if (!response.ok || data?.error) throw responseError(data, response.status, fallback);
  return data;
}

function parsePost(data, courseId, postId) {
  if (!isRecord(data) || !isRecord(data.post)) throw requestError(POST_ERROR);
  let record = data.post;
  let id = record.post_id;
  if (!Object.hasOwn(record, 'post_id')) {
    const entries = Object.entries(record);
    if (entries.length !== 1) throw requestError(POST_ERROR);
    [id, record] = entries[0];
  }
  if (Array.isArray(record)) {
    if (record.length !== 5) throw requestError(POST_ERROR);
    const [course_id, user_id, created_at, title, body] = record;
    record = { course_id, user_id, created_at, title, body };
  }
  if (!isRecord(record) || positiveInteger(id) !== postId
    || (Object.hasOwn(record, 'post_id') && positiveInteger(record.post_id) !== postId)
    || positiveInteger(record.course_id) !== courseId || positiveInteger(record.user_id) === null
    || typeof record.title !== 'string' || !record.title.trim()
    || !Object.hasOwn(record, 'body') || (record.body !== null && typeof record.body !== 'string')
    || !parseTimestamp(record.created_at)) throw requestError(POST_ERROR);
  return { postId, courseId, userId: positiveInteger(record.user_id), title: record.title, body: record.body ?? '', createdAt: record.created_at };
}

function parseReplies(data, postId) {
  if (!isRecord(data) || (!isRecord(data.replies) && !Array.isArray(data.replies))) throw requestError(REPLIES_ERROR);
  const entries = Array.isArray(data.replies)
    ? data.replies.map((reply) => [reply?.reply_id, reply])
    : Object.entries(data.replies);
  const replies = [];
  const seen = new Set();
  let failedReplyCount = 0;
  for (let [id, record] of entries) {
    if (Array.isArray(record)) {
      const [post_id, user_id, created_at, body] = record;
      record = record.length === 4 ? { post_id, user_id, created_at, body } : null;
    }
    const replyId = positiveInteger(id);
    if (!isRecord(record) || replyId === null || seen.has(replyId)
      || (Object.hasOwn(record, 'reply_id') && positiveInteger(record.reply_id) !== replyId)
      || positiveInteger(record.post_id) !== postId || positiveInteger(record.user_id) === null
      || typeof record.body !== 'string' || !record.body.trim() || !parseTimestamp(record.created_at)) {
      failedReplyCount += 1;
      continue;
    }
    seen.add(replyId);
    replies.push({ replyId, postId, userId: positiveInteger(record.user_id), body: record.body, createdAt: record.created_at });
  }
  replies.sort((left, right) => parseTimestamp(left.createdAt).timestamp - parseTimestamp(right.createdAt).timestamp || left.replyId - right.replyId);
  return { replies, failedReplyCount };
}

function parseAuthor(data, userId) {
  const author = data?.user_info ?? data;
  if (!isRecord(author) || (Object.hasOwn(author, 'user_id') && positiveInteger(author.user_id) !== userId)
    || typeof author.first_name !== 'string' || (author.last_name != null && typeof author.last_name !== 'string')) return null;
  const name = [author.first_name, author.last_name]
    .filter((part) => typeof part === 'string').map((part) => part.trim())
    .filter((part) => part && part.toLowerCase() !== 'null').join(' ');
  return name || null;
}

function mustPropagate(error) {
  return error?.name === 'AbortError' || error?.status === 401 || error?.status === 403;
}

export async function loadDiscussionPost({ courseId, postId, baseUrl = '/', signal } = {}) {
  const course = positiveInteger(courseId);
  const id = positiveInteger(postId);
  if (course === null || id === null) throw requestError(POST_ERROR, 400);
  const authorRequests = new Map();
  const getAuthor = (userId) => {
    if (!authorRequests.has(userId)) {
      authorRequests.set(userId, readJson(baseUrl, 'get_user_info.php', { user_id: userId }, signal, POST_ERROR)
        .then((data) => parseAuthor(data, userId)));
    }
    return authorRequests.get(userId);
  };
  // Validate and resolve the post before exposing or requesting its replies.
  const post = parsePost(await readJson(baseUrl, 'get_discussion_post.php', { post_id: id }, signal, POST_ERROR), course, id);
  post.authorName = await getAuthor(post.userId);
  if (!post.authorName) throw requestError(POST_ERROR);
  let parsed;
  try {
    parsed = parseReplies(await readJson(baseUrl, 'get_discussion_replies.php', { post_id: id }, signal, REPLIES_ERROR), id);
  } catch (error) {
    if (mustPropagate(error)) throw error;
    return { post, replies: [], failedReplyCount: 0, repliesError: REPLIES_ERROR };
  }
  const withAuthors = await Promise.all(parsed.replies.map(async (reply) => {
    try {
      const authorName = await getAuthor(reply.userId);
      return authorName ? { ...reply, authorName } : null;
    } catch (error) {
      if (mustPropagate(error)) throw error;
      return null;
    }
  }));
  checkAbort(signal);
  const replies = withAuthors.filter(Boolean);
  return { post, replies, failedReplyCount: parsed.failedReplyCount + withAuthors.length - replies.length, repliesError: null };
}

export const REPLY_BODY_LIMIT = 3000;
const REPLY_ERROR = 'Error: Reply could not be posted. Please try again.';

// post_discussion_reply.php accepts only POST but reads post_id and body from
// the query string ($_GET), so they go in the URL. The same fields are also sent
// as a form body so the request keeps working if the endpoint later reads $_POST.
// The auth cookie identifies the author.
// The endpoint's length check uses PHP strlen (UTF-8 bytes), so count bytes too.
export function replyByteLength(body) {
  return new TextEncoder().encode(body).length;
}

export async function createDiscussionReply({ postId, body, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(postId);
  if (id === null) throw requestError('Error: Invalid post ID', 400);
  if (typeof body !== 'string' || !body.trim()) throw requestError('Error: Reply cannot be empty', 400);
  if ([...body].length > REPLY_BODY_LIMIT || replyByteLength(body) > REPLY_BODY_LIMIT) {
    throw requestError(`Error: Reply is too long (limit ${REPLY_BODY_LIMIT} characters; emoji and accented letters count as more than one)`, 400);
  }
  checkAbort(signal);
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let response;
  let raw;
  const fields = new URLSearchParams({ post_id: String(id), body }).toString();
  try {
    response = await fetch(`${prefix}api/post_discussion_reply.php?${fields}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: fields,
      signal,
    });
    raw = await response.text();
  } catch (error) {
    checkAbort(signal);
    if (error?.name === 'AbortError') throw error;
    throw requestError(REPLY_ERROR);
  }
  let data = null;
  try {
    data = raw.trim() ? JSON.parse(raw) : null;
  } catch {
    throw responseError(null, response.status, REPLY_ERROR);
  }
  if (!response.ok || !isRecord(data) || data.error || data.success === false) {
    const error = responseError(data, response.status, REPLY_ERROR);
    if (error.status === 403) error.message = 'Error: You are not allowed to reply to this post';
    // Validation errors (empty, only spaces, too long) are safe to show as-is.
    else if (error.status === 400 && typeof data?.error === 'string' && data.error.trim()) error.message = `Error: ${data.error}`;
    throw error;
  }
  return data;
}
