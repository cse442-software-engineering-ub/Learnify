import { Link } from 'react-router-dom'

const buttonClass = 'inline-flex min-h-[44px] min-w-0 max-w-full items-center justify-center gap-2 rounded-[7px] border border-[#d3cbea] bg-white px-control-x py-control-y text-label leading-snug font-semibold text-[#6246c5] no-underline transition-colors hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-white'

export default function BackToQuizzes({ onClick, disabled = false }) {
  const content = <><span aria-hidden="true">←</span>Back to quizzes</>

  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} className={`${buttonClass} cursor-pointer`}>{content}</button>
  ) : (
    <Link to="/quizzes" className={buttonClass}>{content}</Link>
  )
}
