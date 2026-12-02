import UserText from '../../components/UserText'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import FlashcardShareDialog from './FlashcardShareDialog'
import { getFlashcardSets } from './flashcard-list-api'
import DeleteFlashcardSetDialog from './DeleteFlashcardSetDialog'
import { DELETE_SUCCESS_MESSAGE } from './flashcard-delete-api'

// Same size, shape and font as the Quizzes page action buttons.
const actionButtonClass = 'inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#d3cbea] bg-white px-control-x py-control-y text-label leading-snug font-semibold text-[#6246c5] no-underline transition-colors hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'

function PencilIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
}

function ShareIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5" /></svg>
}

const deleteButtonClass = 'inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-[#f1c4c4] bg-white px-control-x py-control-y text-label leading-snug font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700'

function TrashIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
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
  const [successMessage, setSuccessMessage] = useState(() => location.state?.flashcardSuccess || '')

  useEffect(() => {
    if (location.state?.flashcardSuccess) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])
  const [flashcardSets, setFlashcardSets] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [sharingSet, setSharingSet] = useState(null)
  const [deletingSet, setDeletingSet] = useState(null)

  function handleDeleted(deletedSet) {
    setFlashcardSets((sets) => sets.filter((set) => set.set_id !== deletedSet.set_id))
    setDeletingSet(null)
    setSuccessMessage(DELETE_SUCCESS_MESSAGE)
  }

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
              <article
                key={set.set_id}
                className="min-w-0 rounded-lg border border-[#ddd] bg-white transition-colors hover:border-[#6246c5] hover:bg-[#faf9ff]"
              >
                <Link
                  to={`/flashcards/${encodeURIComponent(set.set_id)}`}
                  className="block rounded-t-lg p-5 text-inherit no-underline focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40"
                >
                  <h2 className="text-section font-semibold wrap-anywhere">
                    <UserText>{set.title}</UserText>
                  </h2>

                  {set.description && (
                    <p className="mt-2 text-[#666] wrap-anywhere">
                      <UserText>{set.description}</UserText>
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
                <div className="flex flex-wrap gap-3 px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => setSharingSet(set)}
                    aria-label={`Share ${set.title}`}
                    aria-haspopup="dialog"
                    className={actionButtonClass}
                  >
                    <ShareIcon />
                    Share
                  </button>
                  <Link
                    to={`/flashcards/${encodeURIComponent(set.set_id)}/edit`}
                    aria-label={`Edit ${set.title}`}
                    className={actionButtonClass}
                  >
                    <PencilIcon />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMessage('')
                      setDeletingSet(set)
                    }}
                    aria-label={`Delete ${set.title}`}
                    aria-haspopup="dialog"
                    className={deleteButtonClass}
                  >
                    <TrashIcon />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      {sharingSet && <FlashcardShareDialog set={sharingSet} onClose={() => setSharingSet(null)} />}
      {deletingSet && (
        <DeleteFlashcardSetDialog
          set={deletingSet}
          onCancel={() => setDeletingSet(null)}
          onDeleted={handleDeleted}
        />
      )}
    </PageLayout>
  )
}

export default FlashcardList
