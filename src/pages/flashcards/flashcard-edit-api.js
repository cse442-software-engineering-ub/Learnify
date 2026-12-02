const EDIT_FLASHCARD_URL = `${import.meta.env.BASE_URL}api/patch_flashcard_set.php`

// payload: { set_id, title, description, updated_cards, new_cards, deleted_card_ids }
export async function updateFlashcardSet(payload) {
  const response = await fetch(EDIT_FLASHCARD_URL, {
    method: 'PATCH',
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
    const error = new Error('Unable to save changes. Please try again.')
    error.status = response.status
    throw error
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Unable to save changes.')
    error.status = response.status
    error.errors = data?.errors && typeof data.errors === 'object' ? data.errors : {}
    throw error
  }

  return data
}
