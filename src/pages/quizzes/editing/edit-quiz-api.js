import { requestQuizJson, toPositiveId } from '../taking/take-quiz-api';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const invalid = () => new Error('The quiz service returned an invalid quiz.');

// Normalizes get_quiz_edit.php output, which includes each answer's is_correct (0 or 1).
export function parseEditableQuiz(data) {
  if (!isObject(data) || !Array.isArray(data.questions)) throw invalid();
  const id = toPositiveId(data.quiz_id);
  if (id === null || typeof data.title !== 'string') throw invalid();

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
        return { id: answerId, body: answer.body, isCorrect: answer.is_correct === 1 || answer.is_correct === true };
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

export async function loadQuizForEdit(quizId, { baseUrl, signal } = {}) {
  const data = await requestQuizJson('get_quiz_edit.php', {
    baseUrl,
    params: { quiz_id: quizId },
    signal,
    fallback: 'Unable to load the quiz',
  });
  return parseEditableQuiz(data);
}

// Sends PATCH api/update_quiz.php?quiz_id=...; only the quiz author may update (HTTP 403 otherwise).
export async function updateQuiz(quizId, payload, { baseUrl, signal } = {}) {
  const data = await requestQuizJson('update_quiz.php', {
    baseUrl,
    method: 'PATCH',
    params: { quiz_id: quizId },
    body: payload,
    signal,
    fallback: 'Unable to save the quiz',
  });
  if (!isObject(data) || !hasText(data.message)) throw new Error('The quiz service returned an invalid update response.');
  return { message: data.message };
}
