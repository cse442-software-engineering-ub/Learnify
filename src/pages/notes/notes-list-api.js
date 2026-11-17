const NOTES_LIST_URL = `${import.meta.env.BASE_URL}api/get_notes.php`

export async function getNotes(signal) {
  const response = await fetch(NOTES_LIST_URL, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to load notes.')
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Failed to load notes.')
    error.status = response.status
    throw error
  }

  if (!Array.isArray(data.notes)) {
    throw new Error('Invalid notes list data.')
  }

  return data.notes
}
