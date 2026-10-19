import { useEffect, useRef, useState } from 'react'
import PageLayout from '../../../components/layout/PageLayout'
import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  QUIZ_LIMITS,
  buildQuizPayload,
  createOption,
  createQuestion,
  hasErrors,
  optionLetter,
  validateQuestions,
  validateQuizDetails,
} from './create-quiz'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6948c9]'
const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-3 shadow-[0_3px_6px_rgba(0,0,0,0.22)] min-[701px]:p-4'
const bareInputClass = 'block w-full min-w-0 border-0 bg-transparent px-0 text-[#111] placeholder:text-[#595959] outline-none'
const underlineClass = 'border-b border-[#333] focus-within:border-[#6948c9] focus-within:shadow-[0_1px_0_#6948c9] has-[[aria-invalid=true]]:border-red-600'
const fieldLabelClass = 'block text-[12px] leading-snug font-semibold text-[#111]'
const visibilityOptions = [{ value: 'public', label: 'Public' }, { value: 'private', label: 'Private' }]
const questionTypeOptions = [{ value: 'multiple', label: 'Multiple Choice' }, { value: 'short', label: 'Short Answer' }]

function FieldError({ id, children }) {
  return children ? <p id={id} className="mt-1 text-[11px] leading-relaxed wrap-anywhere text-red-700">{children}</p> : null
}

function TrashIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function SegmentedToggle({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-[6px] border border-[#8b74d9] bg-white p-[2px]">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-[24px] cursor-pointer rounded-[4px] border-0 px-2.5 text-[10px] leading-none font-semibold whitespace-nowrap ${selected ? 'bg-black text-white' : 'bg-transparent text-[#6948c9] hover:bg-[#ede9fe]'} ${focusClass}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function QuestionCard({ question, number, errors, canDelete, onUpdate, onDelete }) {
  const baseId = question.id
  const groupErrorId = `${baseId}-choices-error`
  const groupError = errors.options || errors.correct

  function updateOption(optionId, text) {
    onUpdate((current) => ({ ...current, options: current.options.map((option) => option.id === optionId ? { ...option, text } : option) }))
  }

  function addOption() {
    const option = createOption()
    onUpdate((current) => current.options.length >= MAX_OPTIONS ? current : { ...current, options: [...current.options, option] })
    window.requestAnimationFrame(() => document.getElementById(`${option.id}-text`)?.focus())
  }

  function removeOption(optionId) {
    onUpdate((current) => current.options.length <= MIN_OPTIONS ? current : {
      ...current,
      options: current.options.filter((option) => option.id !== optionId),
      correctOptionId: current.correctOptionId === optionId ? null : current.correctOptionId,
    })
  }

  return (
    <section aria-labelledby={`${baseId}-heading`} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#333] pb-2">
        <h2 id={`${baseId}-heading`} className="m-0 text-[14px] leading-snug font-semibold tracking-normal text-[#111]">Question {number}</h2>
        <div className="flex items-center gap-1.5">
          <SegmentedToggle label={`Question ${number} type`} options={questionTypeOptions} value={question.type} onChange={(type) => onUpdate((current) => ({ ...current, type }))} />
          <button type="button" onClick={onDelete} disabled={!canDelete} aria-label={`Delete question ${number}`} title={canDelete ? undefined : 'A quiz needs at least one question'} className={`flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[#111] hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#111] ${focusClass}`}><TrashIcon size={18} /></button>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor={`${baseId}-text`} className={fieldLabelClass}>Question</label>
        <div className={underlineClass}>
          <input id={`${baseId}-text`} value={question.text} maxLength={QUIZ_LIMITS.question} placeholder="Enter Question" autoComplete="off" className={`${bareInputClass} py-1.5 text-[12px]`} onChange={(event) => onUpdate((current) => ({ ...current, text: event.target.value }))} aria-invalid={errors.text ? true : undefined} aria-describedby={errors.text ? `${baseId}-text-error` : undefined} />
        </div>
        <FieldError id={`${baseId}-text-error`}>{errors.text}</FieldError>
      </div>

      {question.type === 'multiple' ? (
        <div role="group" aria-labelledby={`${baseId}-choices-label`} aria-describedby={`${baseId}-choices-hint${groupError ? ` ${groupErrorId}` : ''}`} className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <span id={`${baseId}-choices-label`} className="text-[11px] leading-snug font-semibold text-[#111]">Answer Choices</span>
            <span id={`${baseId}-choices-hint`} className="text-[9px] leading-snug text-[#333]"><span aria-hidden="true">• </span>Check Correct</span>
          </div>
          <ul
            className="m-0 mt-1.5 grid list-none grid-cols-1 gap-x-4 gap-y-0.5 p-0 min-[360px]:grid-flow-col min-[360px]:grid-cols-2 min-[360px]:[grid-template-rows:var(--option-rows)]"
            style={{ '--option-rows': `repeat(${Math.ceil(question.options.length / 2)}, auto)` }}
          >
            {question.options.map((option, optionIndex) => {
              const letter = optionLetter(optionIndex)
              const isEmptyInvalid = Boolean(errors.options) && !option.text.trim()
              return (
                <li key={option.id} className="flex min-w-0 items-center gap-1">
                  <label className="flex size-[24px] shrink-0 cursor-pointer items-center justify-center">
                    <input
                      type="radio"
                      name={`${baseId}-correct`}
                      checked={option.id === question.correctOptionId}
                      onChange={() => onUpdate((current) => ({ ...current, correctOptionId: option.id }))}
                      aria-invalid={errors.correct ? true : undefined}
                      className="m-0 size-[12px] cursor-pointer appearance-none rounded-full border border-[#333] bg-white checked:border-[#2e7d32] checked:bg-[#4caf50] aria-invalid:border-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6948c9]"
                    />
                    <span className="sr-only">Mark option {letter} as correct</span>
                  </label>
                  <input
                    id={`${option.id}-text`}
                    aria-label={`Option ${letter}`}
                    value={option.text}
                    maxLength={QUIZ_LIMITS.answer}
                    placeholder={`Option ${letter}`}
                    autoComplete="off"
                    onChange={(event) => updateOption(option.id, event.target.value)}
                    aria-invalid={isEmptyInvalid ? true : undefined}
                    className="block min-w-0 flex-1 border-0 border-b border-transparent bg-transparent px-0 py-1 text-[11px] text-[#111] placeholder:text-[#333] outline-none hover:border-[#bbb] focus-visible:border-[#6948c9] aria-invalid:border-red-600"
                  />
                  <button type="button" onClick={() => removeOption(option.id)} disabled={question.options.length <= MIN_OPTIONS} aria-label={`Remove option ${letter}`} className={`flex size-[24px] shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-[#111] hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#111] ${focusClass}`}><TrashIcon size={12} /></button>
                </li>
              )
            })}
          </ul>
          <button type="button" onClick={addOption} disabled={question.options.length >= MAX_OPTIONS} className={`mt-1.5 inline-flex min-h-[24px] cursor-pointer items-center rounded-full border border-[#333] bg-[#d9d9d9] px-2.5 text-[9px] leading-none text-[#111] hover:bg-[#ede9fe] disabled:cursor-not-allowed disabled:opacity-50 ${focusClass}`}>+Add Option</button>
          <FieldError id={groupErrorId}>{groupError}</FieldError>
        </div>
      ) : (
        <div className="mt-3">
          <label htmlFor={`${baseId}-answer`} className="block text-[11px] leading-snug font-semibold text-[#111]">Answer Choices</label>
          <div className={underlineClass}>
            <input id={`${baseId}-answer`} value={question.answer} maxLength={QUIZ_LIMITS.answer} placeholder="Enter Answer" autoComplete="off" className={`${bareInputClass} py-1.5 text-[11px]`} onChange={(event) => onUpdate((current) => ({ ...current, answer: event.target.value }))} aria-invalid={errors.answer ? true : undefined} aria-describedby={errors.answer ? `${baseId}-answer-error` : undefined} />
          </div>
          <FieldError id={`${baseId}-answer-error`}>{errors.answer}</FieldError>
        </div>
      )}
    </section>
  )
}

export default function CreateQuiz({ onCreate }) {
  const formRef = useRef(null)
  const addQuestionRef = useRef(null)
  const [quiz, setQuiz] = useState({ title: '', description: '', course: '', visibility: 'public' })
  const [questions, setQuestions] = useState(() => [createQuestion()])
  const [attempts, setAttempts] = useState(0)
  const [submittedQuiz, setSubmittedQuiz] = useState(null)
  // Errors appear after the first Create attempt, then update live as fields change.
  const detailErrors = attempts ? validateQuizDetails(quiz) : {}
  const questionErrors = attempts ? validateQuestions(questions) : questions.map(() => ({}))
  const showSummary = hasErrors(detailErrors) || questionErrors.some(hasErrors)

  useEffect(() => {
    if (attempts) formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [attempts])

  function updateQuiz(field, value) {
    setQuiz((current) => ({ ...current, [field]: value }))
    setSubmittedQuiz(null)
  }

  function updateQuestion(id, updater) {
    setQuestions((current) => current.map((question) => question.id === id ? updater(question) : question))
    setSubmittedQuiz(null)
  }

  function addQuestion() {
    const question = createQuestion()
    setQuestions((current) => [...current, question])
    setSubmittedQuiz(null)
    window.requestAnimationFrame(() => document.getElementById(`${question.id}-text`)?.focus())
  }

  function deleteQuestion(id) {
    setQuestions((current) => current.length <= 1 ? current : current.filter((question) => question.id !== id))
    setSubmittedQuiz(null)
    addQuestionRef.current?.focus()
  }

  function handleSubmit(event) {
    event.preventDefault()
    setAttempts((current) => current + 1)
    const isValid = !hasErrors(validateQuizDetails(quiz)) && !validateQuestions(questions).some(hasErrors)
    if (!isValid) {
      setSubmittedQuiz(null)
      return
    }
    // Frontend only: the payload is shaped for the quiz tables but not sent anywhere yet.
    const payload = buildQuizPayload(quiz, questions)
    setSubmittedQuiz(payload)
    onCreate?.(payload)
  }

  return (
    <PageLayout>
      <h1 className="m-0 mb-4 text-[28px] leading-tight font-bold tracking-normal text-[#111] min-[701px]:text-[34px]">Quizzes</h1>

      <form ref={formRef} noValidate onSubmit={handleSubmit}>
        <section aria-label="Quiz details" className={cardClass}>
          <div className={`flex items-center gap-3 pb-1.5 ${underlineClass}`}>
            <div className="min-w-0 flex-1">
              <label htmlFor="quiz-title" className="block text-[11px] leading-snug font-semibold text-[#111]">TITLE <span aria-hidden="true" className="text-red-600">*</span></label>
              <input id="quiz-title" required value={quiz.title} maxLength={QUIZ_LIMITS.title} placeholder="Quiz title" autoComplete="off" className={`${bareInputClass} py-1 text-[16px] min-[701px]:text-[18px]`} onChange={(event) => updateQuiz('title', event.target.value)} aria-invalid={detailErrors.title ? true : undefined} aria-describedby={detailErrors.title ? 'quiz-title-error' : undefined} />
            </div>
            <SegmentedToggle label="Quiz visibility" options={visibilityOptions} value={quiz.visibility} onChange={(visibility) => updateQuiz('visibility', visibility)} />
          </div>
          <FieldError id="quiz-title-error">{detailErrors.title}</FieldError>

          <div className="mt-4">
            <label htmlFor="quiz-course" className="block text-[13px] leading-snug text-[#333] uppercase">Course <span aria-hidden="true" className="text-red-600">*</span></label>
            <div className={underlineClass}>
              <input id="quiz-course" required value={quiz.course} maxLength={QUIZ_LIMITS.course} placeholder="Enter course" autoComplete="off" className={`${bareInputClass} py-1.5 text-[11px]`} onChange={(event) => updateQuiz('course', event.target.value)} aria-invalid={detailErrors.course ? true : undefined} aria-describedby={detailErrors.course ? 'quiz-course-error' : undefined} />
            </div>
            <FieldError id="quiz-course-error">{detailErrors.course}</FieldError>
          </div>

          <div className="mt-4">
            <label htmlFor="quiz-description" className="block text-[13px] leading-snug text-[#333] uppercase">Description</label>
            <div className={underlineClass}>
              <input id="quiz-description" value={quiz.description} maxLength={QUIZ_LIMITS.description} placeholder="DESCRIPTION (Optional)" autoComplete="off" className={`${bareInputClass} py-1.5 text-[11px]`} onChange={(event) => updateQuiz('description', event.target.value)} />
            </div>
          </div>

          <div className="mt-3 flex flex-col items-end gap-2">
            <button type="submit" className={`min-h-[32px] cursor-pointer rounded-[7px] border border-[#6948c9] bg-[#d9d9d9] px-4 text-[11px] leading-none font-semibold text-[#6948c9] hover:bg-[#ede9fe] ${focusClass}`}>Create Quiz</button>
            {showSummary && <p role="alert" className="text-right text-[11px] leading-relaxed text-red-700">Fix the highlighted fields before creating the quiz.</p>}
            {submittedQuiz && <p role="status" className="text-right text-[11px] leading-relaxed text-[#2e7d32]">"{submittedQuiz.title}" is ready with {submittedQuiz.no_questions} question{submittedQuiz.no_questions === 1 ? '' : 's'}. Saving will be available once the quiz backend is connected.</p>}
          </div>
        </section>

        <hr className="my-4 border-0 border-t border-[#333]" />

        <div className="grid gap-3 min-[1000px]:grid-cols-2">
          {questions.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              number={index + 1}
              errors={questionErrors[index]}
              canDelete={questions.length > 1}
              onUpdate={(updater) => updateQuestion(question.id, updater)}
              onDelete={() => deleteQuestion(question.id)}
            />
          ))}
        </div>

        <button ref={addQuestionRef} type="button" onClick={addQuestion} className={`mt-3 flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[7px] border border-[#333] bg-[#d9d9d9] px-4 text-left text-[13px] leading-snug font-semibold text-[#111] hover:bg-[#ede9fe] ${focusClass}`}>
          <span aria-hidden="true" className="text-[20px] leading-none font-normal">+</span>
          Add Question
        </button>
      </form>
    </PageLayout>
  )
}
