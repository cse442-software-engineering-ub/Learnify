const FLASHCARD_SET_URL = `${import.meta.env.BASE_URL}api/get_flashcard_set.php`

const INVALID_DATA_MESSAGE = 'Invalid flashcard set data received.'

// IDs are JSON integers in the signed MySQL INT range; strings such as "5" are rejected.
function isValidId(value) {
  return Number.isSafeInteger(value) && value >= 1 && value <= 2147483647
}

function isValidCard(card) {
  return (
    card !== null &&
    typeof card === 'object' &&
    isValidId(card.card_id) &&
    typeof card.question === 'string' &&
    typeof card.answer === 'string'
  )
}

export async function getFlashcardSet(setId, signal) {
  const response = await fetch(
    `${FLASHCARD_SET_URL}?set_id=${encodeURIComponent(setId)}`,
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
    throw new Error('Failed to load flashcard set.')
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Failed to load flashcard set.')
    error.status = response.status
    throw error
  }

  if (
    data === null ||
    typeof data !== 'object' ||
    typeof data.title !== 'string' ||
    data.author === null ||
    typeof data.author !== 'object' ||
    !isValidId(data.author.user_id) ||
    (data.description != null && typeof data.description !== 'string') ||
    !Array.isArray(data.cards) ||
    !data.cards.every(isValidCard)
  ) {
    throw new Error(INVALID_DATA_MESSAGE)
  }

  return {
    set_id: data.set_id,
    title: data.title,
    description: data.description || '',
    // author_id decides whether the signed-in user may edit the set.
    author_id: data.author.user_id,
    author_username:
      typeof data.author.username === 'string' ? data.author.username : '',
    cards: data.cards.map((card) => ({
      card_id: card.card_id,
      question: card.question,
      answer: card.answer,
    })),
  }
}
