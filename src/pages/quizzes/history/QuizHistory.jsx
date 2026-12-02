import UserText from '../../../components/UserText'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import BackToQuizzes from '../BackToQuizzes'
import { formatHistoryDate, loadQuizHistory } from './quiz-history-api'
import { loadQuizResult, scorePercent } from './quiz-results'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad]`
const secondaryButtonClass = `${buttonClass} border border-[#d3cbea] bg-white text-[#6246c5] hover:bg-[#eeeaff]`

export default function QuizHistory() {
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const userId = auth?.user?.user_id
  const [state, setState] = useState({ attempts: [], rejected: 0, error: '', isLoading: true })
  const [reloadVersion, setReloadVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState((current) => ({ ...current, error: '', isLoading: true }))
    loadQuizHistory({ signal: controller.signal })
      .then(({ attempts, rejected }) => setState({ attempts, rejected, error: '', isLoading: false }))
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setState({ attempts: [], rejected: 0, error: error?.message || 'Unable to load your quiz history.', isLoading: false })
      })
    return () => controller.abort()
  }, [reloadVersion, expireSession])

  return (
    <PageLayout>
      <div className="mb-content"><BackToQuizzes /></div>
      <div className="mb-section flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-page leading-tight font-bold tracking-normal text-[#111]">Quiz history</h1>
          <p className="m-0 mt-3 text-body leading-snug text-[#555]">Quizzes you have completed. Open one to see which answers you got right and wrong.</p>
        </div>
      </div>

      {state.isLoading ? (
        <p role="status" className="m-0 text-secondary text-[#333]">Loading quiz history…</p>
      ) : state.error ? (
        <div role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
          <p className="m-0 font-semibold">{state.error}</p>
          <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`${primaryButtonClass} mt-3`}>Try again</button>
        </div>
      ) : (
        <>
          {state.attempts.length === 0 ? (
            <p className="m-0 rounded-[8px] border border-[#ddd] p-card text-center text-body leading-relaxed text-[#333]">You have not taken any quizzes yet.</p>
          ) : (
            <ul aria-label="Completed quizzes" className="m-0 grid list-none gap-content p-0">
              {state.attempts.map((attempt) => {
                const percent = scorePercent(attempt.score, attempt.total)
                // quiz_history.php dates are quiz creation times, so the saved attempt date is preferred.
                const saved = loadQuizResult(userId, attempt.quizId)
                const takenAt = saved && saved.score === attempt.score && saved.total === attempt.total ? saved.submittedAt : attempt.submittedAt
                const date = formatHistoryDate(takenAt)
                const resultPath = `/quiz-history/${attempt.quizId}`
                return (
                  <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-content rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]">
                    <div className="min-w-0 flex-[1_1_200px]">
                      <h2 className="m-0 text-body leading-snug font-semibold tracking-normal wrap-anywhere text-[#111]">
                        <Link to={resultPath} className={`rounded-sm text-inherit no-underline hover:text-[#6246c5] hover:underline ${focusClass}`}><UserText>{attempt.title}</UserText></Link>
                      </h2>
                      <p className="m-0 mt-1 text-secondary leading-snug text-[#555]">Quiz ID: {attempt.quizId}</p>
                      {date && <p className="m-0 mt-1 text-secondary leading-snug text-[#555]">{date}</p>}
                    </div>
                    <p className="m-0 text-right">
                      <span className="block text-section leading-none font-bold text-[#6246c5]">Score: {attempt.score} / {attempt.total}</span>
                      <span className="mt-1 block text-secondary leading-snug text-[#555]">{percent}% correct</span>
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Link to={resultPath} aria-label={`View results for ${attempt.title}`} className={primaryButtonClass}>View results</Link>
                      <Link to={`/take-quiz/${attempt.quizId}`} aria-label={`Retake ${attempt.title}`} className={secondaryButtonClass}>Retake</Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {state.rejected > 0 && (
            <p role="alert" className="m-0 mt-3 text-secondary leading-relaxed text-red-700">
              {state.rejected} {state.rejected === 1 ? 'entry' : 'entries'} could not be displayed.
            </p>
          )}
        </>
      )}
    </PageLayout>
  )
}
