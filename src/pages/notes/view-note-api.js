import { getNoteOwnerId } from './note-ownership'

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

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to load note.')
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Failed to load note.')
    error.status = response.status
    throw error
  }

  return {
    note_id: data.id,
    title: data.title,
    body: data.content,
    author_id: getNoteOwnerId(data),
    is_owner: typeof data.is_owner === 'boolean' ? data.is_owner : null,
  }
}
