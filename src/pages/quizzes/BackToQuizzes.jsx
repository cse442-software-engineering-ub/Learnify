import { Link } from 'react-router-dom'
import { backButtonClass } from '../../components/navigation/backButtonStyle'


export default function BackToQuizzes({ onClick, disabled = false }) {
  const content = <><span aria-hidden="true">←</span>Back to quizzes</>

  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} className={`${backButtonClass} cursor-pointer`}>{content}</button>
  ) : (
    <Link to="/quizzes" className={backButtonClass}>{content}</Link>
  )
}
