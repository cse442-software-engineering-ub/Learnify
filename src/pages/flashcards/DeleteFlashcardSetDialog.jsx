import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '../../AuthContext'
import { deleteFlashcardSet, DELETE_FAILED_MESSAGE } from './flashcard-delete-api'

const buttonClass = 'min-h-10 cursor-pointer rounded-md px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-4'

// Shared by the flashcard set list and the set page. Stays open on failure so
// the user can retry; onDeleted(set) runs once the set is gone.
export default function DeleteFlashcardSetDialog({ set, onCancel, onDeleted }) {
  const id = useId()
  const expireSession = useAuth()?.expireSession
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)
  const mountedRef = useRef(false)
  // State updates are async, so a ref blocks a second click before the button disables.
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const trigger = document.activeElement
    mountedRef.current = true
    dialog.showModal()
    // Cancel is the safe default.
    cancelRef.current.focus()
    return () => {
      mountedRef.current = false
      if (dialog.open) dialog.close()
      if (trigger?.isConnected) trigger.focus()
    }
  }, [])

  function cancel() {
    if (pendingRef.current) return
    onCancel()
  }

  async function confirm() {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setError('')
    try {
      await deleteFlashcardSet(set.set_id)
      if (!mountedRef.current) return
      onDeleted(set)
    } catch (err) {
      if (!mountedRef.current) return
      if (err?.status === 401 && expireSession) {
        expireSession()
        return
      }
      setError(DELETE_FAILED_MESSAGE)
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setPending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      aria-busy={pending}
      className="m-auto w-[440px] max-w-[calc(100%_-_32px)] rounded-lg border border-[#ddd8fa] bg-white p-5 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        cancel()
      }}
    >
      <h2 id={`${id}-title`} className="mb-3 text-section font-semibold">
        Delete flashcard set
      </h2>
      <p id={`${id}-description`} className="text-[#444]">
        Are you sure you want to delete this flashcard set? This action cannot be undone.
      </p>
      {error && (
        <p role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button
          ref={cancelRef}
          type="button"
          onClick={cancel}
          disabled={pending}
          className={`${buttonClass} border border-[#ddd] bg-white text-[#111] hover:bg-[#f5f3fa] focus-visible:ring-[#6246c5]/40`}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={pending}
          className={`${buttonClass} border border-[#7f1d1d] bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700/30`}
        >
          {pending ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </dialog>
  )
}
