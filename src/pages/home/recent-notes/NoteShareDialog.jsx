import UserText from '../../../components/UserText'
import { useLayoutEffect, useRef, useState } from 'react'
import { copyNoteLink, getNoteShareUrl } from './note-actions'

function NoteShareDialog({ id, note, onClose }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const mountedRef = useRef(false)
  const copyPendingRef = useRef(false)
  const [link] = useState(() => getNoteShareUrl(note.note_id))
  const [isCopying, setIsCopying] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    mountedRef.current = true
    dialog.showModal()
    inputRef.current.focus()
    inputRef.current.select()
    return () => {
      mountedRef.current = false
      if (dialog.open) dialog.close()
    }
  }, [])

  async function handleShare() {
    if (copyPendingRef.current) return
    copyPendingRef.current = true
    setIsCopying(true)
    setMessage('')
    setError('')

    try {
      await copyNoteLink(link, inputRef.current, { isActive: () => mountedRef.current })
      if (mountedRef.current) setMessage('Link copied!')
    } catch {
      if (mountedRef.current) setError('Could not copy the link. Select it and copy it manually.')
    } finally {
      copyPendingRef.current = false
      if (mountedRef.current) setIsCopying(false)
    }
  }

  return (
    <dialog
      id={id}
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[520px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-[10px] border border-[#ddd8fa] bg-white p-0 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="p-card">
        <div className="mb-content flex items-start justify-between gap-content">
          <h2 id={`${id}-title`} className="m-0 min-w-0 text-section leading-snug font-semibold wrap-anywhere">Share <UserText>{note.title}</UserText></h2>
          <button type="button" onClick={onClose} aria-label="Close share popup" className="flex size-10 shrink-0 items-center justify-center rounded p-2 text-label leading-none text-[#555] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]">×</button>
        </div>

        <div id={`${id}-description`} className="mb-content rounded-md bg-[#f5f3ff] px-control-x py-control-y text-secondary leading-relaxed text-[#333] wrap-break-word">
          <p className="m-0">Share this note by copying the link and sending it to someone. Anyone with the link must log in or create a Learnify account to view it.</p>
          <p className="mb-0 mt-2">Recipients can only view the note. They cannot edit or delete notes they do not own.</p>
        </div>

        <label htmlFor={`${id}-link`} className="mb-content block text-label font-semibold">Note link</label>
        <input
          id={`${id}-link`}
          ref={inputRef}
          type="text"
          readOnly
          value={link}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-md border border-[#bbb] bg-[#fafafa] px-control-x py-control-y text-body text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]"
        />

        {message && <p role="status" className="mb-0 mt-content text-secondary text-[#4b338f]">{message}</p>}
        {error && <p role="alert" className="mb-0 mt-content text-secondary text-red-700">{error}</p>}

        <div className="mt-content flex justify-end">
          <button type="button" onClick={handleShare} disabled={isCopying} aria-busy={isCopying} className="min-h-[40px] rounded-md bg-[#6245c4] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] disabled:cursor-wait disabled:opacity-60">{isCopying ? 'Copying…' : 'Copy Link'}</button>
        </div>
      </div>
    </dialog>
  )
}

export default NoteShareDialog
