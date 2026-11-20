// Keep HTTP status information even when an error response is empty or HTML.
// Callers must distinguish an expired session (401) from missing notes (404).
export async function readNoteResponse(response, fallbackMessage) {
  let data
  try {
    data = await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw Object.assign(new Error(fallbackMessage), { status: response.status })
  }

  if (!response.ok || !data || typeof data !== 'object' || Array.isArray(data) || data.error) {
    const message = typeof data?.error === 'string' ? data.error : fallbackMessage
    throw Object.assign(new Error(message), { status: response.status })
  }

  return data
}
