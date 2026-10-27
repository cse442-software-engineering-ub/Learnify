import { MIN_OPTIONS, hasErrors, validateQuestions } from '../creation/create-quiz';

// Saved questions and answers keep their database IDs so update_quiz.php can update them in place.
// The endpoint cannot delete questions or answers, or add answers to a saved question,
// so only questions added in this session can be deleted or change their number of options.
export function toEditableQuiz(quiz) {
  return {
    details: { title: quiz.title, description: quiz.description, course: quiz.course },
    questions: quiz.questions.map((question) => ({
      id: `saved-question-${question.id}`,
      questionId: question.id,
      text: question.body,
      options: question.answers.map((answer) => ({ id: `saved-answer-${answer.id}`, answerId: answer.id, text: answer.body })),
      correctOptionIds: question.answers.filter((answer) => answer.isCorrect).map((answer) => `saved-answer-${answer.id}`),
    })),
  };
}

export const isSavedQuestion = (question) => typeof question.questionId === 'number';

// Same rules as quiz creation; saved questions can't drop blank answers, so their message only asks to fill them in.
export function validateEditQuestions(questions) {
  return validateQuestions(questions).map((errors, index) => {
    const result = { ...errors };
    if (errors.options && isSavedQuestion(questions[index]) && questions[index].options.length >= MIN_OPTIONS) result.options = 'Fill in every answer.';
    if (errors.correct) result.correct = 'Select the correct answer.';
    return result;
  });
}

export const hasQuestionErrors = (questions) => validateEditQuestions(questions).some(hasErrors);

const trimmed = (value) => typeof value === 'string' ? value.trim() : '';

// Matches update_quiz.php: `body` (not `question_body`), IDs for saved rows and `question_id: null` for new questions.
export function buildUpdatePayload(details, questions) {
  return {
    title: trimmed(details.title),
    description: trimmed(details.description),
    course: trimmed(details.course),
    questions: questions.map((question) => ({
      question_id: isSavedQuestion(question) ? question.questionId : null,
      body: trimmed(question.text),
      answers: question.options.map((option) => ({
        ...(isSavedQuestion(question) ? { answer_id: option.answerId } : {}),
        body: trimmed(option.text),
        is_correct: question.correctOptionIds.includes(option.id),
      })),
    })),
  };
}
