import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { createQuiz, parseQuizCreationResponse } from './quiz-creation-api'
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

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const primaryButtonClass = `border border-transparent bg-[#6246c5] text-white transition-colors hover:bg-[#5037ad] disabled:hover:bg-[#6246c5] ${focusClass}`
const secondaryButtonClass = `border border-[#d3cbea] bg-white text-[#6246c5] transition-colors hover:bg-[#eeeaff] disabled:hover:bg-white ${focusClass}`
const deleteButtonClass = `border-0 bg-transparent text-red-700 transition-colors hover:bg-red-50 disabled:text-[#999] disabled:hover:bg-transparent ${focusClass}`
const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-3 shadow-[0_3px_6px_rgba(0,0,0,0.22)] min-[701px]:p-4'
const bareInputClass = 'block w-full min-w-0 border-0 bg-transparent px-0 text-[#111] placeholder:text-[#595959] outline-none'
const underlineClass = 'border-b border-[#333] focus-within:border-[#6948c9] focus-within:shadow-[0_1px_0_#6948c9] has-[[aria-invalid=true]]:border-red-600'
const fieldLabelClass = 'block text-[12px] leading-snug font-semibold text-[#111]'

function FieldError({ id, children }) {
  return children ? <p id={id} className="mt-1 text-[11px] leading-relaxed wrap-anywhere text-red-700">{children}</p> : null
}

function TrashIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function QuizCreatedDialog({ onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const doneButtonRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    doneButtonRef.current.focus()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[380px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#d3cbea] bg-white p-6 text-center text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
      }}
    >
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#f3efff] text-[#6246c5]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
      </div>
      <h2 id={`${id}-title`} className="m-0 text-[20px] leading-snug font-semibold tracking-normal text-inherit">Quiz successfully created</h2>
      <button ref={doneButtonRef} type="button" onClick={onClose} className={`mt-6 min-h-[40px] cursor-pointer rounded-[7px] px-6 text-[13px] font-semibold ${primaryButtonClass}`}>Done</button>
    </dialog>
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#333] pb-2">
        <h2 id={`${baseId}-heading`} className="m-0 text-[14px] leading-snug font-semibold tracking-normal text-[#111]">Question {number}</h2>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onDelete} disabled={!canDelete} aria-label={`Delete question ${number}`} title={canDelete ? undefined : 'A quiz needs at least one question'} className={`flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35 ${deleteButtonClass}`}><TrashIcon size={18} /></button>
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor={`${baseId}-text`} className={fieldLabelClass}>Question</label>
        <div className={underlineClass}>
          <input id={`${baseId}-text`} value={question.text} maxLength={QUIZ_LIMITS.question} placeholder="Enter Question" autoComplete="off" className={`${bareInputClass} py-1.5 text-[12px]`} onChange={(event) => onUpdate((current) => ({ ...current, text: event.target.value }))} aria-invalid={errors.text ? true : undefined} aria-describedby={errors.text ? `${baseId}-text-error` : undefined} />
        </div>
        <FieldError id={`${baseId}-text-error`}>{errors.text}</FieldError>
      </div>

      <div role="group" aria-labelledby={`${baseId}-choices-label`} aria-describedby={`${baseId}-choices-hint${groupError ? ` ${groupErrorId}` : ''}`} className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <span id={`${baseId}-choices-label`} className="text-[11px] leading-snug font-semibold text-[#111]">Answer Choices</span>
          <span id={`${baseId}-choices-hint`} className="text-[9px] leading-snug text-[#333]">Select all correct answers</span>
        </div>
        <ul
          className="m-0 mt-1.5 grid list-none grid-cols-1 gap-x-4 gap-y-0.5 p-0 min-[360px]:grid-flow-col min-[360px]:grid-cols-2 min-[360px]:[grid-template-rows:var(--option-rows)]"
          style={{ '--option-rows': `repeat(${Math.ceil(question.options.length / 2)}, auto)` }}
        >
          {question.options.map((option, optionIndex) => {
            const letter = optionLetter(optionIndex)
            const optionError = errors.optionTexts?.[option.id]
            const isInvalid = Boolean(optionError) || (Boolean(errors.options) && !option.text.trim())
            return (
              <li key={option.id} className="flex min-w-0 items-center gap-1">
                <label className="grid size-[24px] shrink-0 cursor-pointer place-items-center">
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
                    aria-describedby={optionError ? `${option.id}-error` : undefined}
                    className="block w-full min-w-0 border-0 border-b border-transparent bg-transparent px-0 py-1 text-[11px] text-[#111] placeholder:text-[#333] outline-none hover:border-[#bbb] focus-visible:border-[#6948c9] aria-invalid:border-red-600"
                  />
                  <FieldError id={`${option.id}-error`}>{optionError}</FieldError>
                </div>
                <button type="button" onClick={() => removeOption(option.id)} disabled={question.options.length <= MIN_OPTIONS} aria-label={`Remove option ${letter}`} className={`flex size-[24px] shrink-0 cursor-pointer items-center justify-center rounded disabled:cursor-not-allowed disabled:opacity-35 ${deleteButtonClass}`}><TrashIcon size={12} /></button>
              </li>
            )
          })}
        </ul>
        <button type="button" onClick={addOption} disabled={question.options.length >= MAX_OPTIONS} className={`mt-1.5 inline-flex min-h-[24px] cursor-pointer items-center rounded-full px-2.5 text-[9px] leading-none font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${secondaryButtonClass}`}>+Add Option</button>
        <FieldError id={groupErrorId}>{groupError}</FieldError>
      </div>
    </section>
  )
}

export default function CreateQuiz({ onCreate = createQuiz }) {
  const auth = useAuth()
  const formRef = useRef(null)
  const addQuestionRef = useRef(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const [quiz, setQuiz] = useState({ title: '', description: '', course: '' })
  const [questions, setQuestions] = useState(() => [createQuestion()])
  const [attempts, setAttempts] = useState(0)
  const [submittedQuiz, setSubmittedQuiz] = useState(null)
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
    setSubmittedQuiz(null)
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
    const question = createQuestion()
    setQuestions((current) => [...current, question])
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
        setQuiz({ title: '', description: '', course: '' })
        setQuestions([createQuestion()])
        setAttempts(0)
        setSubmittedQuiz(result)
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
      <h1 className="m-0 mb-4 text-[28px] leading-tight font-bold tracking-normal text-[#111] min-[701px]:text-[34px]">Quizzes</h1>

      <form ref={formRef} noValidate onSubmit={handleSubmit} aria-busy={submitting}>
        <fieldset disabled={submitting} className="m-0 min-w-0 border-0 p-0">
          <section aria-label="Quiz details" className={cardClass}>
            <div className={`flex items-center gap-3 pb-1.5 ${underlineClass}`}>
              <div className="min-w-0 flex-1">
                <label htmlFor="quiz-title" className="block text-[11px] leading-snug font-semibold text-[#111]">TITLE <span aria-hidden="true" className="text-red-600">*</span></label>
                <input id="quiz-title" required value={quiz.title} maxLength={QUIZ_LIMITS.title} placeholder="Quiz title" autoComplete="off" className={`${bareInputClass} py-1 text-[16px] min-[701px]:text-[18px]`} onChange={(event) => updateQuiz('title', event.target.value)} aria-invalid={detailErrors.title ? true : undefined} aria-describedby={detailErrors.title ? 'quiz-title-error' : undefined} />
              </div>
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
                <input id="quiz-description" value={quiz.description} maxLength={QUIZ_LIMITS.description} placeholder="DESCRIPTION (Optional)" autoComplete="off" className={`${bareInputClass} py-1.5 text-[11px]`} onChange={(event) => updateQuiz('description', event.target.value)} aria-invalid={detailErrors.description ? true : undefined} aria-describedby={detailErrors.description ? 'quiz-description-error' : undefined} />
              </div>
              <FieldError id="quiz-description-error">{detailErrors.description}</FieldError>
            </div>

            <div className="mt-3 flex flex-col items-end gap-2">
              <button type="submit" className={`min-h-[32px] cursor-pointer rounded-[7px] px-4 text-[11px] leading-none font-semibold disabled:cursor-wait disabled:opacity-65 ${primaryButtonClass}`}>{submitting ? 'Creating Quiz…' : 'Create Quiz'}</button>
              {showSummary && <p role="alert" className="text-right text-[11px] leading-relaxed text-red-700">Fix the highlighted fields before creating the quiz.</p>}
              {submitting && <p role="status" className="text-right text-[11px] leading-relaxed">Saving your quiz…</p>}
              {requestError && <div role="alert" className="text-right text-[11px] leading-relaxed text-red-700"><p>{requestError}</p>{requestStatus === 401 && <Link to="/login" className="font-semibold underline">Log in again</Link>}</div>}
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

          <button ref={addQuestionRef} type="button" onClick={addQuestion} className={`mt-3 flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-[7px] px-4 text-left text-[13px] leading-snug font-semibold ${secondaryButtonClass}`}>
            <span aria-hidden="true" className="text-[20px] leading-none font-normal">+</span>
            Add Question
          </button>
        </fieldset>
      </form>
      {submittedQuiz && <QuizCreatedDialog onClose={() => setSubmittedQuiz(null)} />}
    </PageLayout>
  )
}
