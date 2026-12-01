import { readNoteResponse } from './note-api-response'

const TRASH_NOTE_URL = `${import.meta.env.BASE_URL}api/trash_note.php`

export async function trashNote(noteId) {
  if (!/^[1-9]\d*$/.test(String(noteId))) {
    throw new Error('Invalid note ID.')
  }

  const response = await fetch(
    `${TRASH_NOTE_URL}?note_id=${encodeURIComponent(noteId)}`,
    {
      method: 'POST',
      credentials: 'include',
    }
  )

  return readNoteResponse(response, 'Failed to move note to trash.')
}
