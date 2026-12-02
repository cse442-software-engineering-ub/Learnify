import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { backButtonClass } from '../../components/navigation/backButtonStyle'
import { useAuth } from '../../AuthContext'
import { createFlashcardSet } from './flashcard-create-api'
import {
  CARD_LIMIT_HINT_ID,
  CardCountStatus,
  CardFields,
  CardLimitHint,
  FieldFooter,
  LIMITS,
  MAX_CARDS,
  inputClass,
  labelClass,
  outlineButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from './flashcard-form-ui'

const VALIDATION_MESSAGE = 'Fix the highlighted fields before creating the flashcard set.'

function emptyCard() {
  return { id: crypto.randomUUID(), question: '', answer: '' }
}

function validate(title, cards) {
  const errors = {}

  if (!title.trim()) {
    errors.title = 'Title is required.'
  }

  if (cards.length === 0) {
    errors.cards = 'At least one completed flashcard is required.'
  }

  cards.forEach((card, index) => {
    if (!card.question.trim()) {
      errors[`cards.${index}.question`] = 'Enter a question.'
    }
    if (!card.answer.trim()) {
      errors[`cards.${index}.answer`] = 'Enter an answer.'
    }
  })

  return errors
}

export default function CreateFlashcardSet() {
  const navigate = useNavigate()
  const auth = useAuth()
  const pendingRef = useRef(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [cards, setCards] = useState([emptyCard()])
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [serverErrors, setServerErrors] = useState({})

  const errors = attempted
    ? { ...validate(title, cards), ...serverErrors }
    : {}

  const atCardLimit = cards.length >= MAX_CARDS

  // Stable callbacks (setters only) so memoized CardFields can skip re-renders.
  const clearRequestErrors = useCallback(() => {
    setRequestError('')
    setServerErrors((current) => (Object.keys(current).length === 0 ? current : {}))
  }, [])

  const updateCard = useCallback((id, field, value) => {
    setCards((current) => current.map((card) =>
      card.id === id ? { ...card, [field]: value } : card
    ))
    clearRequestErrors()
  }, [clearRequestErrors])

  function addCard() {
    if (atCardLimit) return
    setCards((current) => (current.length >= MAX_CARDS ? current : [...current, emptyCard()]))
    clearRequestErrors()
  }

  const removeCard = useCallback((id) => {
    setCards((current) => current.filter((card) => card.id !== id))
    clearRequestErrors()
  }, [clearRequestErrors])

  async function handleSubmit(event) {
    event.preventDefault()
    if (pendingRef.current) return

    setAttempted(true)
    clearRequestErrors()

    const validationErrors = validate(title, cards)
    if (Object.keys(validationErrors).length > 0) {
      setRequestError(VALIDATION_MESSAGE)
      return
    }

    pendingRef.current = true
    setSubmitting(true)

    try {
      const result = await createFlashcardSet({
        title: title.trim(),
        description: description.trim(),
        cards: cards.map((card) => ({
          question: card.question.trim(),
          answer: card.answer.trim(),
        })),
      })

      navigate('/flashcards', {
        replace: true,
        state: {
          flashcardSuccess: result.message || 'Flashcard set created successfully.',
        },
      })
    } catch (error) {
      if (error.status === 401) {
        auth?.expireSession()
        return
      }
      setServerErrors(error.errors || {})
      setRequestError(error.message || 'Unable to create flashcard set.')
    } finally {
      pendingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[900px]">
        <Link to="/flashcards" className={backButtonClass}>
          <span aria-hidden="true">←</span>
          Back to flashcards
        </Link>

        <h1 className="my-6 text-page font-bold">Create flashcard set</h1>

        <form onSubmit={handleSubmit} noValidate>
          {requestError && (
            <p role="alert" className="mb-5 rounded-md border border-red-300 bg-red-50 p-4 text-red-700">
              {requestError}
            </p>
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
              aria-describedby="flashcard-description-count"
              placeholder="Enter a description"
            />
            <FieldFooter id="flashcard-description-count" error={errors.description} length={description.length} limit={LIMITS.description} />
          </div>

          <CardLimitHint />

          {cards.map((card, index) => (
            <CardFields
              key={card.id}
              cardKey={card.id}
              index={index}
              question={card.question}
              answer={card.answer}
              questionError={errors[`cards.${index}.question`]}
              answerError={errors[`cards.${index}.answer`]}
              submitting={submitting}
              isOnlyCard={cards.length === 1}
              onChange={updateCard}
              onRemove={removeCard}
            />
          ))}

          {errors.cards && <p className="mb-4 text-red-700">{errors.cards}</p>}

          <CardCountStatus count={cards.length} />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={addCard}
              disabled={submitting || atCardLimit}
              aria-describedby={CARD_LIMIT_HINT_ID}
              className={outlineButtonClass}
            >
              <span aria-hidden="true">+</span>
              Add Card
            </button>

            <button
              type="submit"
              disabled={submitting}
              className={primaryButtonClass}
            >
              {submitting ? 'Creating...' : 'Create Flashcard Set'}
            </button>
          </div>
        </form>
      </div>
    </PageLayout>
  )
}
