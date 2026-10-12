export const RECENT_NOTES_EMPTY_MESSAGE =
  "You haven't created any notes yet. Click 'New note' to get started!";

export const RECENT_NOTES_LOAD_ERROR = 'Error: Failed to load notes';

const MAX_RECENT_NOTES = 6;
const PREVIEW_LENGTH = 100;

export function formatNotePreview(body) {
  const characters = Array.from(body);

  return characters.length >= PREVIEW_LENGTH
    ? `${characters.slice(0, PREVIEW_LENGTH).join('')} ...`
    : body;
}

function isValidNote(note) {
  return (
    note !== null &&
    typeof note === 'object' &&
    !Array.isArray(note) &&
    Number.isInteger(note.note_id) &&
    note.note_id > 0 &&
    typeof note.title === 'string' &&
    typeof note.body === 'string' &&
    !/[\r\n]/.test(note.body)
  );
}

export function parseRecentNotes(data) {
  if (
    data === null ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !Array.isArray(data.note)
  ) {
    throw new Error(RECENT_NOTES_LOAD_ERROR);
  }

  const candidates = data.note.slice(0, MAX_RECENT_NOTES);
  const notes = candidates.filter(isValidNote);
  const failedCount = candidates.length - notes.length;

  return {
    notes,
    error: failedCount
      ? `Error: ${failedCount} ${failedCount === 1 ? 'note' : 'notes'} failed to load`
      : null,
  };
}

export async function loadRecentNotes({
  apiUrl,
  signal,
} = {}) {
  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      credentials: 'include',
      signal,
    });

    if (!response.ok) {
      const error = new Error(RECENT_NOTES_LOAD_ERROR);
      error.status = response.status;
      throw error;
    }

    return parseRecentNotes(await response.json());
  } catch (error) {
    if (error?.name === 'AbortError' || error?.status) {
      throw error;
    }

    throw new Error(RECENT_NOTES_LOAD_ERROR);
  }
}
