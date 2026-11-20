import UserText from '../../components/UserText'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getTrashedNotes } from './trash-list-api'
import './Notes.css'

function Trash() {
  const [notes, setNotes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const expireSession = useAuth()?.expireSession

  useEffect(() => {
    const controller = new AbortController()

    async function loadTrash() {
      setIsLoading(true)
      setError('')

      try {
        const result = await getTrashedNotes(controller.signal)

        if (!controller.signal.aborted) {
          setNotes(result)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err.status === 401 && expireSession) {
            expireSession()
            return
          }

          setNotes([])
          setError(err.message || 'Failed to load trashed notes.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadTrash()

    return () => controller.abort()
  }, [refreshKey, expireSession])

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-page font-bold">Trash</h1>

          <Link
            to="/notes"
            className="rounded-md bg-[#6246c5] px-5 py-3 text-white no-underline"
          >
            Back to Notes
          </Link>
        </div>

        <section className="rounded-lg border border-[#ddd] bg-white p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-section font-semibold">Trashed Notes</h2>

            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="rounded-md border border-[#ddd] px-4 py-2"
            >
              Refresh
            </button>
          </div>

          {isLoading && (
            <p role="status">Loading trashed notes...</p>
          )}

          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}

          {!isLoading && !error && notes.length === 0 && (
            <p className="text-[#666]">Trash is empty.</p>
          )}

          {!isLoading && !error && notes.length > 0 && (
            <ul className="divide-y divide-[#eee]">
              {notes.map((note) => (
                <li key={note.note_id} className="py-3">
                  <h3 className="font-semibold"><UserText>{note.title}</UserText></h3>
                  {note.body && (
                    <p className="mt-1 text-sm text-[#666]">
                      <UserText>{note.body}</UserText>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageLayout>
  )
}

export default Trash
