// Shows "N / limit" under a quiz field. The input's own maxLength stops extra characters, so this
// counts the same UTF-16 length the browser does. At the limit it turns red and says so.
export default function CharacterCount({ id, value, limit }) {
  const count = (value ?? '').length
  const full = count >= limit

  return (
    <div className="mt-1 flex min-w-0 items-start justify-between gap-x-3 text-secondary leading-snug">
      <span aria-live="polite" className="min-w-0 font-semibold text-red-700">{full ? 'Character limit reached' : ''}</span>
      <span id={id} className={`ml-auto shrink-0 tabular-nums ${full ? 'font-semibold text-red-700' : 'text-[#666]'}`}>
        {count} / {limit}<span className="sr-only"> characters</span>
      </span>
    </div>
  )
}

// Joins the IDs an input should point aria-describedby at, skipping missing ones.
export const describedBy = (...ids) => ids.filter(Boolean).join(' ') || undefined
