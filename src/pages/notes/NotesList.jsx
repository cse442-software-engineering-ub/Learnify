import UserText from '../../components/UserText'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../AuthContext'
import { loadRecentNotes } from '../home/recent-notes/recent-notes'
import { getNotes } from './notes-list-api'

const apiUrl = `${import.meta.env.BASE_URL}api/get_recent_notes.php`

function NotesList({ refreshKey = 0 }) {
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
        <ul className="divide-y divide-[#eee]">
          {notes.map((note) => (
            <li key={note.note_id} className="py-3">
              <Link
                to={`/view-notes/${note.note_id}`}
                className="font-semibold text-[#6047c3]"
              >
                <UserText>{note.title}</UserText>
              </Link>
              {note.body && (
                <p className="mt-1 text-sm text-[#666]"><UserText>{note.body}</UserText></p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default NotesList
