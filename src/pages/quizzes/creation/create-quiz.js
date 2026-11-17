// Limits from the documented quiz-creation request contract.
export const QUIZ_LIMITS = Object.freeze({ title: 100, description: 150, course: 45, question: 150, answer: 50 });
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
// Frontend cap on questions per quiz; the Add Question button is disabled once it is reached.
export const MAX_QUESTIONS = 20;

let nextId = 0;
const createId = (prefix) => `${prefix}-${++nextId}`;

export const optionLetter = (index) => String.fromCharCode(65 + index);

export function createOption() {
  return { id: createId('option'), text: '' };
}

export function createQuestion() {
  return {
    id: createId('question'),
    text: '',
    options: Array.from({ length: 4 }, createOption),
    correctOptionIds: [],
  };
}

const trimmed = (value) => typeof value === 'string' ? value.trim() : '';
const isBlank = (value) => !trimmed(value);

export function validateQuizDetails(quiz) {
  const errors = {};
  if (isBlank(quiz.title)) errors.title = 'Title is required.';
  else if (trimmed(quiz.title).length > QUIZ_LIMITS.title) errors.title = `Title must not exceed ${QUIZ_LIMITS.title} characters.`;
  if (trimmed(quiz.description).length > QUIZ_LIMITS.description) errors.description = `Description must not exceed ${QUIZ_LIMITS.description} characters.`;
  if (isBlank(quiz.course)) errors.course = 'Course is required.';
  else if (trimmed(quiz.course).length > QUIZ_LIMITS.course) errors.course = `Course must not exceed ${QUIZ_LIMITS.course} characters.`;
  return errors;
}

// Returns one error object per question, keyed by field (option errors keyed by option id).
export function validateQuestions(questions) {
  return questions.map((question) => {
    const errors = {};
    if (isBlank(question.text)) errors.text = 'Enter a question.';
    else if (trimmed(question.text).length > QUIZ_LIMITS.question) errors.text = `Question must not exceed ${QUIZ_LIMITS.question} characters.`;

    const optionTexts = {};
    for (const option of question.options) {
      if (isBlank(option.text)) optionTexts[option.id] = 'Enter an answer choice.';
      else if (trimmed(option.text).length > QUIZ_LIMITS.answer) optionTexts[option.id] = `Answer must not exceed ${QUIZ_LIMITS.answer} characters.`;
    }
    if (hasErrors(optionTexts)) errors.optionTexts = optionTexts;
    if (question.options.length < MIN_OPTIONS) errors.options = `Add at least ${MIN_OPTIONS} answer choices.`;
    else if (question.options.some((option) => isBlank(option.text))) errors.options = 'Fill in or delete answers.';
    if (!question.options.some((option) => question.correctOptionIds.includes(option.id))) errors.correct = 'Select at least one correct answer.';
    return errors;
  });
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;

// UI-only IDs and array positions stay local; this matches the documented JSON body.
export function buildQuizPayload(quiz, questions) {
  return {
    title: trimmed(quiz.title),
    description: trimmed(quiz.description),
    course: trimmed(quiz.course),
    questions: questions.map((question) => ({
      question_body: trimmed(question.text),
      answers: question.options.map((option) => ({
        body: trimmed(option.text),
        is_correct: question.correctOptionIds.includes(option.id),
      })),
    })),
  };
}
