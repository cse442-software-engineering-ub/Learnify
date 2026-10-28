const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

// The final endpoint path and request format will be confirmed
// when the backend task is finished.
export async function deleteStudyGroupPost(postId) {
  const response = await fetch(
    `${apiBase}/api/delete_study_group_post.php`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ post_id: Number(postId) }),
    }
  )

  const data = await response.json().catch(() => {
    throw new Error('Failed to delete post')
  })

  if (!response.ok || data.error) {
    const error = new Error(data.error || 'Failed to delete post')
    error.status = response.status
    throw error
  }

  return data
}
