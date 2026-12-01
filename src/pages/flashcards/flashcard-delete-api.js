const DELETE_FLASHCARD_URL = `${import.meta.env.BASE_URL}api/delete_flashcard_set.php`

export const DELETE_SUCCESS_MESSAGE = 'Flashcard set deleted successfully.'
export const DELETE_FAILED_MESSAGE = 'Unable to delete flashcard set. Please try again.'

// Resolves once the set is gone. A 404 means it was already deleted, which the
// caller treats the same as a successful delete.
export async function deleteFlashcardSet(setId) {
  let response
  try {
    response = await fetch(`${DELETE_FLASHCARD_URL}?set_id=${encodeURIComponent(setId)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
  } catch {
    // Network failure (offline, DNS, CORS): the server never answered.
    throw new Error(DELETE_FAILED_MESSAGE)
  }

  if (response.ok || response.status === 404) return

  const error = new Error(DELETE_FAILED_MESSAGE)
  error.status = response.status
  throw error
}
