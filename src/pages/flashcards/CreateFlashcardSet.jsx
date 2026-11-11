import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { createFlashcardSet } from './flashcard-create-api'

const MAX_CARDS = 200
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

// Shared with ViewFlashcardSet so buttons look and respond the same on both pages.
const focusRing = 'focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40'
const inputClass = `mt-2 block w-full rounded-md border border-[#aaa] bg-white px-3 py-3 text-[#111] transition-colors hover:border-[#6246c5] focus:border-[#6246c5] ${focusRing} aria-invalid:border-red-700 disabled:cursor-not-allowed disabled:bg-[#f5f5f5]`
const labelClass = 'block font-semibold text-[#111]'
const buttonBase = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-semibold no-underline transition-colors ${focusRing} disabled:cursor-not-allowed disabled:opacity-50`
const secondaryButtonClass = `${buttonBase} border border-[#ccc] bg-white px-4 py-2 text-[#111] hover:bg-[#f3f0ff] disabled:hover:bg-white`
const primaryButtonClass = `${buttonBase} bg-[#6246c5] px-5 py-3 text-white hover:bg-[#5037ad] disabled:hover:bg-[#6246c5]`
const outlineButtonClass = `${buttonBase} border border-[#6246c5] bg-white px-5 py-3 text-[#6246c5] hover:bg-[#f3f0ff] disabled:hover:bg-white`
const removeButtonClass = `${buttonBase} size-[44px] shrink-0 border border-red-300 bg-white text-red-700 hover:border-red-700 hover:bg-red-50 focus-visible:ring-red-700/30 disabled:hover:border-red-300 disabled:hover:bg-white`

// Same trash icon as the quiz and discussion creation pages.
function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
    </svg>
  )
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

  function clearRequestErrors() {
    setRequestError('')
    setServerErrors({})
  }

  function updateCard(id, field, value) {
    setCards((current) => current.map((card) =>
      card.id === id ? { ...card, [field]: value } : card
    ))
    clearRequestErrors()
  }

  function addCard() {
    if (cards.length >= MAX_CARDS) return
    setCards((current) => [...current, emptyCard()])
    clearRequestErrors()
  }

  function removeCard(id) {
    setCards((current) => current.filter((card) => card.id !== id))
    clearRequestErrors()
  }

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
        <Link to="/flashcards" className={secondaryButtonClass}>
          <span aria-hidden="true">←</span>
          Back to flashcards
        </Link>

        <h1 className="my-6 text-page font-bold">Create Flashcard Set</h1>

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
              maxLength={100}
              onChange={(event) => {
                setTitle(event.target.value)
                clearRequestErrors()
              }}
              aria-invalid={Boolean(errors.title)}
              placeholder="Enter flashcard set title"
            />
            {errors.title && <p className="mt-2 text-red-700">{errors.title}</p>}

            <label htmlFor="flashcard-description" className={`${labelClass} mt-5`}>
              Description (optional)
            </label>
            <textarea
              id="flashcard-description"
              className={inputClass}
              value={description}
              maxLength={300}
              rows={3}
              onChange={(event) => {
                setDescription(event.target.value)
                clearRequestErrors()
              }}
              placeholder="Enter a description"
            />
            {errors.description && <p className="mt-2 text-red-700">{errors.description}</p>}
          </div>

          {cards.map((card, index) => (
            <section key={card.id} className="mb-4 rounded-lg border border-[#ddd] bg-white p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-section font-semibold">Card {index + 1}</h2>
                <button
                  type="button"
                  onClick={() => removeCard(card.id)}
                  className={removeButtonClass}
                  disabled={submitting || cards.length === 1}
                  aria-label={`Remove card ${index + 1}`}
                  title={cards.length === 1 ? 'A flashcard set needs at least one card' : `Remove card ${index + 1}`}
                >
                  <TrashIcon />
                </button>
              </div>

              <label htmlFor={`question-${card.id}`} className={labelClass}>
                Question
              </label>
              <textarea
                id={`question-${card.id}`}
                className={inputClass}
                value={card.question}
                maxLength={150}
                rows={2}
                onChange={(event) => updateCard(card.id, 'question', event.target.value)}
                aria-invalid={Boolean(errors[`cards.${index}.question`])}
                placeholder="Enter a question"
              />
              {errors[`cards.${index}.question`] && (
                <p className="mt-2 text-red-700">{errors[`cards.${index}.question`]}</p>
              )}

              <label htmlFor={`answer-${card.id}`} className={`${labelClass} mt-5`}>
                Answer
              </label>
              <textarea
                id={`answer-${card.id}`}
                className={inputClass}
                value={card.answer}
                maxLength={150}
                rows={2}
                onChange={(event) => updateCard(card.id, 'answer', event.target.value)}
                aria-invalid={Boolean(errors[`cards.${index}.answer`])}
                placeholder="Enter an answer"
              />
              {errors[`cards.${index}.answer`] && (
                <p className="mt-2 text-red-700">{errors[`cards.${index}.answer`]}</p>
              )}
            </section>
          ))}

          {errors.cards && <p className="mb-4 text-red-700">{errors.cards}</p>}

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
