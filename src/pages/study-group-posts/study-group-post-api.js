const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

async function getJson(url, signal) {
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  const data = await response.json().catch(() => {
    throw new Error('Could not read the server response.')
  })

  if (!response.ok || data.error) {
    const error = new Error(data.error || 'Request failed.')
    error.status = response.status
    throw error
  }

  return data
}

export async function getStudyGroupPost(postId, signal) {
  const data = await getJson(
    `${apiBase}/api/get_study_group_post.php?post_id=${encodeURIComponent(postId)}`,
    signal
  )

  const values = data?.post?.[String(postId)]

  if (!Array.isArray(values) || values.length !== 6) {
    throw new Error('Invalid study group post response.')
  }

  const [groupId, userId, createdAt, title, body, isEdited] = values

  if (
    !Number.isSafeInteger(groupId) ||
    !Number.isSafeInteger(userId) ||
    typeof createdAt !== 'string' ||
    typeof title !== 'string' ||
    typeof body !== 'string' ||
    typeof isEdited !== 'boolean'
  ) {
    throw new Error('Invalid study group post response.')
  }

  return {
    postId: Number(postId),
    groupId,
    userId,
    createdAt,
    title,
    body,
    isEdited,
  }
}

export async function getStudyGroupReplies(postId, signal) {
  const data = await getJson(
    `${apiBase}/api/get_study_group_replies.php?post_id=${encodeURIComponent(postId)}`,
    signal
  )

  if (!data.replies || typeof data.replies !== 'object' || Array.isArray(data.replies)) {
    throw new Error('Invalid study group replies response.')
  }

  return Object.entries(data.replies).map(([replyId, reply]) => {
    if (
      !reply ||
      Number(reply.post_id) !== Number(postId) ||
      !Number.isSafeInteger(reply.user_id) ||
      typeof reply.created_at !== 'string' ||
      typeof reply.body !== 'string'
    ) {
      throw new Error('Invalid study group replies response.')
    }

    return {
      replyId: Number(replyId),
      postId: reply.post_id,
      userId: reply.user_id,
      createdAt: reply.created_at,
      body: reply.body,
    }
  })
}

export async function getStudyGroupPostAuthor(userId, signal, baseUrl = apiBase) {
  const prefix = baseUrl.replace(/\/$/, '')
  const data = await getJson(
    `${prefix}/api/get_user_info.php?user_id=${encodeURIComponent(userId)}`,
    signal
  )

  const user = data?.user_info

  if (!user || Number(user.user_id) !== Number(userId)) {
    throw new Error('Invalid user information response.')
  }

  const name = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(' ')
    .trim()

  return name || `User ${userId}`
}

export const STUDY_GROUP_REPLY_LIMIT = 3000

export async function postStudyGroupReply(postId, body, signal) {
  const response = await fetch(`${apiBase}/api/post_study_group_reply.php`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body, post_id: Number(postId) }),
    signal,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok || !data || data.error) {
    const error = new Error(data?.error || 'Request failed.')
    error.status = response.status
    throw error
  }

  return data
}
