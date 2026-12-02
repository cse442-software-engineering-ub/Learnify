const RECOVER_NOTE_URL = `${import.meta.env.BASE_URL}api/recover_note.php`

export async function recoverNote(noteId) {
  if (!/^[1-9]\d*$/.test(String(noteId))) {
    throw new Error('Invalid note ID.')
  }

  const response = await fetch(
    `${RECOVER_NOTE_URL}?note_id=${encodeURIComponent(noteId)}`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to restore note.')
  }

  if (!response.ok || data.error) {
    const error = new Error(data.error || 'Failed to restore note.')
    error.status = response.status
    throw error
  }

  return data
}
