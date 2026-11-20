import UserText from '../../../components/UserText'
import { isQuestionCorrect, scorePercent } from './quiz-results'

const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const tagClass = 'inline-flex shrink-0 items-center rounded-[4px] px-1.5 py-0.5 text-secondary leading-snug font-semibold'

function CheckIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
}

function CrossIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
}

// "Score: 1 / 2 (50%)" heading shared by the submitted-quiz page and the history breakdown page.
export function ScoreSummary({ score, total }) {
  return (
    <section aria-labelledby="quiz-score-heading" className={`${cardClass} text-center`}>
      <h2 id="quiz-score-heading" className="m-0 text-page leading-tight font-bold tracking-normal text-[#6246c5]">
        Score: {score} / {total} ({scorePercent(score, total)}%)
      </h2>
      <p className="m-0 mt-3 text-body leading-relaxed text-[#333]">
        You answered {score} of {total} {total === 1 ? 'question' : 'questions'} correctly.
      </p>
    </section>
  )
}

function ChoiceRow({ choice, selected, showAsAnswer }) {
  // Only the chosen answer and, after a wrong answer, the right one get a color and labels.
  const state = selected ? (choice.isCorrect ? 'correct' : 'incorrect') : showAsAnswer ? 'correct' : null
  const stateClass = state === 'correct'
    ? 'correct border-[#4caf7a] bg-[#e9f8ef] text-[#14532d]'
    : state === 'incorrect'
      ? 'incorrect border-red-300 bg-red-50 text-red-900'
      : 'border-[#ddd] bg-white text-[#111]'

  return (
    <li data-result={state ?? undefined} className={`flex min-h-[44px] min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-[6px] border px-control-x py-control-y text-body leading-snug ${stateClass}`}>
      <span className={`flex size-[20px] shrink-0 items-center justify-center ${state === 'correct' ? 'text-[#15803d]' : 'text-red-700'}`}>
        {state === 'correct' && <CheckIcon />}
        {state === 'incorrect' && <CrossIcon />}
      </span>
      <span className="min-w-0 flex-1 wrap-anywhere"><UserText>{choice.body}</UserText></span>
      {selected && <span className={`${tagClass} bg-white/70 text-[#333] ring-1 ring-current/25`}>Your answer</span>}
      {state === 'correct' && selected && <span className={`${tagClass} bg-[#166534] text-white`}>Correct</span>}
      {state === 'incorrect' && <span className={`${tagClass} bg-red-700 text-white`}>Incorrect</span>}
      {state === 'correct' && !selected && <span className={`${tagClass} bg-[#166534] text-white`}>Correct answer</span>}
    </li>
  )
}

function QuestionResult({ question, number }) {
  const correct = isQuestionCorrect(question)
  const answered = question.selectedAnswerId !== null && question.choices.some((choice) => choice.id === question.selectedAnswerId)
  const headingId = `result-question-${question.id}`

  return (
    <li>
      <section aria-labelledby={headingId} className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#333] pb-content">
          <h3 id={headingId} className="m-0 text-section leading-snug font-semibold tracking-normal text-[#111]">Question {number}</h3>
          <span className={`${tagClass} ${correct ? 'bg-[#dcfce7] text-[#166534]' : 'bg-red-100 text-red-800'}`}>{correct ? 'Correct' : 'Incorrect'}</span>
        </div>
        <p className="m-0 mt-content text-body leading-relaxed font-semibold wrap-anywhere text-[#111]"><UserText>{question.body}</UserText></p>
        {!answered && <p className="m-0 mt-2 text-secondary leading-snug font-semibold text-red-700">No answer</p>}
        <ul aria-label={`Answer choices for question ${number}`} className="m-0 mt-content grid list-none gap-2 p-0">
          {question.choices.map((choice) => (
            <ChoiceRow key={choice.id} choice={choice} selected={choice.id === question.selectedAnswerId} showAsAnswer={!correct && choice.isCorrect} />
          ))}
        </ul>
      </section>
    </li>
  )
}

export default function QuizResultBreakdown({ result }) {
  return (
    <section aria-labelledby="quiz-breakdown-heading" className="mt-section">
      <h2 id="quiz-breakdown-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-[#111]">Question breakdown</h2>
      {result.questions.length === 0 ? (
        <p className="m-0 mt-content text-body text-[#333]">This quiz had no questions.</p>
      ) : (
        <ol className="m-0 mt-content grid list-none gap-content p-0">
          {result.questions.map((question, index) => <QuestionResult key={question.id} question={question} number={index + 1} />)}
        </ol>
      )}
    </section>
  )
}
