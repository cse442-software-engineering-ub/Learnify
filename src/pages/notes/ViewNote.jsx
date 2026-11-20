import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'

import PageLayout from '../../components/layout/PageLayout'
import { useAuth } from '../../AuthContext'
import { getNote } from './view-note-api'
import { trashNote } from './trash-note-api'
import { NOT_OWNER_MESSAGE, isNoteOwner, isNotOwnerError } from './note-ownership'
import './Notes.css'
import UserText from '../../components/UserText'
import { rehypeWrapRepeatedSpacingMarks } from '../../utils/text-wrapping'

function ViewNote() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const fromNotes = location.state?.from === 'notes'
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const user = auth?.user
  const userId = user?.user_id
  const noteKey = `${userId}:${id}`

  const [note, setNote] = useState(null)
  const [loadedNoteKey, setLoadedNoteKey] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [countdown, setCountdown] = useState(5)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [ownerNotice, setOwnerNotice] = useState('')
  const isCurrentNote = Boolean(note) && loadedNoteKey === noteKey
  const canMoveToTrash = isCurrentNote && isNoteOwner(note, user)

  useEffect(() => {
    if (!showDeleteDialog) return

    setCountdown(5)

    const timer = setInterval(() => {
      setCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [showDeleteDialog])

  useEffect(() => {
    const controller = new AbortController()

    async function loadNote() {
      setIsLoading(true)
      setNote(null)
      setError('')
      setOwnerNotice('')
      setShowDeleteDialog(false)
      setDeleteError('')

      if (!/^[1-9]\d*$/.test(id || '')) {
        setError('Invalid note ID.')
        setIsLoading(false)
        return
      }

      try {
        const data = await getNote(id, controller.signal)

        if (!controller.signal.aborted) {
          if (typeof data.title !== 'string' || typeof data.body !== 'string') {
            throw new Error('Invalid note data received.')
          }

          setNote(data)
          setLoadedNoteKey(`${userId}:${id}`)
        }
      } catch (err) {
        if (!controller.signal.aborted && err.name !== 'AbortError') {
          if (err.status === 401 && !isNotOwnerError(err) && expireSession) {
            expireSession()
            return
          }

          setError(err.message || 'Failed to load note.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadNote()

    return () => controller.abort()
  }, [id, userId, expireSession])

  function openDeleteDialog() {
    if (!canMoveToTrash) return
    setDeleteError('')
    setShowDeleteDialog(true)
  }

  function closeDeleteDialog() {
    if (isDeleting) return
    setShowDeleteDialog(false)
    setDeleteError('')
  }

  async function handleMoveToTrash() {
    if (countdown > 0 || isDeleting || !canMoveToTrash) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      await trashNote(id)
      navigate('/notes', {
        state: { successMessage: 'Note moved to trash.' },
      })
    } catch (err) {
      if (isNotOwnerError(err)) {
        // The server says this is not the user's note: stay signed in, close
        // the dialog and stop offering the action.
        setNote((current) => (current ? { ...current, is_owner: false } : current))
        setShowDeleteDialog(false)
        setOwnerNotice(NOT_OWNER_MESSAGE)
        return
      }
      if (err.status === 401 && expireSession) {
        expireSession()
        return
      }
      setDeleteError(err.message || 'Failed to move note to trash.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-[800px]">
        <h1 className="mb-6 text-page font-bold">View Note</h1>

        <section className="rounded-lg border border-[#ddd] bg-white p-6">
          {isLoading && (
            <p role="status">Loading note...</p>
          )}

          {error && (
            <p role="alert" className="mb-4 text-red-700">
              {error}
            </p>
          )}

          {ownerNotice && (
            <p role="alert" className="mb-4 text-red-700">
              {ownerNotice}
            </p>
          )}

          {!isLoading && isCurrentNote && (
            <>
              <h2 className="mb-4 text-section font-semibold wrap-anywhere">
                <UserText>{note.title}</UserText>
              </h2>

              <div className="notes-markdown mb-6">
                <ReactMarkdown remarkPlugins={[remarkBreaks]} rehypePlugins={[rehypeWrapRepeatedSpacingMarks]}>{note.body}</ReactMarkdown>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={fromNotes ? "/notes" : "/home"}
              className="inline-block rounded-md bg-[#6246c5] px-5 py-3 text-white no-underline"
            >
              {fromNotes ? 'Back to Notes' : 'Back to Home'}
            </Link>

            {!isLoading && canMoveToTrash && (
              <button
                type="button"
                onClick={openDeleteDialog}
                className="rounded-md border border-[#ddd] bg-white px-5 py-3 text-red-700"
              >
                Move to Trash
              </button>
            )}
          </div>

          {showDeleteDialog && canMoveToTrash && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-note-title"
                className="w-full max-w-[480px] rounded-xl border border-[#aaa] bg-white p-6 shadow-xl"
              >
                <h2
                  id="delete-note-title"
                  className="mb-4 text-section font-bold"
                >
                  Are you sure you want to move this note to trash?
                </h2>

                <p className="mb-6 text-[#666]" role="status">
                  {countdown > 0
                    ? `Please wait ${countdown} seconds before moving this note to trash.`
                    : 'You can now move this note to trash.'}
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
                    onClick={handleMoveToTrash}
                    disabled={countdown > 0 || isDeleting}
                    className="rounded-md bg-red-700 px-5 py-3 text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDeleting ? 'Moving...' : 'Move to Trash'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </section>
      </div>
    </PageLayout>
  )
}

export default ViewNote
