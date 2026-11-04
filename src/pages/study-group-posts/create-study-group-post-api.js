const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

export const CREATE_POST_LIMITS = {
  title: 100,
  body: 3000,
}

export async function createStudyGroupPost({ groupId, title, body }) {
  const id = Number(groupId)
  const trimmedTitle = title.trim()
  const trimmedBody = body.trim()

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Invalid study group.')
  }

  if (!trimmedTitle) {
    throw new Error('Your post needs a title.')
  }

  if (Array.from(trimmedTitle).length > CREATE_POST_LIMITS.title ||
      Array.from(trimmedBody).length > CREATE_POST_LIMITS.body) {
    throw new Error('Post exceeds the character limit.')
  }

  const response = await fetch(`${apiBase}/api/post_study_group_post.php`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      group_id: id,
      title: trimmedTitle,
      body: trimmedBody,
    }),
  })

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to create post')
  }

  if (!response.ok || data?.error) {
    const error = new Error(data?.error || 'Failed to create post')
    error.status = response.status
    throw error
  }

  const postId = Number(data?.post_id)

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    throw new Error('Invalid response from server')
  }

  return {
    postId,
    groupId: Number(data.group_id),
    createdAt: data.created_at,
  }
}
