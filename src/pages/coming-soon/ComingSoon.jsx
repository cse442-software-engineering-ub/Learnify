import { Link } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'

function ComingSoon() {
  return (
    <PageLayout mainClassName="flex items-center justify-center">
      <section aria-labelledby="coming-soon-heading" className="w-full max-w-[520px] rounded-[10px] border border-[#ddd8fa] bg-[#f7f5ff] p-card text-center">
        <h1 id="coming-soon-heading" className="m-0 text-page font-bold">Coming Soon</h1>
        <p className="mt-content text-body leading-relaxed text-[#666]">This feature is not available yet.</p>
        <Link to="/home" className="mt-section inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">
          Back to Home
        </Link>
      </section>
    </PageLayout>
  )
}

export default ComingSoon
