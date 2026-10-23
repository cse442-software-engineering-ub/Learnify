import { requestQuizJson, toPositiveId } from '../taking/take-quiz-api';

const toCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

export const QUIZ_FILTERS = [
  { id: 'all', label: 'All', matches: () => true },
  { id: 'active', label: 'Active', matches: (quiz) => !quiz.isDraft },
  { id: 'drafts', label: 'Drafts', matches: (quiz) => quiz.isDraft },
];

// Normalizes get_quizzes.php output. Invalid entries are skipped and counted.
export function parseQuizList(data) {
  if (data === null || typeof data !== 'object' || !Array.isArray(data.quizzes)) {
    throw new Error('The quiz service returned an invalid quiz list.');
  }
  const quizzes = [];
  let rejected = 0;
  for (const entry of data.quizzes) {
    const id = toPositiveId(entry?.quiz_id);
    const questionCount = toCount(entry?.no_questions);
    if (id === null || typeof entry.title !== 'string' || questionCount === null) {
      rejected += 1;
      continue;
    }
    const score = entry.attempt_score;
    quizzes.push({
      id,
      title: entry.title,
      course: typeof entry.course === 'string' ? entry.course : '',
      description: typeof entry.description === 'string' ? entry.description : '',
      questionCount,
      isDraft: entry.is_draft === true,
      lastScore: typeof score === 'number' && Number.isFinite(score) && score >= 0 ? score : null,
      createdAt: typeof entry.created_at === 'string' ? entry.created_at : '',
    });
  }
  return { quizzes, rejected };
}

export async function loadQuizList({ baseUrl, signal } = {}) {
  const data = await requestQuizJson('get_quizzes.php', { baseUrl, signal, fallback: 'Unable to load your quizzes' });
  return parseQuizList(data);
}

export async function deleteQuiz(quizId, { baseUrl, signal } = {}) {
  await requestQuizJson('delete_quiz.php', {
    baseUrl,
    method: 'DELETE',
    params: { quiz_id: quizId },
    signal,
    fallback: 'Unable to delete the quiz',
  });
}

// Percentage of the quiz answered correctly on the last attempt, or null when it has none.
export function lastScorePercent(quiz) {
  if (quiz.lastScore === null || quiz.questionCount === 0) return null;
  return Math.min(100, Math.round((quiz.lastScore / quiz.questionCount) * 100));
}

export function getQuizShareUrl(quizId, pageUrl = window.location.href) {
  const url = new URL(pageUrl);
  url.search = '';
  url.hash = `/take-quiz/${encodeURIComponent(quizId)}`;
  return url.href;
}
