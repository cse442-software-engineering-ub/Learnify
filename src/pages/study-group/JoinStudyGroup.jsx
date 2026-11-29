import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import PageLayout from '../../components/layout/PageLayout'
import { joinStudyGroupByCode } from './study-group-invite-api'

export default function JoinStudyGroup() {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const requestRef = useRef(null)
  const navigate = useNavigate()
  const { expireSession } = useAuth() ?? {}

  useEffect(() => () => requestRef.current?.abort(), [])

  async function join(event) {
    event.preventDefault()
    if (requestRef.current) return
    const controller = new AbortController()
    requestRef.current = controller
    setBusy(true)
    setError('')
    try {
      const result = await joinStudyGroupByCode(code, {
        baseUrl: import.meta.env.BASE_URL, signal: controller.signal,
      })
      if (!controller.signal.aborted) {
        // The destination loads its roster and count from the server; returning
        // to the list also fetches membership again instead of incrementing it.
        navigate(`/study-groups/${result.group_id}`, { state: { studyGroupMessage: result.message } })
      }
    } catch (requestError) {
      if (controller.signal.aborted) return
      if (requestError.status === 401) {
        expireSession?.()
        navigate('/login', { replace: true })
        return
      }
      setError(requestError.message)
    } finally {
      if (requestRef.current === controller) requestRef.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <PageLayout>
      <Link to="/study-group-list" className="mb-section inline-flex min-h-[40px] max-w-full items-center justify-center gap-2 rounded-md border border-[#ddd8fa] bg-white px-control-x py-control-y text-center text-label text-[#6246c5] no-underline hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#6246c5]">← Back to Study Groups</Link>
      <section className="max-w-xl">
        <h1 className="m-0 text-page font-bold">Join Study Group</h1>
        <p className="mt-content text-body text-[#666]">Enter the six-digit invitation code shared by your group administrator.</p>
        <form onSubmit={join} noValidate aria-busy={busy} className="mt-field rounded-lg border border-[#ddd8fa] bg-white p-card">
          <label htmlFor="study-group-invite-code" className="mb-2 block text-label font-semibold">Invitation code</label>
          <input id="study-group-invite-code" type="text" inputMode="numeric" autoComplete="off" autoCapitalize="none" spellCheck={false}
            value={code} onChange={(event) => { setCode(event.target.value); setError('') }} disabled={busy}
            aria-invalid={Boolean(error)} aria-describedby={`study-group-code-help${error ? ' study-group-code-error' : ''}`}
            className="min-h-[44px] w-full min-w-0 rounded-md border border-[#bbb] px-control-x py-control-y font-mono text-body tracking-widest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] aria-invalid:border-red-700" />
          <p id="study-group-code-help" className="mt-content text-secondary text-[#666]">Use all six digits, including any leading zeros.</p>
          {error && <p id="study-group-code-error" role="alert" className="mt-content rounded-md bg-red-50 p-content text-secondary text-red-800 wrap-anywhere">{error}</p>}
          <div className="mt-field flex justify-end">
            <button type="submit" disabled={busy} className="min-h-[44px] cursor-pointer rounded-md bg-[#6246c5] px-control-x py-control-y text-label font-semibold text-white hover:bg-[#5037ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246c5] disabled:cursor-wait disabled:opacity-60">{busy ? 'Joining…' : 'Join'}</button>
          </div>
        </form>
      </section>
    </PageLayout>
  )
}
