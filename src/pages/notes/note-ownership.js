export const NOT_OWNER_MESSAGE = 'You can only move notes you own to trash.'

function positiveId(value) {
  const id = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

// The note's owner from a get_note.php response, or null when it is not sent.
export function getNoteOwnerId(data) {
  if (!data || typeof data !== 'object') return null
  return positiveId(data.author_id) ?? positiveId(data.owner_id) ?? positiveId(data.user_id)
}

// Only a confirmed owner may move a note to trash. When the response does not
// say who owns the note, the answer is no, so the Delete action stays hidden.
export function isNoteOwner(note, user) {
  if (!note || typeof note !== 'object') return false
  if (typeof note.is_owner === 'boolean') return note.is_owner

  const ownerId = positiveId(note.author_id)
  const userId = positiveId(user?.user_id)
  return ownerId !== null && userId !== null && ownerId === userId
}

// The backend answers 403 for a note the user does not own. Older backends
// answer 401 with an ownership message; neither means the session expired.
export function isNotOwnerError(error) {
  if (!error) return false
  if (error.status === 403) return true
  return error.status === 401 && /do(?:es)? not own|not the owner|not your note/i.test(error.message || '')
}
