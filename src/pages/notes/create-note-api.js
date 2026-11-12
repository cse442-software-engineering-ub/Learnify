const CREATE_NOTE_URL = `${import.meta.env.BASE_URL}api/create_note.php`

export async function createNote({ title, body }) {
  const response = await fetch(CREATE_NOTE_URL, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      body,
    }),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to create note.')
  }

  if (!data.note_id) {
    throw new Error('The note was created, but the server did not return a note ID.')
  }

  return data
}
