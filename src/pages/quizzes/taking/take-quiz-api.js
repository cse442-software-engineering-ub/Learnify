const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;

function responseError(message, status) {
  const error = new Error(message);
  if (status !== undefined) error.status = status;
  return error;
}

// The PHP endpoints cast IDs to integers, but accept decimal strings defensively.
export function toPositiveId(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^[1-9]\d*$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

const toCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

// Shared by the quiz taking and quiz history adapters. Authentication uses the session cookie.
export async function requestQuizJson(endpoint, {
  baseUrl = import.meta.env?.BASE_URL ?? '/',
  method = 'GET',
  params,
  body,
  signal,
  fallback,
} = {}) {
  const prefix = baseUrl === '' || baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const query = params ? `?${new URLSearchParams(params)}` : '';
  let response;
  try {
    response = await fetch(`${prefix}api/${endpoint}${query}`, {
      method,
      credentials: 'include',
      signal,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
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

  if (response.status === 401) throw responseError('Your session has expired. Please log in again.', 401);
  if (response.status !== 200 || (isObject(data) && Object.hasOwn(data, 'error'))) {
    throw responseError(isObject(data) && hasText(data.error) ? data.error : `${fallback} (HTTP ${response.status}).`, response.status);
  }
  return data;
}

// Normalizes get_quiz.php output. Order comes from the backend's question_order/answer_order sorting.
export function parseQuiz(data) {
  const invalid = () => responseError('The quiz service returned an invalid quiz.');
  if (!isObject(data) || !Array.isArray(data.questions)) throw invalid();
  const id = toPositiveId(data.quiz_id);
  if (id === null || !hasText(data.title)) throw invalid();

  const questionIds = new Set();
  const answerIds = new Set();
  const questions = data.questions.map((question) => {
    const questionId = toPositiveId(question?.question_id);
    if (questionId === null || questionIds.has(questionId) || typeof question.body !== 'string' || !Array.isArray(question.answers)) throw invalid();
    questionIds.add(questionId);
    return {
      id: questionId,
      body: question.body,
      answers: question.answers.map((answer) => {
        const answerId = toPositiveId(answer?.answer_id);
        if (answerId === null || answerIds.has(answerId) || typeof answer.body !== 'string') throw invalid();
        answerIds.add(answerId);
        return { id: answerId, body: answer.body };
      }),
    };
  });

  return {
    id,
    title: data.title,
    course: typeof data.course === 'string' ? data.course : '',
    description: typeof data.description === 'string' ? data.description : '',
    questions,
  };
}

export async function loadQuiz(quizId, { baseUrl, signal } = {}) {
  const data = await requestQuizJson('get_quiz.php', {
    baseUrl,
    params: { quiz_id: quizId },
    signal,
    fallback: 'Unable to load the quiz',
  });
  return parseQuiz(data);
}

export function parseQuizResult(data) {
  const score = toCount(data?.score);
  const total = toCount(data?.total);
  if (score === null || total === null || score > total) {
    throw responseError('The quiz service returned an invalid result.');
  }
  return { score, total };
}

// Sends submit_quiz.php its expected body: { answers: [{ question_id, answer_id }] }.
export async function submitQuiz(quizId, answers, { baseUrl, signal } = {}) {
  const data = await requestQuizJson('submit_quiz.php', {
    baseUrl,
    method: 'POST',
    params: { quiz_id: quizId },
    body: { answers },
    signal,
    fallback: 'Unable to submit the quiz',
  });
  return parseQuizResult(data);
}
