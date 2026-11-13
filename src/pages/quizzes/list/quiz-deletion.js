import { clearQuizResults } from '../history/quiz-results';
import { clearProgress } from '../taking/take-quiz';
import { toPositiveId } from '../taking/take-quiz-api';
import { deleteQuiz } from './quiz-list-api';

// Other open tabs are told about deletions so they can leave pages for the deleted quiz.
const CHANNEL_NAME = 'learnify-quiz-deletions';
const tabId = `${Date.now()}-${Math.random()}`;

function openChannel() {
  try {
    return new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

// HTTP 404 means the quiz is already gone (for example, deleted in another tab), so it counts as deleted.
export async function deleteQuizEverywhere(quizId) {
  let alreadyDeleted = false;
  try {
    await deleteQuiz(quizId);
  } catch (error) {
    if (error?.status !== 404) throw error;
    alreadyDeleted = true;
  }
  clearProgress(quizId);
  clearQuizResults(quizId);
  const channel = openChannel();
  channel?.postMessage({ quizId, from: tabId });
  channel?.close();
  return { alreadyDeleted };
}

// Calls handler(quizId) when another tab deletes a quiz. Returns an unsubscribe function.
export function subscribeToQuizDeletions(handler) {
  const channel = openChannel();
  if (!channel) return () => {};
  channel.onmessage = (event) => {
    const quizId = toPositiveId(event.data?.quizId);
    if (quizId !== null && event.data.from !== tabId) handler(quizId);
  };
  return () => channel.close();
}

export function deletedNotice(title, { alreadyDeleted = false, elsewhere = false } = {}) {
  if (elsewhere) return `"${title}" was deleted in another tab or window.`;
  return alreadyDeleted ? `"${title}" had already been deleted.` : `"${title}" was deleted.`;
}
