const CREATE_FLASHCARD_URL = `${import.meta.env.BASE_URL}api/post_flashcard_set.php`

export async function createFlashcardSet(payload) {
  const response = await fetch(CREATE_FLASHCARD_URL, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  let data

  try {
    data = await response.json()
  } catch {
    throw new Error('Unable to create flashcard set. Please try again.')
  }

  if (!response.ok) {
    const error = new Error(
      data.message || 'Unable to create flashcard set.'
    )
    error.status = response.status
    error.errors = data.errors || {}
    throw error
  }

  return data
}
