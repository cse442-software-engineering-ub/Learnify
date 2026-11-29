const DELETE_NOTE_URL = `${import.meta.env.BASE_URL}api/delete_note.php`

export async function deleteNotePermanently(noteId) {
  if (!/^[1-9]\d*$/.test(String(noteId))) {
    throw new Error('Invalid note ID.')
  }

  const response = await fetch(
    `${DELETE_NOTE_URL}?note_id=${encodeURIComponent(noteId)}`,
    {
      method: 'DELETE',
      credentials: 'include',
    }
  )

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to permanently delete note.')
  }

  if (!response.ok || data.error) {
    const error = new Error(data.error || 'Failed to permanently delete note.')
    error.status = response.status
    throw error
  }

  return data
}
