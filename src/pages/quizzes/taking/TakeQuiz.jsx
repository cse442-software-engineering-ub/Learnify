import UserText from '../../../components/UserText'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import BackToQuizzes from '../BackToQuizzes'
import QuizResultBreakdown, { ScoreSummary } from '../history/QuizResultBreakdown'
import { buildQuizResult, loadAnswerKey, saveQuizResult } from '../history/quiz-results'
import DeleteQuizDialog from '../list/DeleteQuizDialog'
import { deletedNotice, subscribeToQuizDeletions } from '../list/quiz-deletion'
import { loadQuizList } from '../list/quiz-list-api'
import QuizShareDialog from './QuizShareDialog'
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
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors disabled:cursor-not-allowed ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad] disabled:opacity-60 disabled:hover:bg-[#6246c5]`
const neutralButtonClass = `${buttonClass} border border-[#ccc] bg-white text-[#111] hover:bg-[#f5f3fa] disabled:border-[#e5e5e5] disabled:text-[#aaa] disabled:hover:bg-white`
const editButtonClass = `${buttonClass} border border-[#d3cbea] bg-white text-[#6246c5] hover:bg-[#eeeaff] aria-disabled:pointer-events-none aria-disabled:opacity-60`
const deleteButtonClass = `${buttonClass} border border-red-300 bg-white text-red-700 hover:bg-red-50 disabled:opacity-60 disabled:hover:bg-white`
const quizMetaClass = 'm-0 mt-2 flex flex-wrap gap-x-2 gap-y-1 text-secondary leading-snug text-[#555]'
const cardClass = '@container/quiz-card min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const eyebrowClass = 'm-0 text-secondary leading-snug font-bold tracking-wide text-[#6246c5] uppercase'
const titleClass = 'm-0 mt-3 text-page leading-tight font-bold tracking-normal text-[#111] wrap-anywhere outline-none'
const gridButtonClass = `flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[6px] border text-label leading-snug font-semibold transition-colors aria-[current=step]:ring-2 aria-[current=step]:ring-[#6246c5] aria-[current=step]:ring-offset-1 ${focusClass}`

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
      className="m-auto w-[480px] max-w-[calc(100%_-_32px)] rounded-xl border border-[#aaa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onStay() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onStay()
      }}>
      <h2 id={`${id}-title`} className="m-0 text-section leading-snug font-bold tracking-normal text-inherit">Exit this quiz?</h2>
      <p id={`${id}-description`} className="mt-3 text-body leading-relaxed text-[#555]">Your selected answers will be discarded and nothing will be submitted.</p>
      <div className="mt-field flex flex-wrap justify-end gap-4">
        <button type="button" data-cancel onClick={onStay} className={neutralButtonClass}>Keep going</button>
        <button type="button" onClick={onExit} className={primaryButtonClass}>Exit quiz</button>
      </div>
    </dialog>
  )
}

// Course and quiz ID shown under the quiz title. Quizzes without a course show only the ID.
function QuizMeta({ quiz }) {
  return (
    <p className={quizMetaClass}>
      {quiz.course && (
        <>
          <span className="min-w-0 wrap-anywhere">Course: <span className="font-semibold text-[#333]"><UserText>{quiz.course}</UserText></span></span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <span>Quiz ID: {quiz.id}</span>
    </p>
  )
}

function QuestionCard({ question, number, selectedId, onSelect, headingRef }) {
  const id = `question-${question.id}`
  return (
    <section aria-labelledby={`${id}-heading`} className={cardClass}>
      <h2 ref={headingRef} id={`${id}-heading`} tabIndex={-1} className="m-0 border-b border-[#333] pb-content text-section leading-snug font-semibold tracking-normal text-[#111] outline-none">Question {number}</h2>
      <p className="m-0 mt-field text-label leading-snug font-semibold text-[#111]">Question</p>
      <p id={`${id}-body`} className="m-0 mt-3 text-body leading-relaxed wrap-anywhere text-[#111]"><UserText>{question.body}</UserText></p>

      <fieldset aria-describedby={`${id}-body`} className="m-0 mt-field min-w-0 border-0 p-0">
        <legend className="mb-3 p-0 text-label leading-snug font-semibold text-[#111]">Answer Choices</legend>
        {question.answers.length === 0 ? (
          <p className="m-0 text-secondary text-[#555]">This question has no answer choices.</p>
        ) : (
          <div
            className="grid grid-cols-1 gap-x-content gap-y-3 @min-[640px]/quiz-card:grid-flow-col @min-[640px]/quiz-card:grid-cols-2 @min-[640px]/quiz-card:[grid-template-rows:var(--option-rows)]"
            style={{ '--option-rows': `repeat(${Math.ceil(question.answers.length / 2)}, auto)` }}
          >
            {question.answers.map((answer) => (
              <label key={answer.id} className="flex min-h-[40px] min-w-0 cursor-pointer items-center gap-3 rounded-[6px] px-control-x py-control-y text-body leading-snug text-[#111] transition-colors hover:bg-[#f3efff] has-checked:bg-[#f3efff] has-checked:font-semibold">
                <input
                  type="radio"
                  name={`${id}-answer`}
                  value={answer.id}
                  checked={selectedId === answer.id}
                  onChange={() => onSelect(answer.id)}
                  className={`m-0 size-[14px] shrink-0 cursor-pointer accent-[#6246c5] ${focusClass}`}
                />
                <span className="min-w-0 wrap-anywhere"><UserText>{answer.body}</UserText></span>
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
    <aside aria-labelledby="quiz-progress-heading" className="min-w-0 rounded-[8px] border border-[#ddd] bg-white p-card">
      <h2 id="quiz-progress-heading" className="m-0 text-section leading-snug font-semibold tracking-normal text-[#111]">Your progress</h2>
      <p className="m-0 mt-2 text-secondary leading-snug text-[#555]">{answered} answered · {questions.length - answered} remaining</p>
      <ol aria-label="Questions" className="m-0 mt-content grid list-none grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-3 p-0">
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
      <p className="m-0 mt-content text-secondary leading-relaxed text-[#555]">You can review your answers before submitting.</p>
      <button type="button" onClick={onSubmit} className={`${primaryButtonClass} mt-content w-full`}>{submitting ? 'Submitting…' : 'Submit quiz'}</button>
    </aside>
  )
}

function QuizResult({ quiz, result, breakdown, onRetake }) {
  const headingRef = useRef(null)

  useEffect(() => { headingRef.current?.focus() }, [])

  return (
    <>
      <p className={eyebrowClass}>Quiz submitted</p>
      <h1 ref={headingRef} tabIndex={-1} className={titleClass}><UserText>{quiz.title}</UserText></h1>
      <QuizMeta quiz={quiz} />
      <div className="mt-section">
        <ScoreSummary score={result.score} total={result.total} />
      </div>
      {breakdown ? (
        <QuizResultBreakdown result={breakdown} />
      ) : (
        <p className="m-0 mt-section rounded-[8px] border border-[#ddd] bg-[#f6f7f9] p-card text-body leading-relaxed text-[#333]">Your score was saved, but the question breakdown couldn't be loaded.</p>
      )}
      <div className="mt-section flex flex-wrap justify-end gap-4">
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
  const [breakdown, setBreakdown] = useState(null)
  const [confirmingExit, setConfirmingExit] = useState(false)
  const [isOwner, setIsOwner] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [sharing, setSharing] = useState(false)
  const questionHeadingRef = useRef(null)
  const warningRef = useRef(null)
  const focusQuestionRef = useRef(false)
  const pendingRef = useRef(false)
  const mountedRef = useRef(true)
  const quiz = load.quiz
  const titleRef = useRef('')
  const deletedRef = useRef(false)

  useEffect(() => { titleRef.current = quiz?.title ?? '' }, [quiz])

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
    // Only the author sees Delete; get_quizzes.php lists just the signed-in user's quizzes.
    setIsOwner(false)
    loadQuizList({ signal: controller.signal })
      .then(({ quizzes }) => setIsOwner(quizzes.some((owned) => owned.id === quizId)))
      .catch(() => {})
    return () => controller.abort()
  }, [quizId, reloadVersion, expireSession])

  // Leave for the quiz list if this quiz is deleted in another tab. Background tabs can miss the
  // message, so the quiz is also checked when the tab becomes visible again.
  useEffect(() => {
    if (quizId === null) return undefined
    function leave() {
      clearProgress(quizId)
      navigate('/quizzes', { replace: true, state: { notice: deletedNotice(titleRef.current || 'This quiz', { elsewhere: true }) } })
    }
    const unsubscribe = subscribeToQuizDeletions((deletedId) => { if (deletedId === quizId) leave() })
    function handleVisibility() {
      if (document.visibilityState !== 'visible' || !titleRef.current || deletedRef.current) return
      // get_quiz.php answers a missing quiz with HTTP 400 "Quiz not found"; the ID itself already loaded fine.
      loadQuiz(quizId).catch((error) => { if ((error?.status === 400 || error?.status === 404) && mountedRef.current) leave() })
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [quizId, navigate])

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
      // The score is already saved; the breakdown is extra, so a failure here only hides it.
      let attempt = null
      try {
        attempt = buildQuizResult({ quiz, answers, answerKey: await loadAnswerKey(quiz.id), result: outcome })
        saveQuizResult(auth?.user?.user_id, attempt)
      } catch {
        attempt = null
      }
      if (!mountedRef.current) return
      setBreakdown(attempt)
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

  // The deletion dialog stays open on this page until the student chooses Back to quizzes.
  function handleDeleted() {
    deletedRef.current = true
  }

  function leaveAfterDelete() {
    navigate('/quizzes', { replace: deletedRef.current })
  }

  function retake() {
    setAnswers({})
    setCurrent(0)
    setShowUnanswered(false)
    setSubmitError('')
    setResult(null)
    setBreakdown(null)
  }

  if (load.isLoading) {
    return (
      <PageLayout>
        <div className="mb-content"><BackToQuizzes /></div>
        <p role="status" className="m-0 text-secondary text-[#333]">Loading quiz…</p>
      </PageLayout>
    )
  }

  if (!quiz) {
    return (
      <PageLayout>
        <div className="mb-content"><BackToQuizzes /></div>
        <p className={eyebrowClass}>Quiz</p>
        <div role="alert" className="mt-3 rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
          <p className="m-0 font-semibold">{load.error}</p>
          {load.status === 400 && <p className="m-0 mt-1">Check the quiz link and try again.</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {load.status !== 400 && <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={primaryButtonClass}>Try again</button>}
        </div>
      </PageLayout>
    )
  }

  if (result) {
    return (
      <PageLayout>
        <div className="mb-content"><BackToQuizzes /></div>
        <QuizResult quiz={quiz} result={result} breakdown={breakdown} onRetake={retake} />
      </PageLayout>
    )
  }

  const total = quiz.questions.length
  const question = quiz.questions[current]
  const answered = countAnswered(quiz.questions, answers)
  const missing = unansweredNumbers(quiz.questions, answers)
  const warningVisible = showUnanswered && missing.length > 0

  return (
    <PageLayout>
      <div className="mb-content flex flex-wrap items-center justify-between gap-3">
        <BackToQuizzes onClick={requestExit} disabled={submitting} />
        {isOwner && (
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => setSharing(true)} disabled={submitting} className={primaryButtonClass}>Share</button>
            <Link to={`/edit-quiz/${quiz.id}`} aria-disabled={submitting || undefined} tabIndex={submitting ? -1 : undefined} className={editButtonClass}>Edit quiz</Link>
            <button type="button" onClick={() => setConfirmingDelete(true)} disabled={submitting} className={deleteButtonClass}>Delete quiz</button>
          </div>
        )}
      </div>
      <p className={eyebrowClass}>Quiz in progress</p>
      <h1 className={titleClass}><UserText>{quiz.title}</UserText></h1>
      <QuizMeta quiz={quiz} />

      {total === 0 ? (
        <p className="m-0 mt-4 text-body text-[#333]">This quiz has no questions yet.</p>
      ) : (
        <>
          <div className="mt-content flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-secondary leading-snug">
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
            <div ref={warningRef} tabIndex={-1} role="alert" className={`mt-4 rounded-[8px] border border-[#d97706] bg-[#fffbeb] p-content text-secondary leading-relaxed text-[#78350f] ${focusClass}`}>
              <p className="m-0 font-semibold">
                You have {missing.length} unanswered {missing.length === 1 ? 'question' : 'questions'}.
              </p>
              <p className="m-0">
                Answer every question before submitting. Unanswered: {missing.length === 1 ? 'Question' : 'Questions'} {missing.join(', ')}.
              </p>
              <button type="button" onClick={() => goTo(missing[0] - 1)} className={`mt-1 cursor-pointer rounded-sm border-0 bg-transparent p-0 text-label font-semibold text-[#78350f] underline ${focusClass}`}>
                Go to question {missing[0]}
              </button>
            </div>
          )}
          {submitError && (
            <div role="alert" className="mt-4 rounded-[8px] border border-red-200 bg-red-50 p-content text-secondary leading-relaxed text-red-800">
              <p className="m-0">{submitError}</p>
            </div>
          )}

          <fieldset disabled={submitting} aria-busy={submitting} className="@container/quiz-session m-0 mt-section min-w-0 border-0 p-0">
            <div className="grid gap-content @min-[960px]/quiz-session:grid-cols-[minmax(0,1fr)_300px] @min-[960px]/quiz-session:items-start">
              <div className="min-w-0">
                <QuestionCard
                  key={question.id}
                  question={question}
                  number={current + 1}
                  selectedId={answers[question.id]}
                  onSelect={(answerId) => choose(question.id, answerId)}
                  headingRef={questionHeadingRef}
                />
                <div className="mt-content flex flex-wrap items-center justify-between gap-4">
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
      {sharing && <QuizShareDialog quiz={quiz} onClose={() => setSharing(false)} />}
      {confirmingDelete && <DeleteQuizDialog quiz={quiz} onCancel={() => setConfirmingDelete(false)} onDeleted={handleDeleted} onBack={leaveAfterDelete} />}
    </PageLayout>
  )
}

// Keying by the route parameter resets all quiz state when switching quizzes.
export default function TakeQuiz() {
  const { quizId } = useParams()
  return <QuizSession key={quizId} quizId={toPositiveId(quizId)} />
}
