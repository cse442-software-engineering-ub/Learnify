import { requestQuizJson, toPositiveId } from '../taking/take-quiz-api';

const toCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;

// Normalizes quiz_history.php output. Invalid entries are skipped and counted.
export function parseQuizHistory(data) {
  if (data === null || typeof data !== 'object' || !Array.isArray(data.attempts)) {
    throw new Error('The quiz service returned an invalid history response.');
  }
  const attempts = [];
  let rejected = 0;
  for (const entry of data.attempts) {
    const attemptId = toPositiveId(entry?.attempt_id);
    const quizId = toPositiveId(entry?.quiz_id);
    const score = toCount(entry?.score);
    const total = toCount(entry?.total);
    if (attemptId === null || quizId === null || typeof entry.title !== 'string' || score === null || total === null || score > total) {
      rejected += 1;
      continue;
    }
    attempts.push({
      id: attemptId,
      quizId,
      title: entry.title,
      score,
      total,
      submittedAt: typeof entry.submitted_at === 'string' ? entry.submitted_at : '',
    });
  }
  return { attempts, rejected };
}

export async function loadQuizHistory({ baseUrl, signal } = {}) {
  const data = await requestQuizJson('quiz_history.php', { baseUrl, signal, fallback: 'Unable to load your quiz history' });
  return parseQuizHistory(data);
}

// MySQL DATETIME values ("2026-10-22 14:05:00") are shown as a local calendar date.
export function formatHistoryDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return '';
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
