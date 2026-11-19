// Shared look for the create and edit flashcard set forms.
import { memo } from 'react'

export const MAX_CARDS = 1000
export const CARD_LIMIT_MESSAGE = `Each set must contain at least 1 completed card and no more than ${MAX_CARDS} cards.`
export const MAX_REACHED_MESSAGE = `Maximum of ${MAX_CARDS} cards reached. Remove a card to add another.`
export const CARD_LIMIT_HINT_ID = 'flashcard-card-limit'
export const LIMITS = { title: 100, description: 300, question: 150, answer: 150 }

export const focusRing = 'focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6246c5]/40'
export const inputClass = `mt-2 block w-full resize-none rounded-md border border-[#aaa] bg-white px-3 py-3 text-[#111] transition-colors hover:border-[#6246c5] focus:border-[#6246c5] ${focusRing} aria-invalid:border-red-700 disabled:cursor-not-allowed disabled:bg-[#f5f5f5]`
export const labelClass = 'block font-semibold text-[#111]'
export const buttonBase = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-semibold no-underline transition-colors ${focusRing} disabled:cursor-not-allowed disabled:opacity-50`
export const secondaryButtonClass = `${buttonBase} border border-[#ccc] bg-white px-4 py-2 text-[#111] hover:bg-[#f3f0ff] disabled:hover:bg-white`
export const primaryButtonClass = `${buttonBase} bg-[#6246c5] px-5 py-3 text-white hover:bg-[#5037ad] disabled:hover:bg-[#6246c5]`
export const outlineButtonClass = `${buttonBase} border border-[#6246c5] bg-white px-5 py-3 text-[#6246c5] hover:bg-[#f3f0ff] disabled:hover:bg-white`
export const removeButtonClass = `${buttonBase} size-[44px] shrink-0 border border-red-300 bg-white text-red-700 hover:border-red-700 hover:bg-red-50 focus-visible:ring-red-700/30 disabled:hover:border-red-300 disabled:hover:bg-white`
export const dangerButtonClass = `${buttonBase} bg-red-700 px-5 py-3 text-white hover:bg-red-800 focus-visible:ring-red-700/30 disabled:hover:bg-red-700`

// Field error on the left, live "typed/limit" count on the right.
export function FieldFooter({ id, error, length, limit }) {
  const atLimit = length >= limit
  return (
    <div className="mt-2 flex items-start justify-between gap-3">
      {error ? <p className="text-red-700">{error}</p> : <span />}
      <p id={id} className={`shrink-0 text-sm tabular-nums ${atLimit ? 'font-semibold text-red-700' : 'text-[#666]'}`}>
        {length}/{limit}
        <span className="sr-only"> characters</span>
      </p>
    </div>
  )
}

// Same trash icon as the quiz and discussion creation pages.
export function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
    </svg>
  )
}

// Always-visible statement of the 1..MAX_CARDS rule, shown above the cards.
export function CardLimitHint() {
  return (
    <p id={CARD_LIMIT_HINT_ID} className="mb-4 text-[#444]">
      {CARD_LIMIT_MESSAGE}
    </p>
  )
}

// "N of MAX_CARDS cards" plus a notice once the maximum is reached.
export function CardCountStatus({ count }) {
  return (
    <>
      <p className="mb-3 text-sm tabular-nums text-[#666]" aria-live="polite">
        {count} of {MAX_CARDS} cards
      </p>
      {count >= MAX_CARDS && (
        <p role="status" className="mb-4 font-semibold text-red-700">
          {MAX_REACHED_MESSAGE}
        </p>
      )}
    </>
  )
}

// One card's question/answer editor. Memoized so typing in one card doesn't
// re-render every other card (a set can hold up to MAX_CARDS). onChange and
// onRemove must be stable callbacks for the memo to help.
export const CardFields = memo(function CardFields({
  cardKey,
  index,
  question,
  answer,
  questionError,
  answerError,
  cardIdError,
  submitting,
  isOnlyCard,
  onChange,
  onRemove,
}) {
  return (
    <section
      aria-label={`Card ${index + 1}`}
      className={`mb-4 rounded-lg border bg-white p-5 ${cardIdError ? 'border-red-700' : 'border-[#ddd]'}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-section font-semibold">Card {index + 1}</h2>
        <button
          type="button"
          onClick={() => onRemove(cardKey)}
          className={removeButtonClass}
          disabled={submitting || isOnlyCard}
          aria-label={`Remove card ${index + 1}`}
          title={isOnlyCard ? 'A flashcard set needs at least one card' : `Remove card ${index + 1}`}
        >
          <TrashIcon />
        </button>
      </div>

      {cardIdError && <p className="mb-4 text-red-700">{cardIdError}</p>}

      <label htmlFor={`question-${cardKey}`} className={labelClass}>
        Question
      </label>
      <textarea
        id={`question-${cardKey}`}
        className={inputClass}
        value={question}
        maxLength={LIMITS.question}
        rows={2}
        onChange={(event) => onChange(cardKey, 'question', event.target.value)}
        aria-invalid={Boolean(questionError)}
        aria-describedby={`question-${cardKey}-count`}
        placeholder="Enter a question"
      />
      <FieldFooter
        id={`question-${cardKey}-count`}
        error={questionError}
        length={question.length}
        limit={LIMITS.question}
      />

      <label htmlFor={`answer-${cardKey}`} className={`${labelClass} mt-5`}>
        Answer
      </label>
      <textarea
        id={`answer-${cardKey}`}
        className={inputClass}
        value={answer}
        maxLength={LIMITS.answer}
        rows={2}
        onChange={(event) => onChange(cardKey, 'answer', event.target.value)}
        aria-invalid={Boolean(answerError)}
        aria-describedby={`answer-${cardKey}-count`}
        placeholder="Enter an answer"
      />
      <FieldFooter
        id={`answer-${cardKey}-count`}
        error={answerError}
        length={answer.length}
        limit={LIMITS.answer}
      />
    </section>
  )
})
