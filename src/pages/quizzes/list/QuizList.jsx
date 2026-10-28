import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import PageLayout from '../../../components/layout/PageLayout'
import { copyNoteLink } from '../../home/recent-notes/note-actions'
import { formatHistoryDate } from '../history/quiz-history-api'
import { clearProgress } from '../taking/take-quiz'
import { QUIZ_FILTERS, deleteQuiz, getQuizShareUrl, lastScorePercent, loadQuizList } from './quiz-list-api'

const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5]'
const buttonClass = `inline-flex min-h-[40px] min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-control-x py-control-y text-label leading-snug font-semibold no-underline transition-colors disabled:cursor-not-allowed ${focusClass}`
const primaryButtonClass = `${buttonClass} border border-transparent bg-[#6246c5] text-white hover:bg-[#5037ad] disabled:opacity-60 disabled:hover:bg-[#6246c5]`
const neutralButtonClass = `${buttonClass} border border-[#ccc] bg-white text-[#111] hover:bg-[#f5f3fa] disabled:text-[#aaa] disabled:hover:bg-white`
const dangerButtonClass = `${buttonClass} border border-transparent bg-red-700 text-white hover:bg-red-800 disabled:opacity-60 disabled:hover:bg-red-700`
const filterButtonClass = `min-h-[36px] cursor-pointer rounded-full border px-control-x py-1.5 text-label leading-snug font-medium transition-colors ${focusClass} border-[#333] bg-white text-[#111] not-aria-pressed:hover:bg-[#f0f2fb] aria-pressed:border-[#6b7fc4] aria-pressed:bg-[#b4c1ee] aria-pressed:text-[#1e2a5a]`
const cardClass = 'min-w-0 rounded-[8px] border border-[#999] bg-white p-card shadow-[0_3px_6px_rgba(0,0,0,0.22)]'
const dialogClass = 'm-auto w-[420px] max-w-[calc(100%_-_32px)] rounded-xl border border-[#aaa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40'
const statLabelClass = 'm-0 text-secondary leading-snug text-[#777]'
const statValueClass = 'm-0 mt-1 min-w-0 text-body leading-snug font-bold wrap-anywhere text-[#111]'

function QuestionIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></svg>
}

function PlusIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}

function MoreIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
}

// Closes the browser dialog when its backdrop (outside the dialog box) is clicked.
function isBackdropClick(event) {
  if (event.target !== event.currentTarget) return false
  const bounds = event.currentTarget.getBoundingClientRect()
  return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom
}

// get_quizzes.php only returns quizzes the user authored, so every card can be edited.
function OptionsMenu({ quiz, onEdit, onShare, onDelete }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (!open) return
    rootRef.current.querySelector('[role="menuitem"]')?.focus()
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function choose(action) {
    setOpen(false)
    buttonRef.current.focus()
    action(quiz)
  }

  function handleKeyDown(event) {
    const items = [...rootRef.current.querySelectorAll('[role="menuitem"]')]
    const index = items.indexOf(document.activeElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      buttonRef.current.focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[(index + step + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Options for ${quiz.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((value) => !value)}
        className={`flex size-[26px] cursor-pointer items-center justify-center rounded-[6px] border border-[#ddd] bg-white text-[#333] transition-colors hover:bg-[#ede9fe] aria-expanded:border-[#9c84ce] aria-expanded:bg-[#ede9fe] aria-expanded:text-[#6246c5] ${focusClass}`}
      >
        <MoreIcon />
      </button>
      {open && (
        <div
          id={`${id}-menu`}
          role="menu"
          aria-label={`Options for ${quiz.title}`}
          onKeyDown={handleKeyDown}
          className="absolute top-full right-0 z-10 mt-1 w-[150px] overflow-hidden rounded-[8px] border border-[#ddd] bg-white py-1 shadow-[0_6px_16px_rgba(0,0,0,0.16)]"
        >
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onEdit)} className="block w-full cursor-pointer border-0 bg-white px-3 py-2.5 text-left text-label text-[#111] hover:bg-[#f5f3fa] focus-visible:bg-[#f5f3fa] focus-visible:outline-none">Edit</button>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onShare)}className="block w-full cursor-pointer border-0 bg-white px-3 py-2.5 text-left text-label text-[#111] hover:bg-[#f5f3fa] focus-visible:bg-[#f5f3fa] focus-visible:outline-none">Share</button>
          <div aria-hidden="true" className="mx-0 h-px bg-[#eee]" />
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose(onDelete)} className="block w-full cursor-pointer border-0 bg-white px-3 py-2.5 text-left text-label text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none">Delete</button>
        </div>
      )}
    </div>
  )
}

function ShareDialog({ quiz, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const mountedRef = useRef(false)
  const [link] = useState(() => getQuizShareUrl(quiz.id))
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
    setMessage('')
    setError('')
    try {
      await copyNoteLink(link, inputRef.current, { isActive: () => mountedRef.current })
      if (mountedRef.current) setMessage('Link copied!')
    } catch {
      if (mountedRef.current) setError('Could not copy the link. Select it and copy it manually.')
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} className={dialogClass}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (isBackdropClick(event)) onClose() }}>
      <h2 id={`${id}-title`} className="m-0 text-section leading-snug font-bold tracking-normal wrap-anywhere text-inherit">Share {quiz.title}</h2>
      <p className="mt-content text-body leading-relaxed text-[#555]">Anyone signed in to Learnify can take this quiz with the link.</p>
      <label htmlFor={`${id}-link`} className="mt-field mb-1.5 block text-label font-semibold">Quiz link</label>
      <input
        id={`${id}-link`}
        ref={inputRef}
        type="text"
        readOnly
        value={link}
        onFocus={(event) => event.currentTarget.select()}
        className={`w-full min-w-0 rounded-md border border-[#bbb] bg-[#fafafa] px-control-x py-control-y text-body text-[#111] ${focusClass}`}
      />
      {message && <p role="status" className="mt-content mb-0 text-secondary text-[#4b338f]">{message}</p>}
      {error && <p role="alert" className="mt-content mb-0 text-secondary text-red-700">{error}</p>}
      <div className="mt-field flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className={neutralButtonClass}>Close</button>
        <button type="button" onClick={handleCopy} className={primaryButtonClass}>Copy link</button>
      </div>
    </dialog>
  )
}

function DeleteDialog({ quiz, onCancel, onDeleted }) {
  const id = useId()
  const auth = useAuth()
  const dialogRef = useRef(null)
  const mountedRef = useRef(false)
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
    if (!pending) onCancel()
  }

  async function confirm() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await deleteQuiz(quiz.id)
      clearProgress(quiz.id)
      if (mountedRef.current) onDeleted(quiz)
    } catch (deleteError) {
      if (!mountedRef.current) return
      if (deleteError?.status === 401) auth?.expireSession?.()
      setError(deleteError?.message || 'Could not delete the quiz. Please try again.')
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
        <button type="button" onClick={confirm} disabled={pending} className={dangerButtonClass}>{pending ? 'Deleting…' : 'Delete quiz'}</button>
      </div>
    </dialog>
  )
}

function QuizCard({ quiz, onEdit, onShare, onDelete }) {
  const titleId = `quiz-${quiz.id}-title`
  const percent = lastScorePercent(quiz)
  const created = formatHistoryDate(quiz.createdAt)
  const questionLabel = quiz.questionCount === 1 ? 'Question' : 'Questions'

  return (
    <article aria-labelledby={titleId} className={cardClass}>
      <div className="flex items-start justify-between gap-3">
        {quiz.isDraft
          ? <span className="rounded-[4px] bg-[#fef3c7] px-1.5 py-0.5 text-secondary leading-snug font-semibold text-[#92400e]">Draft</span>
          : <span className="rounded-[4px] bg-[#dcfce7] px-1.5 py-0.5 text-secondary leading-snug font-semibold text-[#15803d]">Active</span>}
        <OptionsMenu quiz={quiz} onEdit={onEdit} onShare={onShare} onDelete={onDelete} />
      </div>

      <h2 id={titleId} className="m-0 mt-content text-body leading-snug font-bold tracking-normal wrap-anywhere text-[#111]">{quiz.title}</h2>
      {quiz.description && (
        <p className="m-0 mt-1 text-body leading-relaxed wrap-anywhere text-[#555]">{quiz.description}</p>
      )}

      <p className="m-0 mt-content flex items-center gap-1.5 text-secondary leading-snug text-[#333] min-[701px]:rounded-[6px] min-[701px]:border min-[701px]:border-[#e5e5e5] min-[701px]:px-2 min-[701px]:py-1.5">
        <QuestionIcon />
        {quiz.questionCount} <span className="min-[701px]:hidden">{quiz.questionCount === 1 ? 'Q' : 'Qs'}</span><span className="hidden min-[701px]:inline">{questionLabel}</span>
      </p>

      <dl className="m-0 mt-content grid grid-cols-2 items-start gap-content rounded-[6px] bg-[#f6f7f9] px-3 py-2 min-[701px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <dt className={statLabelClass}>Course</dt>
          <dd className={statValueClass} title={quiz.course || undefined}>{quiz.course || '—'}</dd>
        </div>
        <div className="min-w-0">
          <dt className={statLabelClass}>Last score</dt>
          <dd className={`${statValueClass} ${percent === null ? 'font-normal text-[#777]' : 'text-[#15803d]'}`}>{percent === null ? 'Not taken' : `${percent}%`}</dd>
        </div>
        {created && (
          <div className="col-span-2 min-w-0 self-end min-[701px]:col-span-1 min-[701px]:text-right">
            <dt className="sr-only">Created</dt>
            <dd className="m-0 text-secondary leading-snug text-[#777]">Created {created}</dd>
          </div>
        )}
      </dl>

      <div className="mt-content">
        {quiz.isDraft ? (
          <p className="m-0 text-secondary leading-relaxed text-[#555]">Drafts can't be taken until they're published.</p>
        ) : (
          <Link to={`/take-quiz/${quiz.id}`} aria-label={`Start ${quiz.title}`} className={`${buttonClass} border border-transparent bg-[#111827] text-white hover:bg-[#2b3445]`}>Start Quiz</Link>
        )}
      </div>
    </article>
  )
}

export default function QuizList() {
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState({ quizzes: [], rejected: 0, error: '', isLoading: true })
  const [reloadVersion, setReloadVersion] = useState(0)
  const [filter, setFilter] = useState('all')
  const [sharing, setSharing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  // Edit Quiz redirects here after saving and passes its confirmation along.
  const [notice, setNotice] = useState(() => location.state?.notice || '')
  const noticeRef = useRef(null)

  // Drop the redirect notice from history so a refresh doesn't show it again.
  useEffect(() => {
    if (location.state?.notice) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  useEffect(() => {
    const controller = new AbortController()
    setState((current) => ({ ...current, error: '', isLoading: true }))
    loadQuizList({ signal: controller.signal })
      .then(({ quizzes, rejected }) => setState({ quizzes, rejected, error: '', isLoading: false }))
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        if (error?.status === 401) expireSession?.()
        setState({ quizzes: [], rejected: 0, error: error?.message || 'Unable to load your quizzes.', isLoading: false })
      })
    return () => controller.abort()
  }, [reloadVersion, expireSession])

  // The deleted card's menu button is gone, so move focus to the confirmation.
  useEffect(() => {
    if (notice) noticeRef.current?.focus()
  }, [notice])

  function handleDeleted(quiz) {
    setDeleting(null)
    setState((current) => ({ ...current, quizzes: current.quizzes.filter((item) => item.id !== quiz.id) }))
    setNotice(`"${quiz.title}" was deleted.`)
  }

  const activeFilter = QUIZ_FILTERS.find((item) => item.id === filter) ?? QUIZ_FILTERS[0]
  const visible = state.quizzes.filter(activeFilter.matches)
  const emptyMessage = state.quizzes.length === 0
    ? "You haven't created any quizzes yet. Create one to get started."
    : filter === 'drafts' ? 'You have no draft quizzes.' : 'You have no active quizzes.'

  return (
    <PageLayout>
      <h1 className="m-0 mb-section text-page leading-snug font-bold tracking-normal text-[#111]">Quizzes</h1>

      <div className="flex flex-wrap items-center justify-between gap-content">
        <div role="group" aria-label="Filter quizzes" className="flex flex-wrap gap-2">
          {QUIZ_FILTERS.map((item) => (
            <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)} className={filterButtonClass}>
              {item.label}{state.isLoading || state.error ? '' : ` (${state.quizzes.filter(item.matches).length})`}
            </button>
          ))}
        </div>
        <Link to="/quiz-history" className={`text-label font-semibold text-[#6246c5] underline-offset-2 hover:underline ${focusClass}`}>Quiz history</Link>
      </div>

      <section aria-labelledby="create-quiz-heading" className="mt-section flex flex-wrap items-center justify-between gap-content rounded-[10px] border border-[#b9a6ec] bg-[#f5f2ff] p-card min-[701px]:rounded-none min-[701px]:border-0 min-[701px]:bg-transparent min-[701px]:p-0">
        <div className="min-w-0">
          <h2 id="create-quiz-heading" className="m-0 text-section leading-snug font-bold tracking-normal text-[#4b338f] min-[701px]:text-[#111]">Create Quiz</h2>
          <p className="m-0 mt-1 text-secondary leading-relaxed text-[#555]">Build a new assessment from scratch.</p>
        </div>
        <Link to="/create-quiz" className={`${primaryButtonClass} shrink-0 shadow-[0_3px_6px_rgba(98,70,197,0.35)]`}><PlusIcon />Create Quiz</Link>
      </section>

      {notice && (
        <p ref={noticeRef} tabIndex={-1} role="status" className={`m-0 mt-content rounded-[8px] border border-[#ddd8fa] bg-[#f5f2ff] p-content text-secondary leading-relaxed wrap-anywhere text-[#4b338f] ${focusClass}`}>{notice}</p>
      )}

      <div className="mt-section">
        {state.isLoading ? (
          <p role="status" className="m-0 text-secondary text-[#333]">Loading quizzes…</p>
        ) : state.error ? (
          <div role="alert" className="rounded-[8px] border border-red-200 bg-red-50 p-card text-secondary leading-relaxed text-red-800">
            <p className="m-0 font-semibold">{state.error}</p>
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)} className={`${primaryButtonClass} mt-3`}>Try again</button>
          </div>
        ) : (
          <>
            {visible.length === 0 ? (
              <p className="m-0 rounded-[8px] border border-[#ddd] p-card text-body leading-relaxed text-[#333]">{emptyMessage}</p>
            ) : (
              <ul aria-label={`${activeFilter.label} quizzes`} className="m-0 grid list-none gap-content p-0">
                {visible.map((quiz) => (
                  <li key={quiz.id}>
                    <QuizCard quiz={quiz} onEdit={(item) => navigate(`/edit-quiz/${item.id}`)} onShare={setSharing} onDelete={(item) => { setNotice(''); setDeleting(item) }} />
                  </li>
                ))}
              </ul>
            )}
            {state.rejected > 0 && (
              <p role="alert" className="m-0 mt-content text-secondary leading-relaxed text-red-700">
                {state.rejected} {state.rejected === 1 ? 'quiz' : 'quizzes'} could not be displayed.
              </p>
            )}
          </>
        )}
      </div>

      {sharing && <ShareDialog quiz={sharing} onClose={() => setSharing(null)} />}
      {deleting && <DeleteDialog quiz={deleting} onCancel={() => setDeleting(null)} onDeleted={handleDeleted} />}
    </PageLayout>
  )
}
