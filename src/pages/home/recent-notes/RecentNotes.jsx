import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import NoteCard from './NoteCard'
import { getOwnedNotes } from '../../notes/note-ownership'
import {
  loadRecentNotes,
  RECENT_NOTES_EMPTY_MESSAGE,
  RECENT_NOTES_LOAD_ERROR,
} from './recent-notes'

const defaultApiUrl = `${import.meta.env.BASE_URL}api/get_recent_notes.php`

export function RecentNotesSection({
  notes = [],
  isLoading = false,
  error = null,
  notesHref = '/notes',
  onViewNote,
  onEditNote,
  onMoreActions,
  onDeleted,
}) {
  return (
    <section aria-labelledby="recent-notes-heading" className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 min-[701px]:mb-content min-[701px]:gap-content">
        <h2 id="recent-notes-heading" className="m-0 text-section text-inherit">Recent Notes</h2>
        <Link to={notesHref} className="text-label text-[#6047c3] no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]">View all notes →</Link>
      </div>

      {error && <p role="alert" className="mb-content text-secondary text-red-700">{error}</p>}

      {isLoading ? (
        <p role="status" className="text-secondary text-[#666]">Loading recent notes…</p>
      ) : notes.length === 0 ? (
        <p className="text-secondary leading-relaxed text-[#666]">{RECENT_NOTES_EMPTY_MESSAGE}</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-2 min-[701px]:gap-content">
          {notes.map((note) => (
            <NoteCard
              key={note.note_id}
              note={note}
              onViewNote={onViewNote}
              onEditNote={onEditNote}
              onMoreActions={onMoreActions}
              onDeleted={onDeleted}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function RecentNotes({ apiUrl = defaultApiUrl, ...sectionProps }) {
  const [state, setState] = useState({ notes: [], isLoading: true, error: null, userId: null })
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const userId = auth?.user?.user_id

  useEffect(() => {
    const controller = new AbortController()
    setState({ notes: [], isLoading: true, error: null, userId })

    async function fetchNotes() {
      try {
        const result = await loadRecentNotes({ apiUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ ...result, notes: getOwnedNotes(result.notes, { user_id: userId }), isLoading: false, userId })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 && expireSession) {
            expireSession()
            return
          }
          setState({ notes: [], isLoading: false, error: RECENT_NOTES_LOAD_ERROR, userId })
        }
      }
    }

    void fetchNotes()
    return () => controller.abort()
  }, [apiUrl, expireSession, userId])

  function handleDeleted(noteId) {
    setState((current) => ({
      ...current,
      notes: current.notes.filter(
        (note) => String(note.note_id) !== String(noteId)
      ),
    }))
  }

  return (
    <RecentNotesSection
      {...sectionProps}
      {...state}
      notes={state.userId === userId ? state.notes : []}
      isLoading={state.isLoading || state.userId !== userId}
      onDeleted={handleDeleted}
    />
  )
}

export default RecentNotes
