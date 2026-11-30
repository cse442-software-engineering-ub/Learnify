const PIN_NOTE_URL = `${import.meta.env.BASE_URL}api/set_note_pin.php`

export async function setNotePinned(noteId, isPinned) {
  const response = await fetch(PIN_NOTE_URL, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      note_id: noteId,
      is_pinned: isPinned
    })
  })

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Invalid response from the note pin API.')
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Failed to update pinned status.')
    error.status = response.status
    throw error
  }

  if (data.success !== true ||
      Number(data.note_id) !== Number(noteId) ||
      typeof data.is_pinned !== 'boolean') {
    throw new Error('Invalid pinned note response.')
  }

  return data
}
