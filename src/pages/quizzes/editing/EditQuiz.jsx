import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import BackToQuizzes from '../BackToQuizzes'
import CharacterCount, { describedBy } from '../CharacterCount'
import { deletedNotice, subscribeToQuizDeletions } from '../list/quiz-deletion'
import { toPositiveId } from '../taking/take-quiz-api'
import { MAX_OPTIONS, MAX_QUESTIONS, MIN_OPTIONS, QUIZ_LIMITS, createOption, createQuestion, hasErrors, optionLetter, validateQuizDetails } from '../creation/create-quiz'
import { buildUpdatePayload, isSavedQuestion, toEditableQuiz, validateEditQuestions } from './edit-quiz'
import { loadQuizForEdit, updateQuiz } from './edit-quiz-api'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const primaryButtonClass = `border border-transparent bg-[#6246c5] text-white transition-colors hover:bg-[#5037ad] disabled:hover:bg-[#6246c5] ${focusClass}`
const saveButtonClass = `min-h-[40px] cursor-pointer rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold shadow-[0_3px_6px_rgba(98,70,197,0.35)] disabled:cursor-wait disabled:opacity-65 ${primaryButtonClass}`
const deleteButtonClass = `border-0 bg-transparent text-[#333] transition-colors hover:bg-red-50 hover:text-red-700 disabled:text-[#999] disabled:hover:bg-transparent ${focusClass}`
const cardClass = '@container/quiz-card min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const boxedInputClass = 'block min-h-[40px] w-full min-w-0 rounded-[6px] border border-[#999] bg-[#fafafa] px-control-x py-control-y text-body text-[#111] placeholder:text-[#595959] outline-none focus-visible:border-[#6948c9] focus-visible:shadow-[0_0_0_1px_#6948c9] aria-invalid:border-red-600'
const fieldLabelClass = 'mb-2 block text-secondary leading-snug font-semibold tracking-wide text-[#111] uppercase'

function FieldError({ id, children }) {
  return children ? <p id={id} className="mt-2 text-secondary leading-relaxed wrap-anywhere text-red-700">{children}</p> : null
}

function TrashIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function QuestionCard({ question, number, errors, onUpdate, onDelete }) {
  const baseId = question.id
  const saved = isSavedQuestion(question)
  const groupErrorId = `${baseId}-choices-error`
  const groupError = errors.options || errors.correct
  const canChangeOptions = !saved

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
        <div className="flex items-center gap-2">
          <h2 id={`${baseId}-heading`} className="m-0 text-section leading-snug font-semibold tracking-normal text-[#111]">Question {number}</h2>
          {!saved && <span className="rounded-[4px] bg-[#ede9fe] px-1.5 py-0.5 text-secondary leading-snug font-semibold text-[#4b338f]">Unsaved</span>}
        </div>
        <button
          type="button"
          onClick={onDelete}
          disabled={saved}
          aria-label={`Delete question ${number}`}
          title={saved ? 'Saved questions cannot be deleted' : undefined}
          className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-secondary disabled:cursor-not-allowed disabled:opacity-45 ${deleteButtonClass}`}
        >
          <TrashIcon size={18} />Delete
        </button>
      </div>

      <div className="mt-field">
        <label htmlFor={`${baseId}-text`} className={fieldLabelClass}>Question text</label>
        {/* Grows to fit long questions on narrow screens; line breaks aren't part of a question. */}
        <textarea id={`${baseId}-text`} rows={1} value={question.text} maxLength={QUIZ_LIMITS.question} placeholder="Enter question" className={`${boxedInputClass} resize-none field-sizing-content`} onChange={(event) => onUpdate((current) => ({ ...current, text: event.target.value.replace(/\s*\n\s*/g, ' ') }))} aria-invalid={errors.text ? true : undefined} aria-describedby={describedBy(`${baseId}-text-count`, errors.text && `${baseId}-text-error`)} />
        <CharacterCount id={`${baseId}-text-count`} value={question.text} limit={QUIZ_LIMITS.question} />
        <FieldError id={`${baseId}-text-error`}>{errors.text}</FieldError>
      </div>

      <div role="group" aria-labelledby={`${baseId}-choices-label`} aria-describedby={`${baseId}-choices-hint${groupError ? ` ${groupErrorId}` : ''}`} className="mt-field">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span id={`${baseId}-choices-label`} className="text-label leading-snug font-semibold text-[#111]">Answer Choices</span>
          <span id={`${baseId}-choices-hint`} className="rounded-full border border-[#9c84ce] px-2 py-0.5 text-secondary leading-snug text-[#4b338f]">Select all correct answers</span>
        </div>
        <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-x-content gap-y-3 p-0 @min-[560px]/quiz-card:grid-cols-2">
          {question.options.map((option, optionIndex) => {
            const letter = optionLetter(optionIndex)
            const optionError = errors.optionTexts?.[option.id]
            const isCorrect = question.correctOptionIds.includes(option.id)
            return (
              <li key={option.id} className="flex min-w-0 items-start gap-1">
                <label className="grid size-[40px] shrink-0 cursor-pointer place-items-center">
                  <input
                    type="checkbox"
                    checked={isCorrect}
                    onChange={(event) => toggleCorrect(option.id, event.target.checked)}
                    aria-invalid={errors.correct ? true : undefined}
                    className="m-0 size-[16px] cursor-pointer accent-[#15803d] aria-invalid:outline aria-invalid:outline-offset-1 aria-invalid:outline-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
                  />
                  <span className="sr-only">Mark option {letter} as correct</span>
                </label>
                <div className="min-w-0 flex-1">
                  <div className={`flex min-h-[40px] min-w-0 items-center gap-2 rounded-[6px] border pr-2 focus-within:border-[#6948c9] focus-within:shadow-[0_0_0_1px_#6948c9] ${optionError ? 'border-red-600' : isCorrect ? 'border-[#4caf7a] bg-[#e9f8ef]' : 'border-[#999] bg-[#fafafa]'}`}>
                    <input
                      id={`${option.id}-text`}
                      aria-label={`Option ${letter}`}
                      value={option.text}
                      maxLength={QUIZ_LIMITS.answer}
                      placeholder={`Option ${letter}`}
                      autoComplete="off"
                      onChange={(event) => updateOption(option.id, event.target.value)}
                      aria-invalid={optionError ? true : undefined}
                      aria-describedby={describedBy(`${option.id}-count`, optionError && `${option.id}-error`)}
                      className={`block min-h-[38px] w-full min-w-0 flex-1 border-0 bg-transparent px-control-x py-control-y text-body outline-none placeholder:text-[#595959] ${isCorrect ? 'font-medium text-[#14532d]' : 'text-[#111]'}`}
                    />
                    {isCorrect && <span className="shrink-0 rounded-[4px] bg-[#166534] px-1.5 py-0.5 text-[0.6875rem] leading-snug font-bold tracking-wide text-white">CORRECT</span>}
                  </div>
                  <CharacterCount id={`${option.id}-count`} value={option.text} limit={QUIZ_LIMITS.answer} />
                  <FieldError id={`${option.id}-error`}>{optionError}</FieldError>
                </div>
                {canChangeOptions && (
                  <button type="button" onClick={() => removeOption(option.id)} disabled={question.options.length <= MIN_OPTIONS} aria-label={`Remove option ${letter}`} className={`flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded disabled:cursor-not-allowed disabled:opacity-35 ${deleteButtonClass}`}><TrashIcon size={12} /></button>
                )}
              </li>
            )
          })}
        </ul>
        {canChangeOptions && (
          <button type="button" onClick={addOption} disabled={question.options.length >= MAX_OPTIONS} className={`mt-content inline-flex min-h-[32px] cursor-pointer items-center rounded-full border border-[#999] bg-[#e5e5e5] px-3 py-1 text-secondary leading-snug font-medium text-[#111] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-50 ${focusClass}`}>+ Add Option</button>
        )}
        <FieldError id={groupErrorId}>{groupError}</FieldError>
      </div>
    </section>
  )
}

export default function EditQuiz({ onLoad = loadQuizForEdit, onSave = updateQuiz }) {
  const { quizId: rawQuizId } = useParams()
  const quizId = toPositiveId(rawQuizId)
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const navigate = useNavigate()
  const formRef = useRef(null)
  const addQuestionRef = useRef(null)
  const noticeRef = useRef(null)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const [load, setLoad] = useState({ status: 'loading', error: '' })
  const [reloadVersion, setReloadVersion] = useState(0)
  const [details, setDetails] = useState({ title: '', description: '', course: '' })
  const [questions, setQuestions] = useState([])
  const [attempts, setAttempts] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveStatus, setSaveStatus] = useState(0)
  const [notice, setNotice] = useState('')
  // Errors appear after the first Save attempt, then update live as fields change.
  const detailErrors = attempts ? validateQuizDetails(details) : {}
  const questionErrors = attempts ? validateEditQuestions(questions) : questions.map(() => ({}))
  const showSummary = hasErrors(detailErrors) || questionErrors.some(hasErrors)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const applyQuiz = useCallback((quiz) => {
    const editable = toEditableQuiz(quiz)
    setDetails(editable.details)
    setQuestions(editable.questions)
    setAttempts(0)
    setLoad({ status: 'ready', error: '' })
  }, [])

  useEffect(() => {
    if (quizId === null) {
      setLoad({ status: 'error', error: 'This quiz link is invalid.' })
      return undefined
    }
    const controller = new AbortController()
    setLoad({ status: 'loading', error: '' })
    onLoad(quizId, { signal: controller.signal })
      .then(applyQuiz)
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setLoad({ status: 'error', error: error?.message || 'Unable to load the quiz.', forbidden: error?.status === 403 })
      })
    return () => controller.abort()
  }, [quizId, onLoad, applyQuiz, expireSession, reloadVersion])

  useEffect(() => {
    if (attempts) formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
  }, [attempts])

  // Leave for the quiz list if this quiz is deleted in another tab.
  const titleRef = useRef('')
  useEffect(() => { titleRef.current = details.title }, [details.title])
  useEffect(() => subscribeToQuizDeletions((deletedId) => {
    if (deletedId === quizId) navigate('/quizzes', { replace: true, state: { notice: deletedNotice(titleRef.current || 'This quiz', { elsewhere: true }) } })
  }), [quizId, navigate])

  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  function clearSubmission() {
    setSaveError('')
    setSaveStatus(0)
    setNotice('')
  }

  function updateDetails(field, value) {
    setDetails((current) => ({ ...current, [field]: value }))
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
    setQuestions((current) => current.filter((question) => question.id !== id || isSavedQuestion(question)))
    clearSubmission()
    addQuestionRef.current?.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current) return
    setAttempts((current) => current + 1)
    clearSubmission()
    const isValid = questions.length > 0 && !hasErrors(validateQuizDetails(details)) && !validateEditQuestions(questions).some(hasErrors)
    if (!isValid) return

    const addedCount = questions.filter((question) => !isSavedQuestion(question)).length
    let saved = false
    pendingRef.current = true
    setSaving(true)
    try {
      await onSave(quizId, buildUpdatePayload(details, questions))
      saved = true
      // Reload so new questions get their database IDs; saving them again would insert duplicates.
      const quiz = await onLoad(quizId)
      if (!mountedRef.current) return
      applyQuiz(quiz)
      setNotice(addedCount ? `Quiz saved. ${addedCount} new ${addedCount === 1 ? 'question was' : 'questions were'} added.` : 'Your changes were saved.')
    } catch (error) {
      if (!mountedRef.current) return
      if (error?.status === 401) expireSession?.()
      if (saved) {
        // The form still holds the new questions without IDs, so it must not be saved again.
        setLoad({ status: 'error', error: 'Your changes were saved, but the quiz could not be reloaded.', forbidden: false })
      } else {
        // The form keeps everything entered, so the student can retry without retyping.
        setSaveError(error?.message || 'Could not save the quiz. Please try again.')
        setSaveStatus(error?.status || 0)
      }
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setSaving(false)
    }
  }

  const saveButton = (
    <button type="submit" form="edit-quiz-form" disabled={saving} className={saveButtonClass}>{saving ? 'Saving…' : 'Save Changes'}</button>
  )

  return (
    <PageLayout>
      <div className="mb-content"><BackToQuizzes /></div>
      <div className="mb-section flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="m-0 text-page leading-tight font-bold tracking-normal text-[#111]">Edit Quiz</h1>
          {quizId !== null && <p className="m-0 mt-2 text-secondary leading-snug text-[#555]">Quiz ID: {quizId}</p>}
        </div>
        {load.status === 'ready' && saveButton}
      </div>

      {load.status === 'loading' && <p role="status" className="m-0 text-secondary text-[#333]">Loading quiz…</p>}

      {load.status === 'error' && (
        <div role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
          <p className="m-0 font-semibold">{load.error}</p>
          {quizId !== null && !load.forbidden && (
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`mt-3 min-h-[40px] cursor-pointer rounded-[7px] px-control-x py-control-y text-label font-semibold ${primaryButtonClass}`}>Try again</button>
          )}
        </div>
      )}

      {load.status === 'ready' && (
        <form id="edit-quiz-form" ref={formRef} noValidate onSubmit={handleSubmit} aria-busy={saving}>
          {notice && (
            <p ref={noticeRef} tabIndex={-1} role="status" className={`m-0 mb-content rounded-[8px] border border-[#86efac] bg-[#f0fdf4] p-content text-secondary leading-relaxed font-semibold text-[#166534] ${focusClass}`}>{notice}</p>
          )}
          {showSummary && <p role="alert" className="m-0 mb-content text-secondary leading-relaxed text-red-700">Fix the highlighted fields before saving the quiz.</p>}
          {saveError && (
            <div role="alert" className="mb-content rounded-[8px] border border-red-200 bg-red-50 p-content text-secondary leading-relaxed text-red-800">
              <p className="m-0">{saveError}</p>
              {saveStatus === 401 && <Link to="/login" className="text-label font-semibold underline">Log in again</Link>}
            </div>
          )}

          <fieldset disabled={saving} className="m-0 min-w-0 border-0 p-0">
            <section aria-label="Quiz details" className={cardClass}>
              <label htmlFor="quiz-title" className={fieldLabelClass}>Title <span aria-hidden="true" className="text-red-600">*</span></label>
              <input id="quiz-title" required value={details.title} maxLength={QUIZ_LIMITS.title} placeholder="Quiz title" autoComplete="off" className={boxedInputClass} onChange={(event) => updateDetails('title', event.target.value)} aria-invalid={detailErrors.title ? true : undefined} aria-describedby={describedBy('quiz-title-count', detailErrors.title && 'quiz-title-error')} />
              <CharacterCount id="quiz-title-count" value={details.title} limit={QUIZ_LIMITS.title} />
              <FieldError id="quiz-title-error">{detailErrors.title}</FieldError>

              <div className="mt-field border-t border-[#ccc] pt-field">
                <label htmlFor="quiz-course" className={fieldLabelClass}>Course <span aria-hidden="true" className="text-red-600">*</span></label>
                <input id="quiz-course" required value={details.course} maxLength={QUIZ_LIMITS.course} placeholder="Enter course" autoComplete="off" className={boxedInputClass} onChange={(event) => updateDetails('course', event.target.value)} aria-invalid={detailErrors.course ? true : undefined} aria-describedby={describedBy('quiz-course-count', detailErrors.course && 'quiz-course-error')} />
                <CharacterCount id="quiz-course-count" value={details.course} limit={QUIZ_LIMITS.course} />
                <FieldError id="quiz-course-error">{detailErrors.course}</FieldError>
              </div>

              <div className="mt-field">
                <label htmlFor="quiz-description" className={fieldLabelClass}>Description</label>
                <textarea id="quiz-description" rows={3} value={details.description} maxLength={QUIZ_LIMITS.description} placeholder="Description (optional)" className={`${boxedInputClass} resize-y`} onChange={(event) => updateDetails('description', event.target.value)} aria-invalid={detailErrors.description ? true : undefined} aria-describedby={describedBy('quiz-description-count', detailErrors.description && 'quiz-description-error')} />
                <CharacterCount id="quiz-description-count" value={details.description} limit={QUIZ_LIMITS.description} />
                <FieldError id="quiz-description-error">{detailErrors.description}</FieldError>
              </div>
            </section>

            <hr className="my-section border-0 border-t border-[#333]" />

            <p id="question-count" className="m-0 mb-content text-label leading-snug font-semibold text-[#111]">Questions: {questions.length} / {MAX_QUESTIONS}</p>
            {questions.length === 0 && <p className="m-0 mb-content text-secondary text-[#333]">This quiz has no questions yet. Add one below.</p>}
            <div className="grid gap-content">
              {questions.map((question, index) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  number={index + 1}
                  errors={questionErrors[index]}
                  onUpdate={(updater) => updateQuestion(question.id, updater)}
                  onDelete={() => deleteQuestion(question.id)}
                />
              ))}
            </div>

            <button ref={addQuestionRef} type="button" onClick={addQuestion} disabled={questions.length >= MAX_QUESTIONS} aria-describedby={describedBy('question-count', questions.length >= MAX_QUESTIONS && 'question-limit')} className={`mt-content flex min-h-[48px] w-full cursor-pointer items-center gap-4 rounded-[7px] border border-[#999] bg-[#e5e5e5] px-card py-control-y text-left text-label leading-snug font-semibold text-[#111] shadow-[0_2px_4px_rgba(0,0,0,0.15)] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#e5e5e5] ${focusClass}`}>
              <span aria-hidden="true" className="text-section leading-none font-normal">+</span>
              Add Question
            </button>
            {questions.length >= MAX_QUESTIONS && <p id="question-limit" role="status" className="m-0 mt-2 text-secondary leading-snug font-semibold text-red-700">You can have up to {MAX_QUESTIONS} questions</p>}
          </fieldset>

          <div className="mt-section flex justify-end max-[700px]:[&>button]:w-full">{saveButton}</div>
        </form>
      )}
    </PageLayout>
  )
}
