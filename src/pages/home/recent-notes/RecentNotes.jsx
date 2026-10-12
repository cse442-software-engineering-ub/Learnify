import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../AuthContext'
import NoteCard from './NoteCard'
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
}) {
  return (
    <section aria-labelledby="recent-notes-heading" className="min-w-0">
      <div className="mb-[10px] flex items-center justify-between gap-3">
        <h2 id="recent-notes-heading" className="m-0 text-[13px] text-inherit min-[701px]:text-[16px]">Recent Notes</h2>
        <Link to={notesHref} className="shrink-0 text-[9px] text-[#6047c3] no-underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#684dc9]">View all notes →</Link>
      </div>

      {error && <p role="alert" className="mb-3 text-[11px] text-red-700">{error}</p>}

      {isLoading ? (
        <p role="status" className="text-[11px] text-[#666]">Loading recent notes…</p>
      ) : notes.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-[#666]">{RECENT_NOTES_EMPTY_MESSAGE}</p>
      ) : (
        <div className="grid gap-[12px] min-[701px]:grid-cols-2">
          {notes.map((note) => (
            <NoteCard
              key={note.note_id}
              note={note}
              onViewNote={onViewNote}
              onEditNote={onEditNote}
              onMoreActions={onMoreActions}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function RecentNotes({ apiUrl = defaultApiUrl, ...sectionProps }) {
  const [state, setState] = useState({ notes: [], isLoading: true, error: null })
  const expireSession = useAuth()?.expireSession

  useEffect(() => {
    const controller = new AbortController()
    setState({ notes: [], isLoading: true, error: null })

    async function fetchNotes() {
      try {
        const result = await loadRecentNotes({ apiUrl, signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ ...result, isLoading: false })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          if (error.status === 401 && expireSession) {
            expireSession()
            return
          }
          setState({ notes: [], isLoading: false, error: RECENT_NOTES_LOAD_ERROR })
        }
      }
    }

    void fetchNotes()
    return () => controller.abort()
  }, [apiUrl, expireSession])

  return <RecentNotesSection {...sectionProps} {...state} />
}

export default RecentNotes
