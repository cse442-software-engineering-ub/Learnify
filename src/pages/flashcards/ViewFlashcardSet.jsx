import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { backButtonClass } from '../../components/navigation/backButtonStyle'
import { useAuth } from '../../AuthContext'
import { getFlashcardSet } from './flashcard-set-api'
import FlashcardShareDialog from './FlashcardShareDialog'
import DeleteFlashcardSetDialog from './DeleteFlashcardSetDialog'
import { DELETE_SUCCESS_MESSAGE } from './flashcard-delete-api'
import UserText from '../../components/UserText'

const SUCCESS_TOAST_MS = 10000

const navButtonClass =
  'rounded-md border border-[#ccc] bg-white px-4 py-2 font-semibold text-[#111] hover:bg-[#f3f0ff] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white'

function FlashcardReviewer({ cards, index, isFlipped, onFlip, onPrevious, onNext, focused }) {
  const card = cards[index]
  const sideLabel = isFlipped ? 'Answer' : 'Question'
  const text = isFlipped ? card.answer : card.question

  return (
    <div className={focused ? 'flex min-h-0 flex-col' : ''}>
      <button
        type="button"
        onClick={onFlip}
        aria-label={`Flashcard ${index + 1} of ${cards.length}, showing ${sideLabel.toLowerCase()}. Click to flip.`}
        className={[
          'flex w-full min-w-0 flex-col rounded-xl border-2 p-6 text-center shadow-sm transition-colors',
          'focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40',
          isFlipped
            ? 'border-[#ddd] bg-white text-[#111] hover:border-[#6246c5]'
            : 'border-[#6246c5] bg-[#6246c5] text-white hover:bg-[#5037ad]',
          focused ? 'h-[min(65vh,520px)] min-h-[240px]' : 'min-h-[220px] sm:min-h-[260px]',
        ].join(' ')}
      >
        <span
          className={[
            'text-sm font-semibold uppercase tracking-wide',
            isFlipped ? 'text-[#6246c5]' : 'text-white/80',
          ].join(' ')}
        >
          {sideLabel}
        </span>
        <span className="flex w-full min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto py-4">
          <span
            className={[
              'min-w-0 max-w-full whitespace-pre-wrap wrap-anywhere',
              focused ? 'text-xl sm:text-3xl' : 'text-xl sm:text-2xl',
            ].join(' ')}
          >
            <UserText>{text}</UserText>
          </span>
        </span>
        <span className={['text-sm', isFlipped ? 'text-[#666]' : 'text-white/80'].join(' ')}>
          Click card to flip
        </span>
      </button>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <button
          type="button"
          onClick={onPrevious}
          disabled={index === 0}
          className={`${navButtonClass} justify-self-start`}
        >
          Previous
        </button>
        <span className="text-center font-semibold text-[#333]" aria-live="polite">
          {index + 1} of {cards.length}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={index === cards.length - 1}
          className={`${navButtonClass} justify-self-end`}
        >
          Next
        </button>
      </div>
    </div>
  )
}

function ViewFlashcardSet() {
  const { setId } = useParams()
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const currentUserId = auth?.user?.user_id
  const location = useLocation()
  const navigate = useNavigate()
  const [successMessage, setSuccessMessage] = useState(() =>
    typeof location.state?.flashcardSuccess === 'string' ? location.state.flashcardSuccess : ''
  )

  const [flashcardSet, setFlashcardSet] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [isSharing, setIsSharing] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadFlashcardSet() {
      setIsLoading(true)
      setFlashcardSet(null)
      setError('')
      setCurrentIndex(0)
      setIsFlipped(false)
      setIsFocused(false)

      if (!/^[1-9]\d*$/.test(setId || '')) {
        setError('Invalid flashcard set ID.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getFlashcardSet(setId, controller.signal)

        if (!controller.signal.aborted) {
          setFlashcardSet(data)
        }
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }

          setError(err.message || 'Failed to load flashcard set.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadFlashcardSet()

    return () => controller.abort()
  }, [setId, expireSession])

  // Clear the passed message from history so a refresh doesn't show it again.
  useEffect(() => {
    if (location.state?.flashcardSuccess) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!successMessage) return undefined
    const timer = window.setTimeout(() => setSuccessMessage(''), SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [successMessage])

  const cards = flashcardSet?.cards ?? []
  const hasCards = cards.length > 0
  // Ownership is decided by user ID, never by username.
  const isOwner =
    flashcardSet !== null &&
    Number.isSafeInteger(currentUserId) &&
    currentUserId === flashcardSet.author_id

  // Escape exits focused review; the page also stops scrolling behind the overlay.
  useEffect(() => {
    if (!isFocused) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') setIsFocused(false)
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFocused])

  function goToPrevious() {
    setCurrentIndex((index) => Math.max(0, index - 1))
    setIsFlipped(false)
  }

  function goToNext() {
    setCurrentIndex((index) => Math.min(cards.length - 1, index + 1))
    setIsFlipped(false)
  }

  const reviewerProps = {
    cards,
    index: currentIndex,
    isFlipped,
    onFlip: () => setIsFlipped((flipped) => !flipped),
    onPrevious: goToPrevious,
    onNext: goToNext,
  }

  if (isFocused && flashcardSet && hasCards) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Focused review: ${flashcardSet.title}`}
        className="fixed inset-0 z-50 flex flex-col bg-[#f7f7fb] px-4 py-4 sm:px-8 sm:py-6"
      >
        <div className="mx-auto mb-4 flex w-full max-w-[960px] items-center justify-between gap-3">
          <div className="min-w-0 text-left">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-[#6246c5]">
              Focused review
            </p>
            <h1 className="m-0 line-clamp-2 text-xl font-bold leading-tight text-[#111] wrap-anywhere sm:text-2xl">
              <UserText>{flashcardSet.title}</UserText>
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setIsFocused(false)}
            className="shrink-0 rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white hover:bg-[#5037ad]"
          >
            Exit review
          </button>
        </div>

        <div className="mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col justify-center">
          <FlashcardReviewer {...reviewerProps} focused />
        </div>
      </div>
    )
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[960px]">
        <Link
          to="/flashcards"
          className={backButtonClass}
        >
          <span aria-hidden="true">←</span>
          Back to flashcards
        </Link>

        {isLoading && (
          <p role="status" className="mt-6">Loading flashcard set...</p>
        )}

        {error && (
          <p role="alert" className="mt-6 rounded-md border border-red-300 bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {!isLoading && flashcardSet && (
          <>
            <div className="mt-6 mb-6 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-[1_1_100%] sm:flex-1">
                <h1 className="text-page font-bold wrap-anywhere"><UserText>{flashcardSet.title}</UserText></h1>
                {flashcardSet.author_username && (
                  <p className="mt-1 text-secondary text-[#666] wrap-anywhere">
                    Created by <span className="font-semibold text-[#333]"><UserText>{flashcardSet.author_username}</UserText></span>
                  </p>
                )}
                {flashcardSet.description && (
                  <p className="mt-2 text-[#666] wrap-anywhere"><UserText>{flashcardSet.description}</UserText></p>
                )}
              </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setIsSharing(true)}
                    className="cursor-pointer rounded-md border border-[#6246c5] bg-white px-5 py-3 font-semibold text-[#6246c5] hover:bg-[#f3f0ff] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40"
                  >
                    Share
                  </button>
                  {isOwner && (
                    <Link
                      to={`/flashcards/${encodeURIComponent(setId)}/edit`}
                      className="inline-flex items-center rounded-md border border-[#6246c5] bg-white px-5 py-3 font-semibold text-[#6246c5] no-underline hover:bg-[#f3f0ff] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40"
                    >
                      Edit
                    </Link>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setSuccessMessage('')
                        setIsDeleting(true)
                      }}
                      className="cursor-pointer rounded-md border border-red-700 bg-white px-5 py-3 font-semibold text-red-700 hover:bg-red-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-700/30"
                    >
                      Delete
                    </button>
                  )}
                  {hasCards && (
                    <button
                      type="button"
                      onClick={() => setIsFocused(true)}
                      className="cursor-pointer rounded-md bg-[#6246c5] px-5 py-3 font-semibold text-white hover:bg-[#5037ad]"
                    >
                      Focus review
                    </button>
                  )}
                </div>
            </div>

            <section className="mb-8" aria-label="Flashcard reviewer">
              {hasCards ? (
                <FlashcardReviewer {...reviewerProps} />
              ) : (
                <div className="rounded-lg border border-[#ddd] bg-white p-6">
                  <p>No flashcards available.</p>
                </div>
              )}
            </section>

            <section aria-labelledby="card-list-heading">
              <h2 id="card-list-heading" className="mb-4 text-section font-semibold">
                Cards in this set ({cards.length})
              </h2>

              {hasCards && (
                <ol className="grid gap-3">
                  {cards.map((card) => (
                    <li
                      key={card.card_id}
                      className="grid gap-3 rounded-lg border border-[#ddd] bg-white p-4 sm:grid-cols-2 sm:gap-6"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6246c5] sm:hidden">
                          Question
                        </p>
                        <p className="whitespace-pre-wrap wrap-anywhere font-semibold text-[#111]">
                          <UserText>{card.question}</UserText>
                        </p>
                      </div>
                      <div className="min-w-0 border-t border-[#eee] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#6246c5] sm:hidden">
                          Answer
                        </p>
                        <p className="whitespace-pre-wrap wrap-anywhere text-[#333]">
                          <UserText>{card.answer}</UserText>
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        )}
      </div>

      {successMessage && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(var(--bottom-nav-height,9rem)+0.75rem)] z-30 mx-auto flex max-w-[480px] items-center justify-between gap-3 rounded-lg border border-green-300 bg-green-50 py-3 pr-2 pl-4 text-green-800 shadow-lg min-[701px]:bottom-6"
        >
          <p className="m-0 font-semibold">{successMessage}</p>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss notification"
            className="inline-flex size-[36px] shrink-0 items-center justify-center rounded-md text-xl leading-none text-green-800 hover:bg-green-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-green-700/30"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      {isSharing && flashcardSet && (
        <FlashcardShareDialog set={flashcardSet} onClose={() => setIsSharing(false)} />
      )}

      {isDeleting && flashcardSet && (
        <DeleteFlashcardSetDialog
          set={flashcardSet}
          onCancel={() => setIsDeleting(false)}
          onDeleted={() =>
            navigate('/flashcards', { state: { flashcardSuccess: DELETE_SUCCESS_MESSAGE } })
          }
        />
      )}
    </PageLayout>
  )
}

export default ViewFlashcardSet
