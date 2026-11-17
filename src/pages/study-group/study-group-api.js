import { getStudyGroupPostAuthor } from '../study-group-posts/study-group-post-api';
import { UNLIMITED_MEMBERS, isUnlimitedMembers } from '../../study-groups';

const GROUP_ERROR = 'Error: Failed to load study group';
const MEMBERS_ERROR = 'Error: Failed to load study group members';
const POSTS_ERROR = 'Error: Failed to load study group posts';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function positiveInteger(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function requestError(message, status = 0) {
  return Object.assign(new Error(message), { status });
}

function checkAbort(signal) {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
  }
}

async function readJson({ groupId, baseUrl, signal, endpoint, fallback, preserveError = false }) {
  checkAbort(signal);
  const prefix = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let response;
  let data;
  try {
    response = await fetch(`${prefix}api/${endpoint}?group_id=${encodeURIComponent(groupId)}`, {
      method: 'GET',
      credentials: 'include',
      signal,
    });
    data = await response.json();
  } catch (error) {
    checkAbort(signal);
    if (error?.name === 'AbortError') throw error;
    throw requestError(fallback, response?.status);
  }
  checkAbort(signal);
  if (!response.ok || !isRecord(data) || Object.hasOwn(data, 'error')) {
    const message = preserveError && typeof data?.error === 'string' && data.error.trim()
      ? `Error: ${data.error}`
      : fallback;
    throw requestError(message, response.status);
  }
  return data;
}

export function getMemberName(member, userId) {
  const name = [member?.first_name, member?.last_name]
    .filter((part) => typeof part === 'string')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  return name || `User ${userId}`;
}

export async function loadStudyGroupInfo({ groupId, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(groupId);
  if (id === null) throw requestError('Error: Invalid Group ID', 400);
  const data = await readJson({
    groupId: id, baseUrl, signal, endpoint: 'get_study_group_info.php',
    fallback: GROUP_ERROR, preserveError: true,
  });
  const maxMembers = data.max_members == null ? null
    : isUnlimitedMembers(data.max_members) ? UNLIMITED_MEMBERS : Number(data.max_members);
  if (positiveInteger(data.group_id) !== id || typeof data.name !== 'string' || !data.name.trim()
    || (data.description != null && typeof data.description !== 'string')
    || (maxMembers !== null && maxMembers !== UNLIMITED_MEMBERS && (!Number.isSafeInteger(maxMembers) || maxMembers < 0))) {
    throw requestError(GROUP_ERROR);
  }
  return { ...data, group_id: id, description: data.description ?? '', max_members: maxMembers };
}

export async function loadStudyGroupMembers({ groupId, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(groupId);
  if (id === null) throw requestError(MEMBERS_ERROR);
  const data = await readJson({
    groupId: id, baseUrl, signal, endpoint: 'get_study_group_members.php', fallback: MEMBERS_ERROR,
  });
  if (!isRecord(data.members)) throw requestError(MEMBERS_ERROR);
  const seen = new Set();
  return Object.entries(data.members).map(([key, member]) => {
    const userId = positiveInteger(key);
    if (userId === null || seen.has(userId) || !isRecord(member)
      || (member.first_name != null && typeof member.first_name !== 'string')
      || (member.last_name != null && typeof member.last_name !== 'string')) {
      throw requestError(MEMBERS_ERROR);
    }
    seen.add(userId);
    return {
      user_id: userId,
      name: getMemberName(member, userId),
      is_admin: member.is_admin === true || member.is_admin === 1 || member.is_admin === '1',
    };
  });
}

export async function loadStudyGroupPosts({ groupId, baseUrl = '/', signal } = {}) {
  const id = positiveInteger(groupId);
  if (id === null) throw requestError(POSTS_ERROR);
  const data = await readJson({
    groupId: id, baseUrl, signal, endpoint: 'get_study_group_post_list.php', fallback: POSTS_ERROR,
  });
  if (!isRecord(data.posts)) throw requestError(POSTS_ERROR);
  const seen = new Set();
  const posts = Object.entries(data.posts).map(([key, post]) => {
    const postId = positiveInteger(key);
    const userId = positiveInteger(post?.user_id);
    const replies = typeof post?.no_replies === 'number' || typeof post?.no_replies === 'string'
      ? Number(post.no_replies) : NaN;
    const timestamp = typeof post?.created_at === 'string' ? Date.parse(post.created_at.replace(' ', 'T')) : NaN;
    if (postId === null || seen.has(postId) || !isRecord(post)
      || (Object.hasOwn(post, 'post_id') && positiveInteger(post.post_id) !== postId)
      || positiveInteger(post.group_id) !== id || userId === null
      || typeof post.title !== 'string' || !post.title.trim()
      || (post.body != null && typeof post.body !== 'string') || !Number.isFinite(timestamp)
      || !Number.isSafeInteger(replies) || replies < 0) {
      throw requestError(POSTS_ERROR);
    }
    seen.add(postId);
    return { ...post, post_id: postId, group_id: id, user_id: userId, body: post.body ?? '', no_replies: replies };
  });

  // Historical post authors may no longer be in the current member roster.
  const authorNames = new Map();
  await Promise.all([...new Set(posts.map((post) => post.user_id))].map(async (userId) => {
    try {
      const name = await getStudyGroupPostAuthor(userId, signal, baseUrl);
      authorNames.set(userId, name);
    } catch (error) {
      checkAbort(signal);
      if (error?.name === 'AbortError' || error?.status === 401) throw error;
      authorNames.set(userId, `User ${userId}`);
    }
  }));
  checkAbort(signal);

  return posts.sort((left, right) => (
    Date.parse(right.created_at.replace(' ', 'T')) - Date.parse(left.created_at.replace(' ', 'T'))
    || right.post_id - left.post_id
  )).map((post) => ({ ...post, authorName: authorNames.get(post.user_id) }));
}
