import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NoteCard from '../home/recent-notes/NoteCard'
import { getEditNotePath } from '../home/recent-notes/note-actions'
import { useAuth } from '../../AuthContext'
import { loadRecentNotes } from '../home/recent-notes/recent-notes'
import { getNotes } from './notes-list-api'
import { getOwnedNotes } from './note-ownership'
import { sortNotesByPin } from './note-pinning'
import { setNotePinned } from './note-pin-api'

const apiUrl = `${import.meta.env.BASE_URL}api/get_recent_notes.php`

function NotesList({ refreshKey = 0 }) {
  const navigate = useNavigate()
  const [notes, setNotes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [pinningNoteId, setPinningNoteId] = useState(null)
  const pinRequestInProgress = useRef(false)
  const [pinErrors, setPinErrors] = useState({})
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const userId = auth?.user?.user_id
  const activeUserIdRef = useRef(userId)
  activeUserIdRef.current = userId
  const [loadedForUserId, setLoadedForUserId] = useState(null)
  const visibleNotes = loadedForUserId === userId
    ? sortNotesByPin(notes)
    : []

  async function handleTogglePin(noteId, isPinned) {
    if (pinRequestInProgress.current) return
    if (loadedForUserId !== userId) return

    const requestUserId = userId

    const note = notes.find(
      (item) => String(item.note_id) === String(noteId)
    )
    if (!note) return

    pinRequestInProgress.current = true
    setPinningNoteId(noteId)
    setPinErrors((current) => ({ ...current, [noteId]: '' }))

    try {
      const result = await setNotePinned(noteId, isPinned)

      if (activeUserIdRef.current !== requestUserId) return

      setNotes((current) => current.map((item) =>
        String(item.note_id) === String(noteId)
          ? { ...item, is_pinned: result.is_pinned }
          : item
      ))
    } catch (err) {
      if (activeUserIdRef.current !== requestUserId) return

      if (err.status === 401 && expireSession) {
        expireSession()
        return
      }

      setPinErrors((current) => ({
        ...current,
        [noteId]: err.message || 'Failed to update pinned status.'
      }))
    } finally {
      pinRequestInProgress.current = false
      setPinningNoteId(null)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    async function fetchNotes() {
      setIsLoading(true)
      setNotes([])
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
          setNotes(getOwnedNotes(notes, { user_id: userId }))
          setLoadedForUserId(userId)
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
  }, [refreshKey, expireSession, userId])

  return (
    <section aria-label="My notes" className="mb-6">
      {isLoading && <p role="status">Loading notes...</p>}

      {error && <p role="alert" className="text-red-700">{error}</p>}

      {warning && (
        <p role="status" className="mb-3 text-sm text-[#666]">
          {warning}
        </p>
      )}

      {!isLoading && !error && visibleNotes.length === 0 && (
        <p className="text-[#666]">No notes found.</p>
      )}

      {!isLoading && visibleNotes.length > 0 && (
        <div className="grid gap-4">
          {visibleNotes.map((note) => (
            <NoteCard
              key={note.note_id}
              note={note}
              titleTag="h2"
              onEditNote={(noteId) =>
                navigate(getEditNotePath(noteId), { state: { from: 'notes' } })
              }
              onTogglePin={handleTogglePin}
              isPinning={String(pinningNoteId) === String(note.note_id)}
              pinError={pinErrors[note.note_id] || ''}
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
