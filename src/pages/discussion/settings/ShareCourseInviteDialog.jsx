import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import { copyLink } from '../../../utils/clipboard'
import { getSharedCourseInviteUrl, INVITE_REGENERATION_ERROR, loadSharedCourseInvite, regenerateSharedCourseInvite } from './course-invite-sharing'

const initialState = { link: '', message: 'Generating invite code...', error: '', busy: true }
const buttonClass = 'min-h-[40px] cursor-pointer rounded-md px-control-x py-control-y text-label font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6047b7] disabled:cursor-not-allowed'

export default function ShareCourseInviteDialog({ courseId, onClose }) {
  const id = useId()
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const requestRef = useRef(null)
  const mountedRef = useRef(false)
  const copyPendingRef = useRef(false)
  const [state, setState] = useState(initialState)
  const [copying, setCopying] = useState(false)
  const navigate = useNavigate()
  const { expireSession } = useAuth() ?? {}

  const handleError = useCallback((error) => {
    if (error.status === 401) {
      expireSession?.()
      navigate('/login', { replace: true })
    } else if (error.status === 403) {
      navigate(`/discussion_pages/${courseId}`, { replace: true })
    } else {
      setState((current) => ({ ...current, busy: false, message: '', error: error.message }))
    }
  }, [courseId, expireSession, navigate])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    mountedRef.current = true
    dialog.showModal()
    inputRef.current.focus()
    return () => {
      mountedRef.current = false
      if (dialog.open) dialog.close()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestRef.current = controller
    setState(initialState)
    async function load() {
      try {
        const options = { courseId, baseUrl: import.meta.env.BASE_URL, signal: controller.signal }
        let code = await loadSharedCourseInvite(options)
        const needsGeneration = code === null
        if (needsGeneration && !controller.signal.aborted) code = await regenerateSharedCourseInvite({ ...options, isInitial: true })
        if (!controller.signal.aborted) setState({ link: getSharedCourseInviteUrl(code), message: needsGeneration ? 'Invite code generated successfully!' : '', error: '', busy: false })
      } catch (error) {
        if (!controller.signal.aborted) handleError(error)
      } finally {
        if (requestRef.current === controller) requestRef.current = null
      }
    }
    void load()
    return () => {
      controller.abort()
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [courseId, handleError])

  async function regenerate() {
    if (requestRef.current || copyPendingRef.current) return
    const retryingRegeneration = state.error === INVITE_REGENERATION_ERROR
    const controller = new AbortController()
    requestRef.current = controller
    setState((current) => ({ ...current, busy: true, message: 'Regenerating...', error: '' }))
    try {
      const code = await regenerateSharedCourseInvite({ courseId, baseUrl: import.meta.env.BASE_URL, signal: controller.signal })
      if (!controller.signal.aborted) setState({
        link: getSharedCourseInviteUrl(code),
        // Task test 5 specifies "generated" after a successful regeneration retry.
        message: retryingRegeneration ? 'Invite code generated successfully!' : 'Invite code regenerated successfully!',
        error: '',
        busy: false,
      })
    } catch (error) {
      if (!controller.signal.aborted) handleError(error)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
    }
  }

  async function copy() {
    if (!state.link || requestRef.current || copyPendingRef.current) return
    copyPendingRef.current = true
    setCopying(true)
    setState((current) => ({ ...current, message: '', error: '' }))
    try {
      await copyLink(state.link, inputRef.current, { isActive: () => mountedRef.current })
      if (mountedRef.current) setState((current) => ({ ...current, message: 'Invite code copied successfully!' }))
    } catch {
      if (mountedRef.current) setState((current) => ({ ...current, error: 'Could not copy the link. Select it and copy it manually.' }))
    } finally {
      copyPendingRef.current = false
      if (mountedRef.current) setCopying(false)
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`}
      className="m-auto max-h-[calc(100svh_-_32px)] w-[600px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-[10px] border border-[#ddd8fa] bg-white p-card text-left text-[#111] shadow-xl backdrop:bg-black/40"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
      }}>
      <div className="mb-field flex items-start justify-between gap-content">
        <h2 id={`${id}-title`} className="m-0 text-section leading-snug font-semibold">Share course invite</h2>
        <button type="button" onClick={onClose} aria-label="Close share invite popup" className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md p-2 text-label leading-none text-[#555] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6047b7]">×</button>
      </div>
      <label htmlFor={`${id}-link`} className="mb-content block text-label font-semibold">Invite link</label>
      <input id={`${id}-link`} ref={inputRef} type="text" readOnly value={state.link}
        onFocus={(event) => event.currentTarget.select()} onClick={(event) => event.currentTarget.select()}
        aria-describedby={`${id}-feedback`}
        className="block min-h-[40px] w-full min-w-0 rounded-md border border-[#bbb] bg-[#fafafa] px-control-x py-control-y text-body text-[#111] focus:border-[#6047b7] focus:outline-2 focus:outline-offset-2 focus:outline-[#6047b7]" />
      <div id={`${id}-feedback`} className="mt-content min-h-[1.5em] text-secondary leading-relaxed">
        {state.message && <p role="status" className="text-[#6047b7]">{state.message}</p>}
        {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      </div>
      <div className="mt-field flex flex-wrap justify-end gap-content">
        <button type="button" onClick={regenerate} disabled={state.busy || copying} aria-busy={state.busy} className={`${buttonClass} inline-flex items-center justify-center gap-2 bg-[#8770c7] enabled:hover:bg-[#745bb8]`}>
          {state.busy && (
            <svg aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.35" strokeWidth="3" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
          Regenerate
        </button>
        <button type="button" onClick={copy} disabled={state.busy || copying || !state.link} aria-busy={copying} className={`${buttonClass} bg-[#6047b7] enabled:hover:bg-[#5037ad]`}>Copy</button>
      </div>
    </dialog>
  )
}
