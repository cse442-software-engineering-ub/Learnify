import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import BackToQuizzes from '../BackToQuizzes'
import CharacterCount, { describedBy } from '../CharacterCount'
import { createQuiz, parseQuizCreationResponse } from './quiz-creation-api'
import {
  MAX_OPTIONS,
  MAX_QUESTIONS,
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

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const primaryButtonClass = `border border-transparent bg-[#6246c5] text-white transition-colors hover:bg-[#5037ad] disabled:hover:bg-[#6246c5] ${focusClass}`
const secondaryButtonClass = `border border-[#d3cbea] bg-white text-[#6246c5] transition-colors hover:bg-[#eeeaff] disabled:hover:bg-white ${focusClass}`
const deleteButtonClass = `border-0 bg-transparent text-red-700 transition-colors hover:bg-red-50 disabled:text-[#999] disabled:hover:bg-transparent ${focusClass}`
const cardClass = '@container/quiz-card min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const bareInputClass = 'block min-h-[40px] w-full min-w-0 border-0 bg-transparent px-0 text-[#111] placeholder:text-[#595959] outline-none'
const underlineClass = 'border-b border-[#333] focus-within:border-[#6948c9] focus-within:shadow-[0_1px_0_#6948c9] has-[[aria-invalid=true]]:border-red-600'
const fieldLabelClass = 'mb-2 block text-label leading-snug font-semibold text-[#111]'

function FieldError({ id, children }) {
  return children ? <p id={id} className="mt-2 text-secondary leading-relaxed wrap-anywhere text-red-700">{children}</p> : null
}

function TrashIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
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
      correctOptionIds: current.correctOptionIds.filter((id) => id !== optionId),
    })
  }

  function toggleCorrect(optionId, checked) {
    onUpdate((current) => ({
      ...current,
      correctOptionIds: checked
        ? [...current.correctOptionIds.filter((id) => id !== optionId), optionId]
        : current.correctOptionIds.filter((id) => id !== optionId),
    }))
  }

  return (
    <section aria-labelledby={`${baseId}-heading`} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#333] pb-content">
        <h2 id={`${baseId}-heading`} className="m-0 text-section leading-snug font-semibold tracking-normal text-[#111]">Question {number}</h2>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onDelete} disabled={!canDelete} aria-label={`Delete question ${number}`} title={canDelete ? undefined : 'A quiz needs at least one question'} className={`flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35 ${deleteButtonClass}`}><TrashIcon size={18} /></button>
        </div>
      </div>

      <div className="mt-field">
        <label htmlFor={`${baseId}-text`} className={fieldLabelClass}>Question</label>
        <div className={underlineClass}>
          <input id={`${baseId}-text`} value={question.text} maxLength={QUIZ_LIMITS.question} placeholder="Enter Question" autoComplete="off" className={`${bareInputClass} py-control-y text-body`} onChange={(event) => onUpdate((current) => ({ ...current, text: event.target.value }))} aria-invalid={errors.text ? true : undefined} aria-describedby={describedBy(`${baseId}-text-count`, errors.text && `${baseId}-text-error`)} />
        </div>
        <CharacterCount id={`${baseId}-text-count`} value={question.text} limit={QUIZ_LIMITS.question} />
        <FieldError id={`${baseId}-text-error`}>{errors.text}</FieldError>
      </div>

      <div role="group" aria-labelledby={`${baseId}-choices-label`} aria-describedby={`${baseId}-choices-hint${groupError ? ` ${groupErrorId}` : ''}`} className="mt-field">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span id={`${baseId}-choices-label`} className="text-label leading-snug font-semibold text-[#111]">Answers</span>
          <span id={`${baseId}-choices-hint`} className="text-secondary leading-snug text-[#333]">Select all correct answers</span>
        </div>
        <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-y-3 p-0">
          {question.options.map((option, optionIndex) => {
            const letter = optionLetter(optionIndex)
            const optionError = errors.optionTexts?.[option.id]
            const isInvalid = Boolean(optionError) || (Boolean(errors.options) && !option.text.trim())
            return (
              <li key={option.id} className="flex min-w-0 items-center gap-2">
                <label className="grid size-[44px] shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    checked={question.correctOptionIds.includes(option.id)}
                    onChange={(event) => toggleCorrect(option.id, event.target.checked)}
                    aria-invalid={errors.correct ? true : undefined}
                    className="peer col-start-1 row-start-1 m-0 size-[14px] cursor-pointer appearance-none rounded-[3px] border border-[#9c84ce] bg-[#f3efff] accent-[#6246c5] transition-colors checked:border-[#6246c5] checked:bg-[#6246c5] hover:border-[#6246c5] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:outline aria-invalid:outline-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] forced-colors:appearance-auto"
                  />
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none col-start-1 row-start-1 hidden size-[12px] text-white peer-checked:block forced-colors:peer-checked:hidden"><path d="m3 8 3 3 7-7" /></svg>
                  <span className="sr-only">Mark option {letter} as correct</span>
                </label>
                <div className="min-w-0 flex-1">
                  <input
                    id={`${option.id}-text`}
                    aria-label={`Option ${letter}`}
                    value={option.text}
                    maxLength={QUIZ_LIMITS.answer}
                    placeholder={`Option ${letter}`}
                    autoComplete="off"
                    onChange={(event) => updateOption(option.id, event.target.value)}
                    aria-invalid={isInvalid ? true : undefined}
                    aria-describedby={describedBy(`${option.id}-count`, optionError && `${option.id}-error`)}
                    className="block min-h-[40px] w-full min-w-0 border-0 border-b border-transparent bg-transparent px-0 py-control-y text-body text-[#111] placeholder:text-[#333] outline-none hover:border-[#bbb] focus-visible:border-[#6948c9] aria-invalid:border-red-600"
                  />
                  <CharacterCount id={`${option.id}-count`} value={option.text} limit={QUIZ_LIMITS.answer} />
                  <FieldError id={`${option.id}-error`}>{optionError}</FieldError>
                </div>
                <button type="button" onClick={() => removeOption(option.id)} disabled={question.options.length <= MIN_OPTIONS} aria-label={`Remove option ${letter}`} className={`flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded disabled:cursor-not-allowed disabled:opacity-35 ${deleteButtonClass}`}><TrashIcon size={12} /></button>
              </li>
            )
          })}
        </ul>
        <button type="button" onClick={addOption} disabled={question.options.length >= MAX_OPTIONS} className={`mt-content inline-flex min-h-[40px] cursor-pointer items-center rounded-full px-control-x py-control-y text-label leading-snug font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${secondaryButtonClass}`}>+Add Option</button>
        <FieldError id={groupErrorId}>{groupError}</FieldError>
      </div>
    </section>
  )
}

export default function CreateQuiz({ onCreate = createQuiz }) {
  const auth = useAuth()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const addQuestionRef = useRef(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const [quiz, setQuiz] = useState({ title: '', description: '', course: '' })
  const [questions, setQuestions] = useState(() => [createQuestion()])
  const [attempts, setAttempts] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [requestStatus, setRequestStatus] = useState(0)
  // Errors appear after the first Create attempt, then update live as fields change.
  const detailErrors = attempts ? validateQuizDetails(quiz) : {}
  const questionErrors = attempts ? validateQuestions(questions) : questions.map(() => ({}))
  const showSummary = hasErrors(detailErrors) || questionErrors.some(hasErrors)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (attempts) formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [attempts])

  function clearSubmission() {
    setRequestError('')
    setRequestStatus(0)
  }

  function updateQuiz(field, value) {
    setQuiz((current) => ({ ...current, [field]: value }))
    clearSubmission()
  }

  function updateQuestion(id, updater) {
    setQuestions((current) => current.map((question) => question.id === id ? updater(question) : question))
    clearSubmission()
  }

  function addQuestion() {
    if (questions.length >= MAX_QUESTIONS) return
    const question = createQuestion()
    setQuestions((current) => current.length >= MAX_QUESTIONS ? current : [...current, question])
    clearSubmission()
    window.requestAnimationFrame(() => document.getElementById(`${question.id}-text`)?.focus())
  }

  function deleteQuestion(id) {
    setQuestions((current) => current.length <= 1 ? current : current.filter((question) => question.id !== id))
    clearSubmission()
    addQuestionRef.current?.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current) return
    setAttempts((current) => current + 1)
    clearSubmission()
    const isValid = questions.length > 0 && !hasErrors(validateQuizDetails(quiz)) && !validateQuestions(questions).some(hasErrors)
    if (!isValid) {
      return
    }
    const payload = buildQuizPayload(quiz, questions)
    pendingRef.current = true
    setSubmitting(true)
    try {
      const result = parseQuizCreationResponse(await onCreate(payload))
      if (mountedRef.current) {
        navigate(`/take-quiz/${result.quiz_id}`, { replace: true })
      }
    } catch (error) {
      if (!mountedRef.current) return
      setRequestError(error?.message || 'Could not create the quiz. Please try again.')
      setRequestStatus(error?.status || 0)
      if (error?.status === 401) auth?.expireSession?.()
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setSubmitting(false)
    }
  }

  return (
    <PageLayout>
      <div className="mb-content"><BackToQuizzes /></div>
      <div className="mb-section flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-page leading-tight font-bold tracking-normal text-[#111]">Create quiz</h1>
      </div>

      <form ref={formRef} noValidate onSubmit={handleSubmit} aria-busy={submitting}>
        <fieldset disabled={submitting} className="m-0 min-w-0 border-0 p-0">
          <section aria-label="Quiz details" className={cardClass}>
            <div className={`flex items-center gap-content ${underlineClass}`}>
              <div className="min-w-0 flex-1">
                <label htmlFor="quiz-title" className="mb-2 block text-label leading-snug font-semibold text-[#111]">TITLE <span aria-hidden="true" className="text-red-600">*</span></label>
                <input id="quiz-title" required value={quiz.title} maxLength={QUIZ_LIMITS.title} placeholder="Quiz title" autoComplete="off" className={`${bareInputClass} py-control-y text-body`} onChange={(event) => updateQuiz('title', event.target.value)} aria-invalid={detailErrors.title ? true : undefined} aria-describedby={describedBy('quiz-title-count', detailErrors.title && 'quiz-title-error')} />
              </div>
            </div>
            <CharacterCount id="quiz-title-count" value={quiz.title} limit={QUIZ_LIMITS.title} />
            <FieldError id="quiz-title-error">{detailErrors.title}</FieldError>

            <div className="mt-field">
              <label htmlFor="quiz-course" className="mb-2 block text-label leading-snug text-[#333] uppercase">Course <span aria-hidden="true" className="text-red-600">*</span></label>
              <div className={underlineClass}>
                <input id="quiz-course" required value={quiz.course} maxLength={QUIZ_LIMITS.course} placeholder="Enter course" autoComplete="off" className={`${bareInputClass} py-control-y text-body`} onChange={(event) => updateQuiz('course', event.target.value)} aria-invalid={detailErrors.course ? true : undefined} aria-describedby={describedBy('quiz-course-count', detailErrors.course && 'quiz-course-error')} />
              </div>
              <CharacterCount id="quiz-course-count" value={quiz.course} limit={QUIZ_LIMITS.course} />
              <FieldError id="quiz-course-error">{detailErrors.course}</FieldError>
            </div>

            <div className="mt-field">
              <label htmlFor="quiz-description" className="mb-2 block text-label leading-snug text-[#333] uppercase">Description</label>
              <div className={underlineClass}>
                <input id="quiz-description" value={quiz.description} maxLength={QUIZ_LIMITS.description} placeholder="DESCRIPTION (Optional)" autoComplete="off" className={`${bareInputClass} py-control-y text-body`} onChange={(event) => updateQuiz('description', event.target.value)} aria-invalid={detailErrors.description ? true : undefined} aria-describedby={describedBy('quiz-description-count', detailErrors.description && 'quiz-description-error')} />
              </div>
              <CharacterCount id="quiz-description-count" value={quiz.description} limit={QUIZ_LIMITS.description} />
              <FieldError id="quiz-description-error">{detailErrors.description}</FieldError>
            </div>

            <div className="mt-field flex flex-col items-end gap-3">
              <button type="submit" className={`min-h-[40px] cursor-pointer rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold disabled:cursor-wait disabled:opacity-65 ${primaryButtonClass}`}>{submitting ? 'Creating Quiz…' : 'Create Quiz'}</button>
              {showSummary && <p role="alert" className="text-right text-secondary leading-relaxed text-red-700">Fix the highlighted fields before creating the quiz.</p>}
              {submitting && <p role="status" className="text-right text-secondary leading-relaxed">Saving your quiz…</p>}
              {requestError && <div role="alert" className="text-right text-secondary leading-relaxed text-red-700"><p>{requestError}</p>{requestStatus === 401 && <Link to="/login" className="text-label font-semibold underline">Log in again</Link>}</div>}
            </div>
          </section>

          <hr className="my-section border-0 border-t border-[#333]" />

          <p id="question-count" className="m-0 mb-content text-label leading-snug font-semibold text-[#111]">Questions: {questions.length} / {MAX_QUESTIONS}</p>

          <div className="grid grid-cols-1 gap-content">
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

          <button ref={addQuestionRef} type="button" onClick={addQuestion} disabled={questions.length >= MAX_QUESTIONS} aria-describedby={describedBy('question-count', questions.length >= MAX_QUESTIONS && 'question-limit')} className={`mt-content flex min-h-[40px] w-full cursor-pointer items-center gap-4 rounded-[7px] px-control-x py-control-y text-left text-label leading-snug font-semibold disabled:cursor-not-allowed disabled:opacity-50 disabled:grayscale ${secondaryButtonClass}`}>
            <span aria-hidden="true" className="text-section leading-none font-normal">+</span>
            Add Question
          </button>
          {questions.length >= MAX_QUESTIONS && <p id="question-limit" role="status" className="m-0 mt-2 text-secondary leading-snug font-semibold text-red-700">You can have up to {MAX_QUESTIONS} questions</p>}
        </fieldset>
      </form>
    </PageLayout>
  )
}
