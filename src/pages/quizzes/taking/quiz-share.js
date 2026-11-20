export function getTakeQuizPath(quizId) {
  return `/take-quiz/${encodeURIComponent(quizId)}`;
}

// The link is built only from the quiz ID, so sharing the same quiz always gives the same URL.
export function getQuizShareUrl(quizId, pageUrl = window.location.href) {
  const url = new URL(pageUrl);
  url.search = '';
  url.hash = getTakeQuizPath(quizId);
  return url.href;
}
