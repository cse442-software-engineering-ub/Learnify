export function sortNotesByPin(notes) {
  if (!Array.isArray(notes)) return []

  return [...notes].sort((a, b) => {
    const aPinned = a.is_pinned === true || a.is_pinned === 1
    const bPinned = b.is_pinned === true || b.is_pinned === 1

    if (aPinned !== bPinned) {
      return aPinned ? -1 : 1
    }

    return Number(b.note_id) - Number(a.note_id)
  })
}
