import UserText from '../../../components/UserText'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { backButtonClass } from '../../../components/navigation/backButtonStyle'
import { toPositiveId } from '../taking/take-quiz-api'
import QuizResultBreakdown, { ScoreSummary } from './QuizResultBreakdown'
import { formatHistoryDate, loadQuizHistory } from './quiz-history-api'
import { loadQuizResult } from './quiz-results'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-2 rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad]`
const secondaryButtonClass = `${buttonClass} border border-[#d3cbea] bg-white text-[#6246c5] hover:bg-[#eeeaff]`

// The breakdown is saved in this browser when the quiz is submitted; the score always comes from quiz_history.php.
export default function QuizResultDetails() {
  const { quizId: rawQuizId } = useParams()
  const quizId = toPositiveId(rawQuizId)
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const userId = auth?.user?.user_id
  const [state, setState] = useState({ entry: null, error: quizId === null ? 'This quiz result link is invalid.' : '', isLoading: quizId !== null })
  const [reloadVersion, setReloadVersion] = useState(0)

  useEffect(() => {
    if (quizId === null) return undefined
    const controller = new AbortController()
    setState({ entry: null, error: '', isLoading: true })
    loadQuizHistory({ signal: controller.signal })
      .then(({ attempts }) => {
        const entry = attempts.find((attempt) => attempt.quizId === quizId) ?? null
        setState({ entry, error: entry ? '' : 'No completed attempt was found for this quiz.', isLoading: false })
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setState({ entry: null, error: error?.message || 'Unable to load this quiz result.', isLoading: false })
      })
    return () => controller.abort()
  }, [quizId, reloadVersion, expireSession])

  const saved = quizId === null ? null : loadQuizResult(userId, quizId)
  const entry = state.entry
  // A different saved score means the latest attempt was taken in another browser.
  const breakdown = saved && entry && saved.score === entry.score && saved.total === entry.total ? saved : null
  const date = formatHistoryDate(breakdown?.submittedAt ?? entry?.submittedAt)

  return (
    <PageLayout>
      <div className="mb-content">
        <Link to="/quiz-history" className={backButtonClass}><span aria-hidden="true">←</span>Back to quiz history</Link>
      </div>

      {state.isLoading ? (
        <p role="status" className="m-0 text-secondary text-[#333]">Loading quiz result…</p>
      ) : !entry ? (
        <div role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
          <p className="m-0 font-semibold">{state.error}</p>
          {quizId !== null && <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`${primaryButtonClass} mt-3`}>Try again</button>}
        </div>
      ) : (
        <>
          <p className="m-0 text-secondary leading-snug font-bold tracking-wide text-[#6246c5] uppercase">Quiz result</p>
          <h1 className="m-0 mt-3 text-page leading-tight font-bold tracking-normal wrap-anywhere text-[#111]"><UserText>{entry.title}</UserText></h1>
          <p className="m-0 mt-2 text-secondary leading-snug text-[#555]">
            Quiz ID: {entry.quizId}{date && <> · Taken {date}</>}
          </p>

          <div className="mt-section">
            <ScoreSummary score={entry.score} total={entry.total} />
          </div>

          {breakdown ? (
            <QuizResultBreakdown result={breakdown} />
          ) : (
            <p className="m-0 mt-section rounded-[8px] border border-[#ddd] bg-[#f6f7f9] p-card text-body leading-relaxed text-[#333]">
              The question-by-question breakdown is saved in the browser you used to take this quiz, so it isn't available here. Retake the quiz to see a breakdown in this browser.
            </p>
          )}

          <div className="mt-section flex flex-wrap justify-end gap-3">
            <Link to={`/take-quiz/${entry.quizId}`} aria-label={`Retake ${entry.title}`} className={secondaryButtonClass}>Retake quiz</Link>
          </div>
        </>
      )}
    </PageLayout>
  )
}
