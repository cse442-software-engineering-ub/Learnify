const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

export const EDIT_POST_LIMITS = {
  title: 100,
  body: 3000,
}

export async function editStudyGroupPost({ postId, title, body }) {
  const id = Number(postId)
  const trimmedTitle = title.trim()
  const trimmedBody = body.trim()

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Invalid post ID.')
  }

  if (!trimmedTitle) {
    throw new Error('Your post needs a title.')
  }

  if (
    Array.from(trimmedTitle).length > EDIT_POST_LIMITS.title ||
    Array.from(trimmedBody).length > EDIT_POST_LIMITS.body
  ) {
    throw new Error('Post exceeds the character limit.')
  }

  const response = await fetch(`${apiBase}/api/patch_study_group_post.php`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      post_id: id,
      title: trimmedTitle,
      body: trimmedBody,
    }),
  })

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to edit post')
  }

  if (!response.ok || data?.error) {
    const error = new Error(data?.error || 'Failed to edit post')
    error.status = response.status
    throw error
  }

  if (data?.message !== 'Post edited') {
    throw new Error('Invalid response from server')
  }

  return data
}
