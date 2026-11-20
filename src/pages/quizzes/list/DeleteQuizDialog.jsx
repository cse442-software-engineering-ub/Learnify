import UserText from '../../../components/UserText'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '../../../AuthContext'
import { deleteQuizEverywhere } from './quiz-deletion'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `flex min-h-[40px] w-full min-w-0 cursor-pointer items-center justify-center rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold transition-colors disabled:cursor-not-allowed ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-[#3b2a85] bg-[#6246c5] text-white hover:bg-[#5037ad] disabled:opacity-60 disabled:hover:bg-[#6246c5]`
const secondaryButtonClass = `${buttonClass} border border-[#e2e2e2] bg-white text-[#111] hover:bg-[#f5f3fa] disabled:text-[#aaa] disabled:hover:bg-white`
const dangerButtonClass = `${buttonClass} border border-[#7f1d1d] bg-red-700 text-white hover:bg-red-800 disabled:opacity-60 disabled:hover:bg-red-700`
const dialogClass = 'm-auto w-[420px] max-w-[calc(100%_-_32px)] rounded-[10px] border-0 bg-white p-card text-[#111] shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop:bg-black/40'
const eyebrowClass = 'm-0 text-[0.6875rem] leading-snug font-bold tracking-wide uppercase'

// Closes the browser dialog when its backdrop (outside the dialog box) is clicked.
function isBackdropClick(event) {
  if (event.target !== event.currentTarget) return false
  const bounds = event.currentTarget.getBoundingClientRect()
  return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom
}

// Shared by the quiz list and the quiz page. The dialog moves from confirm to "Quiz deleted" or
// "Couldn't delete quiz". onDeleted(quiz, { alreadyDeleted }) runs as soon as the quiz is gone;
// onBack runs from the "Back to quizzes" buttons; onCancel runs from Cancel before deleting.
export default function DeleteQuizDialog({ quiz, onCancel, onDeleted, onBack }) {
  const id = useId()
  const auth = useAuth()
  const dialogRef = useRef(null)
  const actionRef = useRef(null)
  const mountedRef = useRef(false)
  // State updates are async, so a ref blocks a second click before the buttons disable.
  const pendingRef = useRef(false)
  const [step, setStep] = useState('confirm')
  const [pending, setPending] = useState(false)
  const [alreadyDeleted, setAlreadyDeleted] = useState(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    mountedRef.current = true
    dialog.showModal()
    return () => {
      mountedRef.current = false
      if (dialog.open) dialog.close()
    }
  }, [])

  // Each step focuses its main button: Cancel on confirm (the safe choice), then the next action.
  useEffect(() => {
    actionRef.current?.focus()
  }, [step])

  function dismiss() {
    if (pendingRef.current) return
    if (step === 'confirm') onCancel()
    else onBack()
  }

  async function confirm() {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    try {
      const result = await deleteQuizEverywhere(quiz.id)
      if (!mountedRef.current) return
      setAlreadyDeleted(result.alreadyDeleted)
      setStep('deleted')
      onDeleted(quiz, result)
    } catch (deleteError) {
      if (!mountedRef.current) return
      if (deleteError?.status === 401) auth?.expireSession?.()
      setStep('failed')
      // A failed retry stays on this step, so focus returns to Retry after it re-enables.
      window.requestAnimationFrame(() => actionRef.current?.focus())
    } finally {
      pendingRef.current = false
      if (mountedRef.current) setPending(false)
    }
  }

  const title = `"${quiz.title}"`
  const content = {
    confirm: {
      eyebrow: 'Delete quiz',
      eyebrowClass: 'text-red-700',
      heading: `Delete ${title}?`,
      body: 'Are you sure you want to delete this quiz? This cannot be undone.',
    },
    deleted: {
      eyebrow: 'Deletion complete',
      eyebrowClass: 'text-[#15803d]',
      heading: 'Quiz deleted',
      body: alreadyDeleted ? `${title} had already been deleted.` : `${title} was successfully deleted.`,
    },
    failed: {
      eyebrow: 'Deletion failed',
      eyebrowClass: 'text-[#15803d]',
      heading: 'Couldn’t delete quiz',
      body: `${title} couldn’t be deleted. Your quiz is still available. Please try again.`,
    },
  }[step]

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={pending} className={dialogClass}
      onCancel={(event) => { event.preventDefault(); dismiss() }}
      onClick={(event) => { if (isBackdropClick(event)) dismiss() }}>
      <p className={`${eyebrowClass} ${content.eyebrowClass}`}>{content.eyebrow}</p>
      <h2 id={`${id}-title`} className="m-0 mt-2 text-section leading-snug font-bold tracking-normal wrap-anywhere text-inherit"><UserText>{content.heading}</UserText></h2>
      <p id={`${id}-description`} role={step === 'confirm' ? undefined : 'status'} className="m-0 mt-content text-secondary leading-relaxed wrap-anywhere text-[#555]"><UserText>{content.body}</UserText></p>

      <div className="mt-field grid gap-3">
        {step === 'confirm' && (
          <>
            <button type="button" onClick={confirm} disabled={pending} className={dangerButtonClass}>{pending ? 'Deleting…' : 'Delete'}</button>
            <button ref={actionRef} type="button" onClick={dismiss} disabled={pending} className={secondaryButtonClass}>Cancel</button>
          </>
        )}
        {step === 'deleted' && (
          <button ref={actionRef} type="button" onClick={onBack} className={primaryButtonClass}>Back to quizzes</button>
        )}
        {step === 'failed' && (
          <>
            <button ref={actionRef} type="button" onClick={confirm} disabled={pending} className={primaryButtonClass}>{pending ? 'Deleting…' : 'Retry deletion'}</button>
            <button type="button" onClick={onBack} disabled={pending} className={secondaryButtonClass}>Back to quizzes</button>
          </>
        )}
      </div>
    </dialog>
  )
}
