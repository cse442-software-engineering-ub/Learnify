import { readNoteResponse } from './note-api-response'

const UPDATE_NOTE_URL = `${import.meta.env.BASE_URL}api/update_note.php`

export async function updateNote(noteId, body, title) {
  const response = await fetch(UPDATE_NOTE_URL, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note_id: noteId, body, title }),
  })

  return readNoteResponse(response, 'Failed to update note.')
}
