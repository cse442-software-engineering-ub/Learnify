const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

function responseError(message, status) {
  const error = new Error(message);
  if (status !== undefined) error.status = status;
  return error;
}

// Shared by the HTTP integration and injected creation handlers.
export function parseQuizCreationResponse(data) {
  if (isObject(data) && Object.hasOwn(data, 'error')) {
    throw responseError(hasText(data.error) ? data.error : 'The quiz service returned an invalid error response.');
  }
  // The PHP endpoint returns database IDs as decimal strings.
  const quizId = data?.quiz_id;
  if (!isObject(data) || !hasText(data.message) || typeof quizId !== 'string' || !/^[1-9]\d*$/.test(quizId) || !Number.isSafeInteger(Number(quizId))) {
    throw responseError('The quiz service returned an invalid creation response.');
  }
  return { message: data.message, quiz_id: quizId };
}

// Used by CreateQuiz unless a custom creation handler is supplied.
// Authentication uses the browser session cookie, just like the other APIs.
export async function createQuiz(payload, { baseUrl = import.meta.env?.BASE_URL ?? '/', signal } = {}) {
  const prefix = baseUrl === '' || baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let response;
  try {
    response = await fetch(`${prefix}api/create_quiz.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      signal,
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw responseError('Unable to reach the quiz service. Check your connection and try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw responseError(`The quiz service returned an invalid JSON response (HTTP ${response.status}).`, response.status);
  }

  if (response.status !== 200) {
    throw responseError(
      isObject(data) && hasText(data.error)
        ? data.error
        : `Unable to create the quiz (HTTP ${response.status}).`,
      response.status,
    );
  }

  try {
    return parseQuizCreationResponse(data);
  } catch (error) {
    error.status = response.status;
    throw error;
  }
}
