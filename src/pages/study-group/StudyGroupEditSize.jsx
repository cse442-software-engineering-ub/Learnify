import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '../../AuthContext'
import { MAX_GROUP_SIZE, MIN_GROUP_SIZE, UPDATE_SUCCESS, updateStudyGroupSize } from './study-group-invite-api'
import { MAX_MEMBERS_LABEL, isUnlimitedMembers } from '../../study-groups'

const buttonClass = 'min-h-[40px] max-w-full cursor-pointer rounded-md border border-[#6246c5] px-control-x py-control-y text-label font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] disabled:cursor-wait disabled:opacity-60'

export default function StudyGroupEditSize({ groupId, maxMembers, memberCount, onUpdated }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const requestRef = useRef(null)
  const id = useId()
  const { expireSession } = useAuth() ?? {}
  // A group cannot shrink below the members it already has.
  const minimum = Math.max(MIN_GROUP_SIZE, memberCount ?? 0)

  useEffect(() => () => requestRef.current?.abort(), [])

  useLayoutEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    dialog.showModal()
    inputRef.current?.focus()
    inputRef.current?.select()
    return () => { if (dialog.open) dialog.close() }
  }, [open])

  function openDialog() {
    setValue(maxMembers == null ? '' : isUnlimitedMembers(maxMembers) ? MAX_MEMBERS_LABEL : String(maxMembers))
    setError('')
    setOpen(true)
  }

  function close() {
    if (requestRef.current) return
    setOpen(false)
    setError('')
  }

  async function save(event) {
    event.preventDefault()
    if (requestRef.current) return
    const trimmed = value.trim()
    const unlimited = isUnlimitedMembers(trimmed)
    const size = unlimited ? MAX_MEMBERS_LABEL : /^\d+$/.test(trimmed) ? Number(trimmed) : NaN
    if (!unlimited && Number.isSafeInteger(size) && size < MIN_GROUP_SIZE) {
      setError(`A study group must allow at least ${MIN_GROUP_SIZE} members.`)
      return
    }
    if (!unlimited && Number.isSafeInteger(size) && size < minimum) {
      setError(`Maximum members cannot be lower than the group's current ${minimum} members.`)
      return
    }
    if (!unlimited && (!Number.isSafeInteger(size) || size > MAX_GROUP_SIZE)) {
      setError(`Maximum members must be a whole number from ${minimum} to ${MAX_GROUP_SIZE}, or MAX.`)
      return
    }
    const controller = new AbortController()
    requestRef.current = controller
    setBusy(true)
    setError('')
    try {
      const updated = await updateStudyGroupSize(groupId, size, {
        baseUrl: import.meta.env.BASE_URL, signal: controller.signal,
      })
      if (controller.signal.aborted) return
      requestRef.current = null
      onUpdated?.(updated, UPDATE_SUCCESS)
      setOpen(false)
    } catch (requestError) {
      if (controller.signal.aborted) return
      if (requestError.status === 401) {
        expireSession?.()
        return
      }
      setError(requestError.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={openDialog} className={`${buttonClass} bg-white text-[#6246c5] hover:bg-[#eeeaff]`}>Edit</button>
      {open && (
        <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-busy={busy}
          className="m-auto max-h-[calc(100svh_-_32px)] w-[440px] max-w-[calc(100%_-_32px)] overflow-y-auto rounded-xl border border-[#ddd8fa] bg-white p-card text-[#111] shadow-xl backdrop:bg-black/40"
          onCancel={(event) => { event.preventDefault(); close() }}>
          <form onSubmit={save} noValidate>
            <h2 id={`${id}-title`} className="m-0 text-section font-semibold">Edit study group size</h2>
            <label htmlFor={`${id}-size`} className="mt-field mb-2 block text-label font-semibold">Maximum members</label>
            <div className="flex gap-content">
              <input ref={inputRef} id={`${id}-size`} type="text" inputMode="numeric"
                value={value} onChange={(event) => { setValue(event.target.value); setError('') }} disabled={busy}
                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
                className="min-h-[44px] w-full min-w-0 rounded-md border border-[#bbb] px-control-x py-control-y text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] aria-invalid:border-red-700" />
              <button type="button" aria-controls={`${id}-size`} disabled={busy}
                onClick={() => { setValue(MAX_MEMBERS_LABEL); setError('') }}
                className={`${buttonClass} shrink-0 bg-white text-[#6246c5] hover:bg-[#eeeaff]`}>Max</button>
            </div>
            {error && <p id={`${id}-error`} role="alert" className="mt-content text-secondary text-red-800 wrap-anywhere">{error}</p>}
            <div className="mt-field flex flex-wrap justify-end gap-content">
              <button type="button" onClick={close} disabled={busy} className={`${buttonClass} bg-white text-[#6246c5]`}>Cancel</button>
              <button type="submit" disabled={busy} className={`${buttonClass} bg-[#6246c5] text-white`}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  )
}
