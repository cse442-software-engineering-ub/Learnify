import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '../../AuthContext'
import UserText from '../../components/UserText'
import { copyLink } from '../../utils/clipboard'
import { generateStudyGroupInvite, getStudyGroupInvite, GENERATE_SUCCESS } from './study-group-invite-api'

const buttonClass = 'min-h-[40px] max-w-full cursor-pointer rounded-md border border-[#6246c5] px-control-x py-control-y text-label font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] disabled:cursor-wait disabled:opacity-60'

export default function StudyGroupInvite({ groupId, groupName }) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const requestRef = useRef(null)
  const mountedRef = useRef(false)
  const copyPendingRef = useRef(false)
  const id = useId()
  const { expireSession } = useAuth() ?? {}

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestRef.current?.abort()
    }
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [open])

  useLayoutEffect(() => {
    if (open) dialogRef.current.querySelector('[data-initial-focus]')?.focus()
  }, [open, confirming])

  function startConfirming() {
    setConfirming(true)
    setError('')
    setMessage('')
  }

  function close() {
    if (requestRef.current || copyPendingRef.current) return
    setOpen(false)
    setConfirming(false)
    setError('')
    setMessage('')
  }

  // Runs one invite request at a time. `task` resolves to { code, message }.
  async function runRequest(task, { isLoad = false } = {}) {
    if (requestRef.current || copyPendingRef.current) return
    const controller = new AbortController()
    requestRef.current = controller
    setBusy(true)
    setLoading(isLoad)
    setError('')
    setMessage('')
    // A regeneration may invalidate the previous code even if its response
    // cannot be read, so never leave a stale code available to copy.
    setCode('')
    try {
      const options = { baseUrl: import.meta.env.BASE_URL, signal: controller.signal }
      const result = await task(options)
      if (!controller.signal.aborted) {
        setCode(result.code)
        if (result.message) setMessage(result.message)
      }
    } catch (requestError) {
      if (controller.signal.aborted) return
      if (requestError.status === 401) {
        expireSession?.()
        return
      }
      setError(requestError.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) {
        setBusy(false)
        setLoading(false)
        setConfirming(false)
      }
    }
  }

  // Show the group's current code, generating one only if none exists yet.
  function loadCode() {
    return runRequest(async (options) => {
      const existing = await getStudyGroupInvite(groupId, options)
      if (existing) return { code: existing }
      return { code: await generateStudyGroupInvite(groupId, options), message: GENERATE_SUCCESS }
    }, { isLoad: true })
  }

  function regenerate() {
    return runRequest(async (options) => ({
      code: await generateStudyGroupInvite(groupId, options), message: GENERATE_SUCCESS,
    }))
  }

  function openDialog() {
    if (open) return
    setOpen(true)
    loadCode()
  }

  async function copy() {
    if (!code || requestRef.current || copyPendingRef.current) return
    copyPendingRef.current = true
    setCopying(true)
    setError('')
    setMessage('')
    try {
      await copyLink(code, inputRef.current, { isActive: () => mountedRef.current && dialogRef.current?.open })
      if (mountedRef.current) setMessage('Invite code copied')
    } catch {
      if (mountedRef.current) setError('Unable to copy the code. Select it and copy it manually.')
    } finally {
      copyPendingRef.current = false
      if (mountedRef.current) setCopying(false)
    }
  }

  return (
    <>
      <button type="button" onClick={openDialog} className={`${buttonClass} bg-[#6246c5] text-white hover:bg-[#5037ad]`}>Invite</button>
      {open && (
        <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={busy}
          className="m-auto max-h-[calc(100svh_-_32px)] w-[440px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#ddd8fa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40"
          onCancel={(event) => { event.preventDefault(); close() }}>
          <h2 id={`${id}-title`} className={`m-0 text-section ${confirming ? 'font-bold text-red-900' : 'font-semibold'}`}>{confirming ? 'Regenerate Invite' : code ? 'Invite Code' : 'Invite classmates'}</h2>
          <p id={`${id}-description`} className={`mt-content text-secondary leading-relaxed wrap-anywhere ${confirming ? 'text-red-700' : 'text-[#666]'}`}>
            {confirming
              ? <>Generate a new six-digit invitation code? <strong className="font-bold underline">Any previous code will stop working.</strong></>
              : <UserText>{`Share a six-digit code so classmates can join ${groupName}.`}</UserText>}
          </p>
          {!confirming && code && (
            <>
              <label htmlFor={`${id}-code`} className="mt-field mb-2 block text-label font-semibold">Invitation code</label>
              <input ref={inputRef} id={`${id}-code`} readOnly value={code} onFocus={(event) => event.currentTarget.select()}
                className="min-h-[48px] w-full min-w-0 rounded-md border border-[#bbb] bg-[#faf9ff] px-control-x py-control-y text-center font-mono text-page tracking-widest text-[#5037ad]" />
            </>
          )}
          {loading && <p role="status" className="mt-content text-secondary text-[#666]">Loading invite code…</p>}
          {error && <p role="alert" className="mt-content text-secondary text-red-800 wrap-anywhere">{error}</p>}
          {message && <p role="status" className="mt-content text-secondary text-[#5037ad]">{message}</p>}
          <div className="mt-field flex flex-wrap justify-end gap-content">
            <button type="button" data-initial-focus onClick={close} disabled={busy || copying} className={`${buttonClass} bg-white text-[#6246c5]`}>{confirming ? 'Cancel' : 'Close'}</button>
            {confirming ? (
              <button type="button" onClick={regenerate} disabled={busy || copying} className={`${buttonClass} bg-[#6246c5] text-white`}>
                {busy ? 'Generating…' : 'Confirm Generation'}
              </button>
            ) : (
              <>
                {!code && !busy && <button type="button" onClick={loadCode} disabled={copying} className={`${buttonClass} bg-[#6246c5] text-white`}>Try Again</button>}
                {code && <button type="button" onClick={startConfirming} disabled={copying} className={`${buttonClass} bg-white text-[#6246c5]`}>Regenerate</button>}
                {code && <button type="button" onClick={copy} disabled={copying} className={`${buttonClass} bg-[#6246c5] text-white`}>{copying ? 'Copying…' : 'Copy'}</button>}
              </>
            )}
          </div>
        </dialog>
      )}
    </>
  )
}
