import { Link } from 'react-router-dom'
import Navbar from '../components/layout/navbar/Navbar'

const linkClassName = 'rounded-[6px] bg-[#6246c5] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'

function TestPage2() {
  return (
    <div className="flex min-h-svh flex-col bg-white text-[#111]">
      <Navbar />
      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <h1 className="m-0 text-3xl font-bold">Test Page 2</h1>
        <nav aria-label="Test page navigation" className="flex flex-wrap justify-center gap-3">
          <Link to="/home" className={linkClassName}>Go to Home</Link>
          <Link to="/test" className={linkClassName}>Go to First Test</Link>
        </nav>
      </main>
    </div>
  )
}

export default TestPage2
