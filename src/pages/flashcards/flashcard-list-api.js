const FLASHCARD_LIST_URL = `${import.meta.env.BASE_URL}api/get_flashcard_set_list.php`

export async function getFlashcardSets(signal) {
  const response = await fetch(FLASHCARD_LIST_URL, {
    method: 'GET',
    credentials: 'include',
    signal,
  })

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error('Failed to load flashcard sets.')
  }

  if (!response.ok) {
    const error = new Error(
      data.message || 'Failed to load flashcard sets.'
    )
    error.status = response.status
    throw error
  }

  if (!Array.isArray(data.flashcard_sets)) {
    throw new Error('Invalid flashcard set data received.')
  }

  return data.flashcard_sets
}
