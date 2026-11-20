import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NoteCard from '../home/recent-notes/NoteCard'
import { useAuth } from '../../AuthContext'
import { loadRecentNotes } from '../home/recent-notes/recent-notes'
import { getNotes } from './notes-list-api'

const apiUrl = `${import.meta.env.BASE_URL}api/get_recent_notes.php`

function NotesList({ refreshKey = 0 }) {
  const navigate = useNavigate()
  const [notes, setNotes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const expireSession = useAuth()?.expireSession

  useEffect(() => {
    const controller = new AbortController()

    async function fetchNotes() {
      setIsLoading(true)
      setError('')
      setWarning('')

      try {
        let notes
        let warning = ''

        try {
          notes = await getNotes(controller.signal)
        } catch (err) {
          if (err.name === 'AbortError' || err.status === 401) {
            throw err
          }

          const result = await loadRecentNotes({
            apiUrl,
            signal: controller.signal,
          })

          notes = result.notes
          warning = 'Showing recent notes only. Full notes list is unavailable.'
        }

        if (!controller.signal.aborted) {
          setNotes(notes)
          setWarning(warning)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }
          setError('Failed to load notes.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void fetchNotes()
    return () => controller.abort()
  }, [refreshKey, reloadCount, expireSession])

  return (
    <section className="mb-6 rounded-lg border border-[#ddd] bg-white p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-section font-semibold">My Notes</h2>
        <button
          type="button"
          onClick={() => setReloadCount((count) => count + 1)}
          className="rounded-md border border-[#ddd] px-4 py-2"
        >
          Refresh
        </button>
      </div>

      {isLoading && <p role="status">Loading notes...</p>}

      {error && <p role="alert" className="text-red-700">{error}</p>}

      {warning && (
        <p role="status" className="mb-3 text-sm text-[#666]">
          {warning}
        </p>
      )}

      {!isLoading && !error && notes.length === 0 && (
        <p className="text-[#666]">No notes found.</p>
      )}

      {!isLoading && notes.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-2 min-[701px]:gap-content">
          {notes.map((note) => (
            <NoteCard
              key={note.note_id}
              note={note}
              onDeleted={(noteId) => {
                setNotes((current) =>
                  current.filter((item) => String(item.note_id) !== String(noteId))
                )
              }}
              onViewNote={(noteId) =>
                navigate(`/view-notes/${encodeURIComponent(noteId)}`, {
                  state: { from: 'notes' },
                })
              }
            />
          ))}
        </div>
      )}

    </section>
  )
}

export default NotesList
