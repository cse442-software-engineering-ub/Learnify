import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getFlashcardSet } from './flashcard-set-api'
import { updateFlashcardSet } from './flashcard-edit-api'
import {
  FieldFooter,
  LIMITS,
  MAX_CARDS,
  TrashIcon,
  dangerButtonClass,
  inputClass,
  labelClass,
  outlineButtonClass,
  primaryButtonClass,
  removeButtonClass,
  secondaryButtonClass,
} from './flashcard-form-ui'

const VALIDATION_MESSAGE = 'Fix the highlighted fields before saving changes.'
const MIN_CARDS_MESSAGE = 'A flashcard set must contain at least one card.'
const SUCCESS_MESSAGE = 'Changes saved successfully.'

// Saved cards keep their card_id; cards added in the editor have card_id null
// and a client-only key that is never sent to the server.
function savedCard(card) {
  return { key: `saved-${card.card_id}`, card_id: card.card_id, question: card.question, answer: card.answer }
}

function newCard() {
  return { key: `new-${crypto.randomUUID()}`, card_id: null, question: '', answer: '' }
}

// Errors are keyed by card.key so they stay attached to the right card after
// other cards are added or removed.
function validate(title, cards) {
  const errors = {}

  if (!title.trim()) {
    errors.title = 'Title is required.'
  }

  cards.forEach((card) => {
    if (!card.question.trim()) {
      errors[`${card.key}.question`] = 'Enter a question.'
    }
    if (!card.answer.trim()) {
      errors[`${card.key}.answer`] = 'Enter an answer.'
    }
  })

  return errors
}

function hasUnsavedChanges(original, title, description, cards) {
  if (title !== original.title || description !== original.description) return true
  if (cards.length !== original.cards.length) return true

  return cards.some((card, index) => {
    const saved = original.cards[index]
    return card.card_id !== saved.card_id || card.question !== saved.question || card.answer !== saved.answer
  })
}

// Diffs the draft against the loaded set: only changed saved cards are
// updated, unsaved cards are added, and saved cards no longer present are deleted.
function buildPayload(original, title, description, cards) {
  const savedById = new Map(original.cards.map((card) => [card.card_id, card]))
  const keptIds = new Set()
  const updatedCards = []
  const updatedKeys = []
  const newCards = []
  const newKeys = []

  cards.forEach((card) => {
    const question = card.question.trim()
    const answer = card.answer.trim()

    if (card.card_id === null) {
      newCards.push({ question, answer })
      newKeys.push(card.key)
      return
    }

    keptIds.add(card.card_id)
    const saved = savedById.get(card.card_id)
    if (question !== saved.question.trim() || answer !== saved.answer.trim()) {
      updatedCards.push({ card_id: card.card_id, question, answer })
      updatedKeys.push(card.key)
    }
  })

  return {
    payload: {
      set_id: original.set_id,
      title: title.trim(),
      description: description.trim() || null,
      updated_cards: updatedCards,
      new_cards: newCards,
      deleted_card_ids: original.cards
        .filter((card) => !keptIds.has(card.card_id))
        .map((card) => card.card_id),
    },
    updatedKeys,
    newKeys,
  }
}

// Maps backend keys such as "updated_cards.0.card_id" back onto the card that
// produced them. Anything that cannot be placed on a field is listed in the banner.
function mapServerErrors(errors, updatedKeys, newKeys) {
  const fieldErrors = {}
  const otherErrors = []

  Object.entries(errors).forEach(([field, message]) => {
    if (typeof message !== 'string') return

    const match = /^(updated_cards|new_cards)\.(\d+)\.(question|answer|card_id)$/.exec(field)
    if (match) {
      const key = (match[1] === 'updated_cards' ? updatedKeys : newKeys)[Number(match[2])]
      if (key) {
        fieldErrors[`${key}.${match[3]}`] = message
        return
      }
    }

    if (field === 'title' || field === 'description' || field === 'cards') {
      fieldErrors[field] = message
      return
    }

    otherErrors.push(message)
  })

  return { fieldErrors, otherErrors }
}

function DiscardChangesDialog({ onKeepEditing, onDiscard }) {
  const dialogRef = useRef(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    dialog.querySelector('[data-initial-focus]')?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="discard-changes-title"
      aria-describedby="discard-changes-description"
      className="m-auto max-h-[calc(100svh_-_32px)] w-[480px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#aaa] bg-white p-6 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        onKeepEditing()
      }}
    >
      <h2 id="discard-changes-title" className="m-0 text-section leading-snug font-bold">
        Discard unsaved changes?
      </h2>
      <p id="discard-changes-description" className="mt-3 leading-relaxed text-[#666]">
        Going back will discard your unsaved changes.
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" data-initial-focus onClick={onKeepEditing} className={secondaryButtonClass}>
          Keep Editing
        </button>
        <button type="button" onClick={onDiscard} className={dangerButtonClass}>
          Discard Changes
        </button>
      </div>
    </dialog>
  )
}

export default function EditFlashcardSet() {
  const { setId } = useParams()
  const navigate = useNavigate()
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const currentUserId = auth?.user?.user_id
  const viewerPath = `/flashcards/${encodeURIComponent(setId ?? '')}`

  const pendingRef = useRef(false)
  const bannerRef = useRef(null)

  const [original, setOriginal] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [cards, setCards] = useState([])
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [serverErrors, setServerErrors] = useState({})
  const [otherServerErrors, setOtherServerErrors] = useState([])
  const [cardsNotice, setCardsNotice] = useState('')
  const [showDiscardDialog, setShowDiscardDialog] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadFlashcardSet() {
      setIsLoading(true)
      setOriginal(null)
      setLoadError('')

      if (!/^[1-9]\d*$/.test(setId || '')) {
        setLoadError('Invalid flashcard set ID.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getFlashcardSet(setId, controller.signal)
        if (controller.signal.aborted) return

        setOriginal(data)
        setTitle(data.title)
        setDescription(data.description)
        setCards(data.cards.map(savedCard))
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }
          setLoadError(err.message || 'Failed to load flashcard set.')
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

  const isDirty = original !== null && hasUnsavedChanges(original, title, description, cards)

  // Browser-level warning for refresh or closing the tab with unsaved edits.
  useEffect(() => {
    if (!isDirty) return undefined

    function handleBeforeUnload(event) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const errors = attempted
    ? { ...validate(title, cards), ...serverErrors }
    : {}
  const cardsMessage = cardsNotice || errors.cards

  function clearRequestErrors() {
    setRequestError('')
    setServerErrors({})
    setOtherServerErrors([])
    setCardsNotice('')
  }

  function showBanner(message) {
    setRequestError(message)
    requestAnimationFrame(() => bannerRef.current?.focus())
  }

  function updateCard(key, field, value) {
    setCards((current) => current.map((card) =>
      card.key === key ? { ...card, [field]: value } : card
    ))
    clearRequestErrors()
  }

  function addCard() {
    if (cards.length >= MAX_CARDS) return
    setCards((current) => [...current, newCard()])
    clearRequestErrors()
  }

  function removeCard(key) {
    if (cards.length <= 1) {
      setCardsNotice(MIN_CARDS_MESSAGE)
      return
    }
    setCards((current) => current.filter((card) => card.key !== key))
    clearRequestErrors()
  }

  function handleBack() {
    if (submitting) return
    if (isDirty) {
      setShowDiscardDialog(true)
      return
    }
    navigate(viewerPath, { replace: true })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current || !original) return

    setAttempted(true)
    clearRequestErrors()

    const validationErrors = validate(title, cards)
    if (Object.keys(validationErrors).length > 0) {
      showBanner(VALIDATION_MESSAGE)
      return
    }

    const { payload, updatedKeys, newKeys } = buildPayload(original, title, description, cards)

    pendingRef.current = true
    setSubmitting(true)

    try {
      const result = await updateFlashcardSet(payload)

      // pendingRef stays set: the editor is leaving and must not submit again.
      navigate(viewerPath, {
        replace: true,
        state: { flashcardSuccess: typeof result?.message === 'string' && result.message ? result.message : SUCCESS_MESSAGE },
      })
    } catch (error) {
      pendingRef.current = false
      setSubmitting(false)

      if (error.status === 401) {
        expireSession?.()
        return
      }

      const { fieldErrors, otherErrors } = mapServerErrors(error.errors || {}, updatedKeys, newKeys)
      setServerErrors(fieldErrors)
      setOtherServerErrors(otherErrors)
      showBanner(
        error instanceof TypeError
          ? 'Unable to save changes. Check your connection and try again.'
          : error.message || 'Unable to save changes.'
      )
    }
  }

  // The GET identifies the author; only that user may see the editor. Wait for
  // the signed-in user to load before deciding, then send anyone else back.
  const userLoaded = Number.isSafeInteger(currentUserId)
  if (original && userLoaded && currentUserId !== original.author_id) {
    return <Navigate to={viewerPath} replace />
  }

  if (isLoading || (original && !userLoaded) || (!original && !loadError)) {
    return (
      <PageLayout>
        <div className="mx-auto max-w-[900px]">
          <p role="status">Loading flashcard set...</p>
        </div>
      </PageLayout>
    )
  }

  if (loadError) {
    const validId = /^[1-9]\d*$/.test(setId || '')
    return (
      <PageLayout>
        <div className="mx-auto max-w-[900px]">
          <Link to={validId ? viewerPath : '/flashcards'} className={secondaryButtonClass}>
            <span aria-hidden="true">←</span>
            {validId ? 'Back to Set' : 'Back to flashcards'}
          </Link>
          <p role="alert" className="mt-6 rounded-md border border-red-300 bg-red-50 p-4 text-red-700">
            {loadError}
          </p>
        </div>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[900px]">
        <button type="button" onClick={handleBack} disabled={submitting} className={secondaryButtonClass}>
          <span aria-hidden="true">←</span>
          Back to Set
        </button>

        <h1 className="my-6 text-page font-bold">Edit Flashcard Set</h1>

        <form onSubmit={handleSubmit} noValidate>
          {requestError && (
            <div
              ref={bannerRef}
              tabIndex={-1}
              role="alert"
              className="mb-5 rounded-md border border-red-300 bg-red-50 p-4 text-red-700 focus:outline-none"
            >
              <p>{requestError}</p>
              {otherServerErrors.length > 0 && (
                <ul className="mt-2 list-disc pl-5">
                  {otherServerErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mb-5 rounded-lg border border-[#ddd] bg-white p-5">
            <label htmlFor="flashcard-title" className={labelClass}>
              Title
            </label>
            <input
              id="flashcard-title"
              className={inputClass}
              value={title}
              maxLength={LIMITS.title}
              onChange={(event) => {
                setTitle(event.target.value)
                clearRequestErrors()
              }}
              aria-invalid={Boolean(errors.title)}
              aria-describedby="flashcard-title-count"
              placeholder="Enter flashcard set title"
            />
            <FieldFooter id="flashcard-title-count" error={errors.title} length={title.length} limit={LIMITS.title} />

            <label htmlFor="flashcard-description" className={`${labelClass} mt-5`}>
              Description (optional)
            </label>
            <textarea
              id="flashcard-description"
              className={inputClass}
              value={description}
              maxLength={LIMITS.description}
              rows={3}
              onChange={(event) => {
                setDescription(event.target.value)
                clearRequestErrors()
              }}
              aria-invalid={Boolean(errors.description)}
              aria-describedby="flashcard-description-count"
              placeholder="Enter a description"
            />
            <FieldFooter id="flashcard-description-count" error={errors.description} length={description.length} limit={LIMITS.description} />
          </div>

          {cards.map((card, index) => {
            const questionError = errors[`${card.key}.question`]
            const answerError = errors[`${card.key}.answer`]
            const cardIdError = errors[`${card.key}.card_id`]

            return (
              <section
                key={card.key}
                aria-label={`Card ${index + 1}`}
                className={`mb-4 rounded-lg border bg-white p-5 ${cardIdError ? 'border-red-700' : 'border-[#ddd]'}`}
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-section font-semibold">Card {index + 1}</h2>
                  <button
                    type="button"
                    onClick={() => removeCard(card.key)}
                    className={removeButtonClass}
                    disabled={submitting}
                    aria-label={`Remove card ${index + 1}`}
                    title={cards.length === 1 ? 'A flashcard set needs at least one card' : `Remove card ${index + 1}`}
                  >
                    <TrashIcon />
                  </button>
                </div>

                {cardIdError && <p className="mb-4 text-red-700">{cardIdError}</p>}

                <label htmlFor={`question-${card.key}`} className={labelClass}>
                  Question
                </label>
                <textarea
                  id={`question-${card.key}`}
                  className={inputClass}
                  value={card.question}
                  maxLength={LIMITS.question}
                  rows={2}
                  onChange={(event) => updateCard(card.key, 'question', event.target.value)}
                  aria-invalid={Boolean(questionError)}
                  aria-describedby={`question-${card.key}-count`}
                  placeholder="Enter a question"
                />
                <FieldFooter
                  id={`question-${card.key}-count`}
                  error={questionError}
                  length={card.question.length}
                  limit={LIMITS.question}
                />

                <label htmlFor={`answer-${card.key}`} className={`${labelClass} mt-5`}>
                  Answer
                </label>
                <textarea
                  id={`answer-${card.key}`}
                  className={inputClass}
                  value={card.answer}
                  maxLength={LIMITS.answer}
                  rows={2}
                  onChange={(event) => updateCard(card.key, 'answer', event.target.value)}
                  aria-invalid={Boolean(answerError)}
                  aria-describedby={`answer-${card.key}-count`}
                  placeholder="Enter an answer"
                />
                <FieldFooter
                  id={`answer-${card.key}-count`}
                  error={answerError}
                  length={card.answer.length}
                  limit={LIMITS.answer}
                />
              </section>
            )
          })}

          {cardsMessage && (
            <p role="alert" className="mb-4 text-red-700">{cardsMessage}</p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={addCard}
              disabled={submitting || cards.length >= MAX_CARDS}
              className={outlineButtonClass}
            >
              <span aria-hidden="true">+</span>
              Add Card
            </button>

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className={primaryButtonClass}
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {showDiscardDialog && (
        <DiscardChangesDialog
          onKeepEditing={() => setShowDiscardDialog(false)}
          onDiscard={() => {
            setShowDiscardDialog(false)
            navigate(viewerPath, { replace: true })
          }}
        />
      )}
    </PageLayout>
  )
}
