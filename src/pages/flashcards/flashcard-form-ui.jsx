// Shared look for the create and edit flashcard set forms.

export const MAX_CARDS = 1000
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
