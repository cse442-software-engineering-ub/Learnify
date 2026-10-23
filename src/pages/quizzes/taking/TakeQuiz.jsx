import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { loadQuiz, submitQuiz, toPositiveId } from './take-quiz-api'
import {
  buildSubmission,
  clearProgress,
  countAnswered,
  isAnswered,
  loadProgress,
  saveProgress,
  selectAnswer,
  unansweredNumbers,
} from './take-quiz'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-4 text-[12px] leading-none font-semibold no-underline transition-colors disabled:cursor-not-allowed ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad] disabled:opacity-60 disabled:hover:bg-[#6246c5]`
const neutralButtonClass = `${buttonClass} border border-[#ccc] bg-white text-[#111] hover:bg-[#f5f3fa] disabled:border-[#e5e5e5] disabled:text-[#aaa] disabled:hover:bg-white`
const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-3 shadow-[0_3px_6px_rgba(0,0,0,0.22)] min-[701px]:p-4'
const eyebrowClass = 'm-0 text-[10px] leading-snug font-bold tracking-wide text-[#6246c5] uppercase'
const titleClass = 'm-0 mt-3 text-[22px] leading-tight font-bold tracking-normal text-[#111] wrap-anywhere outline-none min-[701px]:text-[28px]'
const gridButtonClass = `flex h-[32px] w-full cursor-pointer items-center justify-center rounded-[6px] border text-[11px] leading-none font-semibold transition-colors aria-[current=step]:ring-2 aria-[current=step]:ring-[#6246c5] aria-[current=step]:ring-offset-1 ${focusClass}`

function ExitDialog({ onStay, onExit }) {
  const id = useId()
  const dialogRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    dialog.querySelector('[data-cancel]').focus()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      className="m-auto w-[420px] max-w-[calc(100%_-_32px)] rounded-xl border border-[#aaa] bg-white p-6 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onStay() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onStay()
      }}>
      <h2 id={`${id}-title`} className="m-0 text-[19px] leading-snug font-bold tracking-normal text-inherit">Exit this quiz?</h2>
      <p id={`${id}-description`} className="mt-3 text-[13px] leading-relaxed text-[#555]">Your selected answers will be discarded and nothing will be submitted.</p>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" data-cancel onClick={onStay} className={neutralButtonClass}>Keep going</button>
        <button type="button" onClick={onExit} className={primaryButtonClass}>Exit quiz</button>
      </div>
    </dialog>
  )
}

function QuestionCard({ question, number, selectedId, onSelect, headingRef }) {
  const id = `question-${question.id}`
  return (
    <section aria-labelledby={`${id}-heading`} className={cardClass}>
      <h2 ref={headingRef} id={`${id}-heading`} tabIndex={-1} className="m-0 border-b border-[#333] pb-2 text-[14px] leading-snug font-semibold tracking-normal text-[#111] outline-none">Question {number}</h2>
      <p className="m-0 mt-3 text-[12px] leading-snug font-semibold text-[#111]">Question</p>
      <p id={`${id}-body`} className="m-0 mt-1 text-[13px] leading-relaxed wrap-anywhere text-[#111]">{question.body}</p>

      <fieldset aria-describedby={`${id}-body`} className="m-0 mt-4 min-w-0 border-0 p-0">
        <legend className="mb-1.5 p-0 text-[11px] leading-snug font-semibold text-[#111]">Answer Choices</legend>
        {question.answers.length === 0 ? (
          <p className="m-0 text-[12px] text-[#555]">This question has no answer choices.</p>
        ) : (
          <div
            className="grid grid-cols-1 gap-x-4 gap-y-1 min-[360px]:grid-flow-col min-[360px]:grid-cols-2 min-[360px]:[grid-template-rows:var(--option-rows)]"
            style={{ '--option-rows': `repeat(${Math.ceil(question.answers.length / 2)}, auto)` }}
          >
            {question.answers.map((answer) => (
              <label key={answer.id} className="flex min-h-[36px] min-w-0 cursor-pointer items-center gap-2 rounded-[6px] px-2 py-1.5 text-[12px] leading-snug text-[#111] transition-colors hover:bg-[#f3efff] has-checked:bg-[#f3efff] has-checked:font-semibold">
                <input
                  type="radio"
                  name={`${id}-answer`}
                  value={answer.id}
                  checked={selectedId === answer.id}
                  onChange={() => onSelect(answer.id)}
                  className={`m-0 size-[14px] shrink-0 cursor-pointer accent-[#6246c5] ${focusClass}`}
                />
                <span className="min-w-0 wrap-anywhere">{answer.body}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </section>
  )
}

function ProgressPanel({ questions, answers, current, flagUnanswered, submitting, onSelect, onSubmit }) {
  const answered = countAnswered(questions, answers)
  return (
    <aside aria-labelledby="quiz-progress-heading" className="min-w-0 rounded-[8px] border border-[#ddd] bg-white p-3 min-[701px]:p-4">
      <h2 id="quiz-progress-heading" className="m-0 text-[14px] leading-snug font-semibold tracking-normal text-[#111]">Your progress</h2>
      <p className="m-0 mt-1 text-[11px] leading-snug text-[#555]">{answered} answered · {questions.length - answered} remaining</p>
      <ol aria-label="Questions" className="m-0 mt-3 grid list-none grid-cols-[repeat(auto-fill,minmax(32px,1fr))] gap-1.5 p-0">
        {questions.map((question, index) => {
          const done = isAnswered(answers, question)
          const stateClass = done
            ? 'border-[#6246c5] bg-[#6246c5] text-white hover:bg-[#5037ad]'
            : flagUnanswered
              ? 'border-[#d97706] bg-[#fffbeb] text-[#78350f] hover:bg-[#fef3c7]'
              : 'border-[#ddd] bg-white text-[#111] hover:bg-[#f3efff]'
          return (
            <li key={question.id}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-current={index === current ? 'step' : undefined}
                aria-label={`Question ${index + 1}, ${done ? 'answered' : 'unanswered'}`}
                className={`${gridButtonClass} ${stateClass}`}
              >
                {index + 1}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="m-0 mt-3 text-[11px] leading-relaxed text-[#555]">You can review your answers before submitting.</p>
      <button type="button" onClick={onSubmit} className={`${primaryButtonClass} mt-3 w-full`}>{submitting ? 'Submitting…' : 'Submit quiz'}</button>
    </aside>
  )
}

function QuizResult({ quiz, result, onRetake }) {
  const headingRef = useRef(null)
  const percent = result.total > 0 ? Math.round((result.score / result.total) * 100) : 0

  useEffect(() => { headingRef.current?.focus() }, [])

  return (
    <>
      <p className={eyebrowClass}>Quiz submitted</p>
      <h1 ref={headingRef} tabIndex={-1} className={titleClass}>{quiz.title}</h1>
      <section aria-labelledby="quiz-score-heading" className={`${cardClass} mt-5 py-6 text-center min-[701px]:py-8`}>
        <h2 id="quiz-score-heading" className="m-0 text-[12px] leading-snug font-semibold tracking-wide text-[#555] uppercase">Your score</h2>
        <p className="m-0 mt-2 text-[40px] leading-none font-bold text-[#6246c5]">{result.score} / {result.total}</p>
        <p className="m-0 mt-3 text-[13px] leading-relaxed text-[#333]">
          You answered {result.score} of {result.total} {result.total === 1 ? 'question' : 'questions'} correctly ({percent}%).
        </p>
      </section>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onRetake} className={neutralButtonClass}>Retake quiz</button>
        <Link to="/quiz-history" className={primaryButtonClass}>View quiz history</Link>
      </div>
    </>
  )
}

function QuizSession({ quizId }) {
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const navigate = useNavigate()
  const [load, setLoad] = useState({ quiz: null, error: quizId === null ? 'Quiz not found' : '', status: quizId === null ? 400 : 0, isLoading: quizId !== null })
  const [reloadVersion, setReloadVersion] = useState(0)
  const [answers, setAnswers] = useState({})
  const [current, setCurrent] = useState(0)
  const [showUnanswered, setShowUnanswered] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [result, setResult] = useState(null)
  const [confirmingExit, setConfirmingExit] = useState(false)
  const questionHeadingRef = useRef(null)
  const warningRef = useRef(null)
  const focusQuestionRef = useRef(false)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const quiz = load.quiz

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (quizId === null) return
    const controller = new AbortController()
    setLoad((state) => ({ ...state, error: '', status: 0, isLoading: true }))
    loadQuiz(quizId, { signal: controller.signal })
      .then((loaded) => {
        const progress = loadProgress(loaded)
        setAnswers(progress.answers)
        setCurrent(progress.current)
        setLoad({ quiz: loaded, error: '', status: 0, isLoading: false })
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setLoad({ quiz: null, error: error?.message || 'Unable to load the quiz.', status: error?.status ?? 0, isLoading: false })
      })
    return () => controller.abort()
  }, [quizId, reloadVersion, expireSession])

  useEffect(() => {
    if (quiz && !result) saveProgress(quiz.id, { answers, current })
  }, [quiz, answers, current, result])

  // Move focus to the new question after Previous/Next or the progress grid.
  useEffect(() => {
    if (!focusQuestionRef.current) return
    focusQuestionRef.current = false
    questionHeadingRef.current?.focus()
  }, [current])

  function goTo(index) {
    if (index === current) {
      questionHeadingRef.current?.focus()
      return
    }
    focusQuestionRef.current = true
    setCurrent(index)
  }

  function choose(questionId, answerId) {
    setAnswers((selected) => selectAnswer(selected, questionId, answerId))
    setSubmitError('')
  }

  async function handleSubmit() {
    if (pendingRef.current || !quiz) return
    setSubmitError('')
    if (unansweredNumbers(quiz.questions, answers).length > 0) {
      setShowUnanswered(true)
      window.requestAnimationFrame(() => warningRef.current?.focus())
      return
    }

    pendingRef.current = true
    setSubmitting(true)
    try {
      const outcome = await submitQuiz(quiz.id, buildSubmission(quiz.questions, answers))
      if (!mountedRef.current) return
      clearProgress(quiz.id)
      setResult(outcome)
    } catch (error) {
      if (!mountedRef.current) return
      if (error?.status === 401) expireSession?.()
      setSubmitError(error?.message || 'Could not submit the quiz. Please try again.')
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setSubmitting(false)
    }
  }

  function exitQuiz() {
    if (quiz) clearProgress(quiz.id)
    navigate('/quizzes')
  }

  function requestExit() {
    if (quiz && countAnswered(quiz.questions, answers) > 0) setConfirmingExit(true)
    else exitQuiz()
  }

  function retake() {
    setAnswers({})
    setCurrent(0)
    setShowUnanswered(false)
    setSubmitError('')
    setResult(null)
  }

  if (load.isLoading) {
    return <PageLayout><p role="status" className="m-0 text-[13px] text-[#333]">Loading quiz…</p></PageLayout>
  }

  if (!quiz) {
    return (
      <PageLayout>
        <p className={eyebrowClass}>Quiz</p>
        <div role="alert" className="mt-3 rounded-[8px] border border-red-200 bg-red-50 p-4 text-[13px] leading-relaxed text-red-800">
          <p className="m-0 font-semibold">{load.error}</p>
          {load.status === 400 && <p className="m-0 mt-1">Check the quiz link and try again.</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {load.status !== 400 && <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={primaryButtonClass}>Try again</button>}
          <Link to="/quizzes" className={neutralButtonClass}>Back to quizzes</Link>
        </div>
      </PageLayout>
    )
  }

  if (result) {
    return <PageLayout><QuizResult quiz={quiz} result={result} onRetake={retake} /></PageLayout>
  }

  const total = quiz.questions.length
  const question = quiz.questions[current]
  const answered = countAnswered(quiz.questions, answers)
  const missing = unansweredNumbers(quiz.questions, answers)
  const warningVisible = showUnanswered && missing.length > 0

  return (
    <PageLayout>
      <div className="flex items-start justify-between gap-3">
        <p className={`${eyebrowClass} pt-1`}>Quiz in progress</p>
        <button type="button" onClick={requestExit} disabled={submitting} className={neutralButtonClass}>Exit quiz</button>
      </div>
      <h1 className={titleClass}>{quiz.title}</h1>

      {total === 0 ? (
        <p className="m-0 mt-4 text-[13px] text-[#333]">This quiz has no questions yet.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] leading-snug">
            <span className="text-[#333]">Question {current + 1} of {total}</span>
            <span className="font-semibold text-[#6246c5]">{answered} of {total} answered</span>
          </div>
          <div
            role="progressbar"
            aria-label="Questions answered"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answered}
            aria-valuetext={`${answered} of ${total} answered`}
            className="mt-2 h-[4px] overflow-hidden rounded-full bg-[#e4dcff]"
          >
            <div className="h-full rounded-full bg-[#6246c5] transition-[width] duration-200" style={{ width: `${(answered / total) * 100}%` }} />
          </div>

          {warningVisible && (
            <div ref={warningRef} tabIndex={-1} role="alert" className={`mt-4 rounded-[8px] border border-[#d97706] bg-[#fffbeb] p-3 text-[12px] leading-relaxed text-[#78350f] ${focusClass}`}>
              <p className="m-0 font-semibold">
                You have {missing.length} unanswered {missing.length === 1 ? 'question' : 'questions'}.
              </p>
              <p className="m-0">
                Answer every question before submitting. Unanswered: {missing.length === 1 ? 'Question' : 'Questions'} {missing.join(', ')}.
              </p>
              <button type="button" onClick={() => goTo(missing[0] - 1)} className={`mt-1 cursor-pointer rounded-sm border-0 bg-transparent p-0 text-[12px] font-semibold text-[#78350f] underline ${focusClass}`}>
                Go to question {missing[0]}
              </button>
            </div>
          )}
          {submitError && (
            <div role="alert" className="mt-4 rounded-[8px] border border-red-200 bg-red-50 p-3 text-[12px] leading-relaxed text-red-800">
              <p className="m-0">{submitError}</p>
            </div>
          )}

          <fieldset disabled={submitting} aria-busy={submitting} className="m-0 mt-4 min-w-0 border-0 p-0">
            <div className="grid gap-4 min-[901px]:grid-cols-[minmax(0,1fr)_260px] min-[901px]:items-start">
              <div className="min-w-0">
                <QuestionCard
                  key={question.id}
                  question={question}
                  number={current + 1}
                  selectedId={answers[question.id]}
                  onSelect={(answerId) => choose(question.id, answerId)}
                  headingRef={questionHeadingRef}
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <button type="button" onClick={() => goTo(current - 1)} disabled={current === 0} className={neutralButtonClass}>Previous</button>
                  {current === total - 1 ? (
                    <button type="button" onClick={handleSubmit} className={primaryButtonClass}>{submitting ? 'Submitting…' : 'Submit quiz'}</button>
                  ) : (
                    <button type="button" onClick={() => goTo(current + 1)} className={primaryButtonClass}>Next question <span aria-hidden="true">→</span></button>
                  )}
                </div>
              </div>

              <ProgressPanel
                questions={quiz.questions}
                answers={answers}
                current={current}
                flagUnanswered={warningVisible}
                submitting={submitting}
                onSelect={goTo}
                onSubmit={handleSubmit}
              />
            </div>
          </fieldset>
          {submitting && <p role="status" className="sr-only">Submitting your answers…</p>}
        </>
      )}

      {confirmingExit && <ExitDialog onStay={() => setConfirmingExit(false)} onExit={exitQuiz} />}
    </PageLayout>
  )
}

// Keying by the route parameter resets all quiz state when switching quizzes.
export default function TakeQuiz() {
  const { quizId } = useParams()
  return <QuizSession key={quizId} quizId={toPositiveId(quizId)} />
}
