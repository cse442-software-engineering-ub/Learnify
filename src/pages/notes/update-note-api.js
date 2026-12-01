import { readNoteResponse } from './note-api-response'

const UPDATE_NOTE_URL = `${import.meta.env.BASE_URL}api/update_note.php`
export const UPDATE_FAILED_MESSAGE = 'Failed to update note.'

export async function updateNote(noteId, title, body) {
  let response
  try {
    response = await fetch(UPDATE_NOTE_URL, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note_id: String(noteId), title, body }),
    })
  } catch {
    // A blocked or offline request has no HTTP status to report.
    throw new Error(UPDATE_FAILED_MESSAGE)
  }

  return readNoteResponse(response, UPDATE_FAILED_MESSAGE)
}
