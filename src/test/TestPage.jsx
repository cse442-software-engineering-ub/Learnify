import { Link } from 'react-router-dom'

function TestPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-5 bg-white px-6 text-center text-[#111]">
      <h1 className="m-0 text-3xl font-bold">Hello world</h1>
      <Link
        to="/home"
        className="rounded-[6px] bg-[#6246c5] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
      >
        Go to Home
      </Link>
      <Link
        to="/test2"
        className="rounded-[6px] bg-[#6246c5] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]"
      >
        Go to Second Test
      </Link>
    </main>
  )
}

export default TestPage
