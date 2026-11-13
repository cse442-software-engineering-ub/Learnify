const TRASH_LIST_URL = `${import.meta.env.BASE_URL}api/get_trashed_notes.php`

export async function getTrashedNotes(signal) {
  const response = await fetch(TRASH_LIST_URL, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to load trashed notes.')
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Failed to load trashed notes.')
    error.status = response.status
    throw error
  }

  if (!Array.isArray(data.notes)) {
    throw new Error('Invalid trash list data.')
  }

  return data.notes
}
