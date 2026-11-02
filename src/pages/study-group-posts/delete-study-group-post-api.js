const apiBase = import.meta.env.BASE_URL.replace(/\/$/, '')

export async function deleteStudyGroupPost(postId) {
  const response = await fetch(
    `${apiBase}/api/delete_study_group_post.php?post_id=${encodeURIComponent(postId)}`,
    {
      method: 'DELETE',
      credentials: 'include',
    }
  )

  const data = await response.json().catch(() => {
    throw new Error('Failed to delete post')
  })

  if (response.status === 404 && data.error === 'Post does not exist') {
    return { message: 'Post already deleted' }
  }

  if (!response.ok || data.error) {
    const error = new Error(data.error || 'Failed to delete post')
    error.status = response.status
    throw error
  }

  return data
}
