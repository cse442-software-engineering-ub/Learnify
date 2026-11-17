// Selected answers are stored as { [question_id]: answer_id }, so each question
// holds exactly one choice and changing it replaces the previous selection.
export function selectAnswer(answers, questionId, answerId) {
  return { ...answers, [questionId]: answerId };
}

export const isAnswered = (answers, question) => question.answers.some((answer) => answer.id === answers[question.id]);

export const countAnswered = (questions, answers) => questions.filter((question) => isAnswered(answers, question)).length;

// One-based question numbers, matching the labels shown to the student.
export function unansweredNumbers(questions, answers) {
  return questions.flatMap((question, index) => isAnswered(answers, question) ? [] : [index + 1]);
}

// Matches the submit_quiz.php request body, in question order.
export function buildSubmission(questions, answers) {
  return questions
    .filter((question) => isAnswered(answers, question))
    .map((question) => ({ question_id: question.id, answer_id: answers[question.id] }));
}

// Progress survives a page refresh within the same tab. Storage failures are ignored.
const progressKey = (quizId) => `learnify.quiz-progress.${quizId}`;

export function loadProgress(quiz) {
  const empty = { answers: {}, current: 0 };
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(progressKey(quiz.id)) ?? 'null');
    if (saved === null || typeof saved !== 'object') return empty;
    // Drop anything that no longer matches the quiz, e.g. after it was edited.
    const answers = {};
    for (const question of quiz.questions) {
      const answerId = saved.answers?.[question.id];
      if (question.answers.some((answer) => answer.id === answerId)) answers[question.id] = answerId;
    }
    const current = Number.isSafeInteger(saved.current) && saved.current >= 0 && saved.current < quiz.questions.length ? saved.current : 0;
    return { answers, current };
  } catch {
    return empty;
  }
}

export function saveProgress(quizId, progress) {
  try {
    window.sessionStorage.setItem(progressKey(quizId), JSON.stringify(progress));
  } catch {
    // The quiz still works without saved progress.
  }
}

export function clearProgress(quizId) {
  try {
    window.sessionStorage.removeItem(progressKey(quizId));
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
