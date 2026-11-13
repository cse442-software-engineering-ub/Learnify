import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getFlashcardSets } from './flashcard-list-api'

const DESCRIPTION_LIMIT = 50

function truncateDescription(text) {
  if (text.length <= DESCRIPTION_LIMIT) return text
  return `${text.slice(0, DESCRIPTION_LIMIT).trimEnd()}...`
}

function formatCreatedAt(value) {
  if (typeof value !== 'string' || !value) return ''
  // Backend sends "YYYY-MM-DD HH:MM:SS"; add the "T" so every browser parses it.
  const date = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

function FlashcardList() {
  const expireSession = useAuth()?.expireSession
  const location = useLocation()
  const navigate = useNavigate()
  const [successMessage] = useState(() => location.state?.flashcardSuccess || '')

  useEffect(() => {
    if (location.state?.flashcardSuccess) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])
  const [flashcardSets, setFlashcardSets] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadFlashcardSets() {
      setIsLoading(true)
      setError('')

      try {
        const sets = await getFlashcardSets(controller.signal)

        if (!controller.signal.aborted) {
          setFlashcardSets(sets)
        }
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }

          setError(err.message || 'Failed to load flashcard sets.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadFlashcardSets()

    return () => controller.abort()
  }, [expireSession])

  return (
    <PageLayout>
      <div className="mx-auto max-w-[900px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-page font-bold">Your flashcard sets</h1>

          <Link
            to="/flashcards/create"
            className="rounded-md bg-[#6246c5] px-5 py-3 font-semibold text-white no-underline hover:bg-[#5037ad]"
          >
            Create Flashcard Set
          </Link>
        </div>

        {successMessage && (
          <p role="status" className="mb-4 rounded-md border border-green-300 bg-green-50 p-4 text-green-800">
            {successMessage}
          </p>
        )}

        {isLoading && (
          <p role="status">Loading flashcard sets...</p>
        )}

        {error && (
          <p role="alert" className="mb-4 text-red-700">
            {error}
          </p>
        )}

        {!isLoading && !error && flashcardSets.length === 0 && (
          <div className="rounded-lg border border-[#ddd] bg-white p-6">
            <p>You haven't created any flashcard sets yet.</p>
          </div>
        )}

        {!isLoading && !error && flashcardSets.length > 0 && (
          <div className="grid gap-4">
            {flashcardSets.map((set) => (
              <Link
                key={set.set_id}
                to={`/flashcards/${encodeURIComponent(set.set_id)}`}
                className="block min-w-0 rounded-lg border border-[#ddd] bg-white p-5 text-inherit no-underline transition-colors hover:border-[#6246c5] hover:bg-[#faf9ff] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40"
              >
                <h2 className="text-section font-semibold wrap-break-word">
                  {set.title}
                </h2>

                {set.description && (
                  <p className="mt-2 text-[#666] wrap-break-word" title={set.description}>
                    {truncateDescription(set.description)}
                  </p>
                )}

                {formatCreatedAt(set.created_at) && (
                  <p className="mt-2 text-sm text-[#888]">
                    Created{' '}
                    <time dateTime={set.created_at.replace(' ', 'T')}>
                      {formatCreatedAt(set.created_at)}
                    </time>
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}

export default FlashcardList
