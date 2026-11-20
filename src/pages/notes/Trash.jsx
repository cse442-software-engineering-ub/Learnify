import UserText from '../../components/UserText'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getTrashedNotes } from './trash-list-api'
import { deleteNotePermanently } from './delete-note-api'
import { recoverNote } from './recover-note-api'
import './Notes.css'

function Trash() {
  const [notes, setNotes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [noteToDelete, setNoteToDelete] = useState(null)
  const [countdown, setCountdown] = useState(5)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [restoringNoteId, setRestoringNoteId] = useState(null)
  const [restoreError, setRestoreError] = useState('')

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

  useEffect(() => {
    if (!noteToDelete) return

    setCountdown(5)

    const timer = setInterval(() => {
      setCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [noteToDelete])

  async function handleRestore(noteId) {
    if (restoringNoteId !== null || isDeleting || noteToDelete) return

    setRestoringNoteId(noteId)
    setRestoreError('')
    setSuccessMessage('')

    try {
      await recoverNote(noteId)

      setNotes((current) =>
        current.filter((note) => String(note.note_id) !== String(noteId))
      )

      setSuccessMessage('Note recovered successfully.')
    } catch (err) {
      if (err.status === 401 && expireSession) {
        expireSession()
        return
      }

      setRestoreError(err.message || 'Failed to restore note.')
    } finally {
      setRestoringNoteId(null)
    }
  }

  function openDeleteDialog(note) {
    setDeleteError('')
    setSuccessMessage('')
    setNoteToDelete(note)
  }

  function closeDeleteDialog() {
    if (isDeleting) return

    setNoteToDelete(null)
    setDeleteError('')
  }

  async function handlePermanentDelete() {
    if (!noteToDelete || countdown > 0 || isDeleting) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      await deleteNotePermanently(noteToDelete.note_id)

      setNotes((current) =>
        current.filter(
          (note) => String(note.note_id) !== String(noteToDelete.note_id)
        )
      )

      setSuccessMessage('Note permanently deleted.')
      setNoteToDelete(null)
    } catch (err) {
      if (err.status === 401 && expireSession) {
        expireSession()
        return
      }

      setDeleteError(err.message || 'Failed to permanently delete note.')
    } finally {
      setIsDeleting(false)
    }
  }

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

        <section className="min-w-0 rounded-lg border border-[#ddd] bg-white p-6">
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

          {successMessage && (
            <p role="status" className="mb-4 text-green-700">
              {successMessage}
            </p>
          )}

          {restoreError && (
            <p role="alert" className="mb-4 text-red-700">
              {restoreError}
            </p>
          )}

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
                <li key={note.note_id} className="min-w-0 py-3">
                  <h3
                    dir="auto"
                    title={note.title}
                    className="line-clamp-2 font-semibold wrap-anywhere"
                  >
                    <UserText>{note.title}</UserText>
                  </h3>

                  {note.body && (
                    <p
                      dir="auto"
                      className="mt-1 line-clamp-3 text-sm text-[#666] wrap-anywhere"
                    >
                      <UserText>{note.body}</UserText>
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleRestore(note.note_id)}
                      disabled={restoringNoteId !== null || isDeleting}
                      className="rounded-md border border-[#6246c5] bg-white px-4 py-2 text-[#6246c5] hover:bg-[#f3efff] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {String(restoringNoteId) === String(note.note_id)
                        ? 'Restoring...'
                        : 'Restore'}
                    </button>

                    <button
                      type="button"
                      onClick={() => openDeleteDialog(note)}
                      disabled={restoringNoteId !== null || isDeleting}
                      className="rounded-md border border-red-700 bg-white px-4 py-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Delete Permanently
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {noteToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="permanent-delete-title"
              className="max-h-full w-full min-w-0 max-w-[480px] overflow-y-auto rounded-xl border border-[#aaa] bg-white p-6 shadow-xl"
            >
              <h2
                id="permanent-delete-title"
                className="mb-4 text-section font-bold"
              >
                Permanently delete this note?
              </h2>

              <p dir="auto" className="mb-3 font-semibold wrap-anywhere">
                {noteToDelete.title}
              </p>

              <p className="mb-4 text-red-700">
                This note will be permanently deleted and cannot be recovered.
                This action cannot be undone.
              </p>

              <p role="status" className="mb-6 text-[#666]">
                {countdown > 0
                  ? `Please wait ${countdown} seconds before permanently deleting this note.`
                  : 'You can now permanently delete this note.'}
              </p>

              {deleteError && (
                <p role="alert" className="mb-4 text-red-700">
                  {deleteError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={closeDeleteDialog}
                  disabled={isDeleting}
                  className="rounded-md border border-[#d3cbea] bg-white px-5 py-3 text-[#6047b7] hover:bg-[#f3efff]"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handlePermanentDelete}
                  disabled={countdown > 0 || isDeleting}
                  className="rounded-md bg-red-700 px-5 py-3 text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isDeleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  )
}

export default Trash
