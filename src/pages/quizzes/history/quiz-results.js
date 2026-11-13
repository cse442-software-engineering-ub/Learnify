import { parseEditableQuiz } from '../editing/edit-quiz-api';
import { requestQuizJson, toPositiveId } from '../taking/take-quiz-api';

// get_quiz.php leaves out is_correct, so the answer key is read from get_quiz_edit.php after submitting.
export async function loadAnswerKey(quizId, { baseUrl, signal } = {}) {
  const data = await requestQuizJson('get_quiz_edit.php', {
    baseUrl,
    params: { quiz_id: quizId },
    signal,
    fallback: 'Unable to load the correct answers',
  });
  return parseEditableQuiz(data);
}

// Local "YYYY-MM-DD HH:MM:SS", the same shape as the MySQL dates formatHistoryDate reads.
export function localTimestamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// Snapshot of one attempt: the questions as shown, the student's choices, and which choices were correct.
export function buildQuizResult({ quiz, answers, answerKey, result, submittedAt = localTimestamp() }) {
  const keyByQuestion = new Map(answerKey.questions.map((question) => [
    question.id,
    new Map(question.answers.map((answer) => [answer.id, answer.isCorrect])),
  ]));
  return {
    quizId: quiz.id,
    title: quiz.title,
    score: result.score,
    total: result.total,
    submittedAt,
    questions: quiz.questions.map((question) => {
      const key = keyByQuestion.get(question.id) ?? new Map();
      return {
        id: question.id,
        body: question.body,
        selectedAnswerId: answers[question.id] ?? null,
        choices: question.answers.map((answer) => ({ id: answer.id, body: answer.body, isCorrect: key.get(answer.id) === true })),
      };
    }),
  };
}

// Matches submit_quiz.php: a question counts as correct when the chosen answer is marked correct.
export const isQuestionCorrect = (question) => question.choices.some((choice) => choice.id === question.selectedAnswerId && choice.isCorrect);

export const scorePercent = (score, total) => (total > 0 ? Math.round((score / total) * 100) : 0);

const RESULT_PREFIX = 'learnify.quiz-result.';
const resultKey = (userId, quizId) => `${RESULT_PREFIX}${userId}.${quizId}`;
const toCount = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);

// Rejects anything that isn't a complete snapshot, for example data written by an older version.
export function parseSavedResult(value, quizId) {
  if (value === null || typeof value !== 'object') return null;
  const score = toCount(value.score);
  const total = toCount(value.total);
  if (toPositiveId(value.quizId) !== quizId || typeof value.title !== 'string' || score === null || total === null || score > total) return null;
  if (typeof value.submittedAt !== 'string' || !Array.isArray(value.questions)) return null;
  const questions = [];
  for (const question of value.questions) {
    if (toPositiveId(question?.id) === null || typeof question.body !== 'string' || !Array.isArray(question.choices)) return null;
    const selectedAnswerId = question.selectedAnswerId === null ? null : toPositiveId(question.selectedAnswerId);
    if (question.selectedAnswerId !== null && selectedAnswerId === null) return null;
    const choices = [];
    for (const choice of question.choices) {
      if (toPositiveId(choice?.id) === null || typeof choice.body !== 'string' || typeof choice.isCorrect !== 'boolean') return null;
      choices.push({ id: choice.id, body: choice.body, isCorrect: choice.isCorrect });
    }
    questions.push({ id: question.id, body: question.body, selectedAnswerId, choices });
  }
  return { quizId, title: value.title, score, total, submittedAt: value.submittedAt, questions };
}

// Only the latest attempt per quiz is kept, matching quiz_history.php's one entry per quiz.
// Storage failures are ignored; the score is still saved by the server.
export function saveQuizResult(userId, result) {
  if (toPositiveId(userId) === null) return;
  try {
    window.localStorage.setItem(resultKey(userId, result.quizId), JSON.stringify(result));
  } catch {
    // The breakdown just won't be available later.
  }
}

export function loadQuizResult(userId, quizId) {
  if (toPositiveId(userId) === null || toPositiveId(quizId) === null) return null;
  try {
    return parseSavedResult(JSON.parse(window.localStorage.getItem(resultKey(userId, quizId)) ?? 'null'), quizId);
  } catch {
    return null;
  }
}

// A deleted quiz's saved results are removed for every account on this browser.
export function clearQuizResults(quizId) {
  try {
    const suffix = `.${quizId}`;
    const keys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(RESULT_PREFIX) && key.endsWith(suffix)) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
