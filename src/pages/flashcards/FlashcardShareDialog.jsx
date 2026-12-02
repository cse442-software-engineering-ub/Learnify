import { useId, useLayoutEffect, useRef, useState } from 'react'
import UserText from '../../components/UserText'
import { copyLink } from '../../utils/clipboard'

function getShareUrl(setId) {
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = `/flashcards/${encodeURIComponent(setId)}`
  return url.href
}

export default function FlashcardShareDialog({ set, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const linkRef = useRef(null)
  const [link] = useState(() => getShareUrl(set.set_id))
  const [copyState, setCopyState] = useState('idle')

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const trigger = document.activeElement
    dialog.showModal()
    linkRef.current.focus()
    return () => {
      dialog.close()
      trigger?.focus()
    }
  }, [])

  async function handleCopy() {
    setCopyState('copying')
    const dialog = dialogRef.current
    let result = 'copied'
    try {
      await copyLink(link, linkRef.current, { isActive: () => dialog.open })
    } catch {
      result = 'error'
    }
    if (dialog.open) setCopyState(result)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[520px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-lg border border-[#ddd8fa] bg-white p-5 text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={`${id}-title`} className="mb-4 text-section font-semibold wrap-anywhere">
        Share <UserText>{set.title}</UserText>
      </h2>
      <label htmlFor={`${id}-link`} className="mb-2 block font-semibold">Flashcard set link</label>
      <textarea
        id={`${id}-link`}
        ref={linkRef}
        readOnly
        rows={3}
        value={link}
        onFocus={(event) => event.currentTarget.select()}
        className="block w-full resize-none rounded-md border border-[#bbb] bg-[#fafafa] p-3 wrap-anywhere"
      />
      {copyState === 'copied' && <p role="status" className="mt-3 text-green-700">Invite code copied successfully!</p>}
      {copyState === 'error' && <p role="alert" className="mt-3 text-red-700">Could not copy the link. Select it and copy it manually.</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="min-h-10 cursor-pointer rounded-md border border-[#ddd] px-4 py-2">
          Close
        </button>
        <button
          type="button"
          onClick={handleCopy}
          disabled={copyState === 'copying'}
          className="min-h-10 cursor-pointer rounded-md bg-[#6246c5] px-4 py-2 font-semibold text-white hover:bg-[#5037ad] disabled:opacity-60"
        >
          {copyState === 'copying' ? 'Copying…' : 'Copy'}
        </button>
      </div>
    </dialog>
  )
}
