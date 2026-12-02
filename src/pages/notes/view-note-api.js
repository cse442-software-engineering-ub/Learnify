import { getNoteOwnerId } from './note-ownership'
import { readNoteResponse } from './note-api-response'

const GET_NOTE_URL =`${import.meta.env.BASE_URL}api/get_note.php`

export async function getNote(noteId, signal) {
  const response = await fetch(
    `${GET_NOTE_URL}?id=${encodeURIComponent(noteId)}`,
    {
      method: 'GET',
      credentials: 'include',
      signal,
    }
  )

  const data = await readNoteResponse(response, 'Failed to load note.')

  return {
    note_id: data.id,
    title: data.title,
    body: data.content,
    author_id: getNoteOwnerId(data),
    is_owner: typeof data.is_owner === 'boolean' ? data.is_owner : null,
  }
}
