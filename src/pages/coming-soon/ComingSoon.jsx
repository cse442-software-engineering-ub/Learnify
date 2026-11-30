import { Link } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { backButtonClass } from '../../components/navigation/backButtonStyle'

function ComingSoon() {
  return (
    <PageLayout mainClassName="flex items-center justify-center">
      <section aria-labelledby="coming-soon-heading" className="w-full max-w-[520px] rounded-[10px] border border-[#ddd8fa] bg-[#f7f5ff] p-card text-center">
        <h1 id="coming-soon-heading" className="m-0 text-page font-bold">Coming Soon</h1>
        <p className="mt-content text-body leading-relaxed text-[#666]">This feature is not available yet.</p>
        <Link to="/home" className={`mt-section ${backButtonClass}`}>
          <span aria-hidden="true">←</span>Back to Home
        </Link>
      </section>
    </PageLayout>
  )
}

export default ComingSoon
