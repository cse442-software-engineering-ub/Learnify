import UserText from '../../../components/UserText'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { formatHistoryDate } from '../history/quiz-history-api'
import QuizShareDialog from '../taking/QuizShareDialog'
import DeleteQuizDialog from './DeleteQuizDialog'
import { subscribeToQuizDeletions } from './quiz-deletion'
import { lastScorePercent, loadQuizList } from './quiz-list-api'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors disabled:cursor-not-allowed ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad] disabled:opacity-60 disabled:hover:bg-[#6246c5]`
const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const statLabelClass = 'm-0 text-secondary leading-snug text-[#777]'
const statValueClass = 'm-0 mt-1 min-w-0 text-body leading-snug font-bold wrap-anywhere text-[#111]'
// Start Quiz, Share, Edit and Delete share one size, shape and font so they read as one row of actions.
const startButtonClass = `${buttonClass} border border-transparent bg-[#111827] text-white hover:bg-[#2b3445]`
const editButtonClass = `${buttonClass} border border-[#d3cbea] bg-white text-[#6246c5] hover:bg-[#eeeaff]`
const deleteButtonClass = `${buttonClass} border border-red-300 bg-white text-red-700 hover:bg-red-50`

function QuestionIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></svg>
}

function PencilIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
}

function ShareIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5" /></svg>
}

function TrashIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function PlusIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}

function QuizCard({ quiz, onShare, onEdit, onDelete }) {
  const titleId = `quiz-${quiz.id}-title`
  const percent = lastScorePercent(quiz)
  const created = formatHistoryDate(quiz.createdAt)
  const questionLabel = quiz.questionCount === 1 ? 'Question' : 'Questions'

  return (
    <article aria-labelledby={titleId} className={cardClass}>
      {quiz.isDraft && <span className="mb-2 inline-flex rounded-[4px] bg-[#fef3c7] px-1.5 py-0.5 text-secondary leading-snug font-semibold text-[#92400e]">Draft</span>}
      <h2 id={titleId} className="m-0 min-w-0 text-body leading-snug font-bold tracking-normal wrap-anywhere text-[#111]">
        {quiz.isDraft ? <UserText>{quiz.title}</UserText> : <Link to={`/take-quiz/${quiz.id}`} className={`rounded-sm text-inherit no-underline hover:text-[#6246c5] hover:underline ${focusClass}`}><UserText>{quiz.title}</UserText></Link>}
      </h2>
      <p className="m-0 mt-1 text-secondary leading-snug text-[#555]">Quiz ID: {quiz.id}</p>
      {quiz.description && (
        <p className="m-0 mt-1 text-body leading-relaxed wrap-anywhere text-[#555]"><UserText>{quiz.description}</UserText></p>
      )}

      <p className="m-0 mt-content flex items-center gap-1.5 text-secondary leading-snug text-[#333] min-[701px]:rounded-[6px] min-[701px]:border min-[701px]:border-[#e5e5e5] min-[701px]:px-2 min-[701px]:py-1.5">
        <QuestionIcon />
        {quiz.questionCount} <span className="min-[701px]:hidden">{quiz.questionCount === 1 ? 'Q' : 'Qs'}</span><span className="hidden min-[701px]:inline">{questionLabel}</span>
      </p>

      <dl className="m-0 mt-content grid grid-cols-2 items-start gap-content rounded-[6px] bg-[#f6f7f9] px-3 py-2 min-[701px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <dt className={statLabelClass}>Course</dt>
          <dd className={statValueClass} title={quiz.course || undefined}><UserText>{quiz.course || '—'}</UserText></dd>
        </div>
        <div className="min-w-0">
          <dt className={statLabelClass}>Last score</dt>
          <dd className={`${statValueClass} ${percent === null ? 'font-normal text-[#777]' : 'text-[#15803d]'}`}>{percent === null ? 'Not taken' : `${percent}%`}</dd>
        </div>
        {created && (
          <div className="col-span-2 min-w-0 self-end min-[701px]:col-span-1 min-[701px]:text-right">
            <dt className="sr-only">Created</dt>
            <dd className="m-0 text-secondary leading-snug text-[#777]">Created {created}</dd>
          </div>
        )}
      </dl>

      {quiz.isDraft && <p className="m-0 mt-content text-secondary leading-relaxed text-[#555]">Drafts can't be taken until they're published.</p>}
      <div className="mt-content flex flex-wrap gap-3">
        {!quiz.isDraft && <Link to={`/take-quiz/${quiz.id}`} aria-label={`Start ${quiz.title}`} className={startButtonClass}>Start Quiz</Link>}
        {!quiz.isDraft && <button type="button" onClick={() => onShare(quiz)} aria-label={`Share ${quiz.title}`} aria-haspopup="dialog" className={editButtonClass}><ShareIcon />Share</button>}
        <button type="button" onClick={() => onEdit(quiz)} aria-label={`Edit ${quiz.title}`} className={editButtonClass}><PencilIcon />Edit</button>
        <button type="button" onClick={() => onDelete(quiz)} aria-label={`Delete ${quiz.title}`} className={deleteButtonClass}><TrashIcon />Delete</button>
      </div>
    </article>
  )
}

export default function QuizList() {
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState({ quizzes: [], rejected: 0, error: '', isLoading: true })
  const [reloadVersion, setReloadVersion] = useState(0)
  const [deleting, setDeleting] = useState(null)
  const [sharing, setSharing] = useState(null)
  // The quiz page passes its deletion confirmation here when it redirects.
  const [notice, setNotice] = useState(() => (typeof location.state?.notice === 'string' ? location.state.notice : ''))
  const noticeRef = useRef(null)
  const deletedIdsRef = useRef(new Set())

  useEffect(() => {
    const controller = new AbortController()
    setState((current) => ({ ...current, error: '', isLoading: true }))
    loadQuizList({ signal: controller.signal })
      .then(({ quizzes, rejected }) => setState({ quizzes: quizzes.filter((quiz) => !deletedIdsRef.current.has(quiz.id)), rejected, error: '', isLoading: false }))
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setState({ quizzes: [], rejected: 0, error: error?.message || 'Unable to load your quizzes.', isLoading: false })
      })
    return () => controller.abort()
  }, [reloadVersion, expireSession])

  // Clear the passed notice from history so a refresh doesn't show it again.
  useEffect(() => {
    if (location.state?.notice) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  // Quizzes deleted in another tab disappear here too.
  useEffect(() => subscribeToQuizDeletions((quizId) => {
    deletedIdsRef.current.add(quizId)
    setState((current) => ({ ...current, quizzes: current.quizzes.filter((quiz) => quiz.id !== quizId) }))
  }), [])

  // A notice passed from the quiz page (deleted in another tab) is focused so it is announced.
  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  // The card is removed right away; the dialog then shows "Quiz deleted" until Back to quizzes.
  function handleDeleted(quiz) {
    deletedIdsRef.current.add(quiz.id)
    setState((current) => ({ ...current, quizzes: current.quizzes.filter((item) => item.id !== quiz.id) }))
  }

  return (
    <PageLayout>
      <div className="flex flex-wrap items-center justify-between gap-content">
        <h1 className="m-0 text-page leading-snug font-bold tracking-normal text-[#111]">Quizzes</h1>
        <Link to="/quiz-history" className={`text-label font-semibold text-[#6246c5] underline-offset-2 hover:underline ${focusClass}`}>Quiz history</Link>
      </div>

      <section aria-labelledby="create-quiz-heading" className="mt-section flex flex-wrap items-center justify-between gap-content rounded-[10px] border border-[#b9a6ec] bg-[#f5f2ff] p-card min-[701px]:rounded-none min-[701px]:border-0 min-[701px]:bg-transparent min-[701px]:p-0">
        <div className="min-w-0">
          <h2 id="create-quiz-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-[#4b338f] min-[701px]:text-[#111]">Create Quiz</h2>
          <p className="m-0 mt-1 text-secondary leading-relaxed text-[#555]">Build a new assessment from scratch.</p>
        </div>
        <Link to="/create-quiz" className={`${primaryButtonClass} shrink-0 shadow-[0_3px_6px_rgba(98,70,197,0.35)]`}><PlusIcon />Create Quiz</Link>
      </section>

      {notice && (
        <p ref={noticeRef} tabIndex={-1} role="status" className={`m-0 mt-content rounded-[8px] border border-[#ddd8fa] bg-[#f5f2ff] p-content text-secondary leading-relaxed wrap-anywhere text-[#4b338f] ${focusClass}`}>{notice}</p>
      )}

      <div className="mt-section">
        {state.isLoading ? (
          <p role="status" className="m-0 text-secondary text-[#333]">Loading quizzes…</p>
        ) : state.error ? (
          <div role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
            <p className="m-0 font-semibold">{state.error}</p>
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`${primaryButtonClass} mt-3`}>Try again</button>
          </div>
        ) : (
          <>
            {state.quizzes.length === 0 ? (
              <p className="m-0 rounded-[8px] border border-[#ddd] p-card text-body leading-relaxed text-[#333]">You haven't created any quizzes yet. Create one to get started.</p>
            ) : (
              <ul aria-label="Your quizzes" className="m-0 grid list-none gap-content p-0">
                {state.quizzes.map((quiz) => (
                  <li key={quiz.id}>
                    <QuizCard quiz={quiz} onShare={setSharing} onEdit={(item) => navigate(`/edit-quiz/${item.id}`)} onDelete={(item) => { setNotice(''); setDeleting(item) }} />
                  </li>
                ))}
              </ul>
            )}
            {state.rejected > 0 && (
              <p role="alert" className="m-0 mt-content text-secondary leading-relaxed text-red-700">
                {state.rejected} {state.rejected === 1 ? 'quiz' : 'quizzes'} could not be displayed.
              </p>
            )}
          </>
        )}
      </div>

      {sharing && <QuizShareDialog quiz={sharing} onClose={() => setSharing(null)} />}
      {deleting && <DeleteQuizDialog quiz={deleting} onCancel={() => setDeleting(null)} onDeleted={handleDeleted} onBack={() => setDeleting(null)} />}
    </PageLayout>
  )
}
