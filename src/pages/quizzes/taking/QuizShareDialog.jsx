import UserText from '../../../components/UserText'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { copyLink } from '../../../utils/clipboard'
import { getQuizShareUrl } from './quiz-share'

function QuizShareDialog({ quiz, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const mountedRef = useRef(false)
  const copyPendingRef = useRef(false)
  const [link] = useState(() => getQuizShareUrl(quiz.id))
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

  async function handleCopy() {
    if (copyPendingRef.current) return
    copyPendingRef.current = true
    setIsCopying(true)
    setMessage('')
    setError('')

    try {
      await copyLink(link, inputRef.current, { isActive: () => mountedRef.current })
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
          <h2 id={`${id}-title`} className="m-0 min-w-0 text-section leading-snug font-semibold wrap-anywhere">Share <UserText>{quiz.title}</UserText></h2>
          <button type="button" onClick={onClose} aria-label="Close share popup" className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-2 text-label leading-none text-[#555] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]">×</button>
        </div>

        <div id={`${id}-description`} className="mb-content rounded-md bg-[#f5f3ff] px-control-x py-control-y text-secondary leading-relaxed text-[#333] wrap-break-word">
          <p className="m-0">Share this quiz by copying the link and sending it to someone. Anyone with the link must log in or create a Learnify account to take it.</p>
          <p className="mb-0 mt-2">Recipients can take the quiz and see their results in Quiz History. They cannot edit or delete quizzes they do not own.</p>
        </div>

        <label htmlFor={`${id}-link`} className="mb-content block text-label font-semibold">Quiz link</label>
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
          <button type="button" onClick={handleCopy} disabled={isCopying} aria-busy={isCopying} className="min-h-[40px] cursor-pointer rounded-md border-0 bg-[#6245c4] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] disabled:cursor-wait disabled:opacity-60">{isCopying ? 'Copying…' : 'Copy Link'}</button>
        </div>
      </div>
    </dialog>
  )
}

export default QuizShareDialog
