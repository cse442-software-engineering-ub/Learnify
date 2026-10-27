import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '../../../AuthContext'
import { deleteQuizEverywhere } from './quiz-deletion'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors disabled:cursor-not-allowed ${focusClass}`
const neutralButtonClass = `${buttonClass} border border-[#ccc] bg-white text-[#111] hover:bg-[#f5f3fa] disabled:text-[#aaa] disabled:hover:bg-white`
const dangerButtonClass = `${buttonClass} border border-transparent bg-red-700 text-white hover:bg-red-800 disabled:opacity-60 disabled:hover:bg-red-700`
const dialogClass = 'm-auto w-[420px] max-w-[calc(100%_-_32px)] rounded-xl border border-[#aaa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40'

// Closes the browser dialog when its backdrop (outside the dialog box) is clicked.
function isBackdropClick(event) {
  if (event.target !== event.currentTarget) return false
  const bounds = event.currentTarget.getBoundingClientRect()
  return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom
}

// Shared by the quiz list and the quiz page. onDeleted(quiz, { alreadyDeleted }) runs after the quiz is gone.
export default function DeleteQuizDialog({ quiz, onCancel, onDeleted }) {
  const id = useId()
  const auth = useAuth()
  const dialogRef = useRef(null)
  const mountedRef = useRef(false)
  // State updates are async, so a ref blocks a second click before the buttons disable.
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    mountedRef.current = true
    dialog.showModal()
    dialog.querySelector('[data-cancel]').focus()
    return () => {
      mountedRef.current = false
      if (dialog.open) dialog.close()
    }
  }, [])

  function cancel() {
    if (!pendingRef.current) onCancel()
  }

  async function confirm() {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError('')
    try {
      const result = await deleteQuizEverywhere(quiz.id)
      if (mountedRef.current) onDeleted(quiz, result)
    } catch (deleteError) {
      if (!mountedRef.current) return
      if (deleteError?.status === 401) auth?.expireSession?.()
      setError(deleteError?.message || 'Could not delete the quiz. Please try again.')
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={pending} className={dialogClass}
      onCancel={(event) => { event.preventDefault(); cancel() }}
      onClick={(event) => { if (isBackdropClick(event)) cancel() }}>
      <h2 id={`${id}-title`} className="m-0 text-section leading-snug font-bold tracking-normal wrap-anywhere text-inherit">Delete {quiz.title}?</h2>
      <p id={`${id}-description`} className="mt-content text-body leading-relaxed text-[#555]">The quiz and all of its questions will be permanently deleted. This can't be undone.</p>
      {error && <p role="alert" className="mt-content mb-0 rounded-[8px] border border-red-200 bg-red-50 p-content text-secondary leading-relaxed text-red-800">{error}</p>}
      <div className="mt-field flex flex-wrap justify-end gap-3">
        <button type="button" data-cancel onClick={cancel} disabled={pending} className={neutralButtonClass}>Cancel</button>
        <button type="button" onClick={confirm} disabled={pending} className={dangerButtonClass}>{pending ? 'Deleting…' : error ? 'Try again' : 'Delete quiz'}</button>
      </div>
    </dialog>
  )
}
