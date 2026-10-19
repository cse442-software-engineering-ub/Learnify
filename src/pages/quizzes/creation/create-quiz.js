// Limits mirror the quiz, quiz_question and quiz_answer columns in research/Create_DB.sql.
export const QUIZ_LIMITS = Object.freeze({ title: 100, description: 150, course: 100, question: 150, answer: 50 });
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;

let nextId = 0;
const createId = (prefix) => `${prefix}-${++nextId}`;

export const optionLetter = (index) => String.fromCharCode(65 + index);

export function createOption() {
  return { id: createId('option'), text: '' };
}

export function createQuestion(type = 'multiple') {
  return {
    id: createId('question'),
    type,
    text: '',
    options: Array.from({ length: 4 }, createOption),
    correctOptionId: null,
    answer: '',
  };
}

const isBlank = (value) => typeof value !== 'string' || !value.trim();

export function validateQuizDetails(quiz) {
  const errors = {};
  if (isBlank(quiz.title)) errors.title = 'Title is required.';
  if (isBlank(quiz.course)) errors.course = 'Course is required.';
  return errors;
}

// Returns one error object per question, keyed by field (option errors keyed by option id).
export function validateQuestions(questions) {
  return questions.map((question) => {
    const errors = {};
    if (isBlank(question.text)) errors.text = 'Enter a question.';

    if (question.type === 'multiple') {
      const filled = question.options.filter((option) => !isBlank(option.text));
      const correct = question.options.find((option) => option.id === question.correctOptionId);
      if (filled.length < MIN_OPTIONS) errors.options = `Add at least ${MIN_OPTIONS} answer choices.`;
      else if (question.options.some((option) => isBlank(option.text))) errors.options = 'Fill in or remove empty answer choices.';
      else if (!correct) errors.correct = 'Select the correct answer.';
    } else if (isBlank(question.answer)) {
      errors.answer = 'Enter the answer.';
    }
    return errors;
  });
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;

// Collects frontend form state; course and visibility need a future API contract.
export function buildQuizPayload(quiz, questions) {
  return {
    title: quiz.title.trim(),
    description: quiz.description.trim() || null,
    course: quiz.course.trim(),
    visibility: quiz.visibility,
    no_questions: questions.length,
    questions: questions.map((question, questionIndex) => ({
      question_order: questionIndex + 1,
      body: question.text.trim(),
      type: question.type,
      answers: question.type === 'multiple'
        ? question.options.map((option, optionIndex) => ({
          answer_order: optionIndex + 1,
          body: option.text.trim(),
          is_correct: option.id === question.correctOptionId,
        }))
        : [{ answer_order: 1, body: question.answer.trim(), is_correct: true }],
    })),
  };
}
