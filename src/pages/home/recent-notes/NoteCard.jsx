import UserText from '../../../components/UserText'
import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatNotePreview } from './recent-notes'
import { getEditNotePath, getViewNotePath } from './note-actions'
import NoteShareDialog from './NoteShareDialog'
import { useAuth } from '../../../AuthContext'
import { trashNote } from '../../notes/trash-note-api'
import { NOT_OWNER_MESSAGE, isNoteOwner, isNotOwnerError } from '../../notes/note-ownership'

const notesIcon = `${import.meta.env.BASE_URL}assets/Image (Notes).svg`
const noteCardClass = 'flex min-w-0 flex-col gap-2 rounded-[8px] border border-[#ddd] bg-white p-3 shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:gap-content min-[701px]:p-card'
const noteButtonClass = 'min-h-[36px] cursor-pointer rounded-[5px] border border-[#ddd8fa] bg-white px-control-x py-1.5 text-label text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] min-[701px]:min-h-[40px] min-[701px]:py-control-y'

function NoteCard({ note, onViewNote, onEditNote, onMoreActions, onDeleted }) {
  const navigate = useNavigate()
  const shareDialogId = useId()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [countdown, setCountdown] = useState(5)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const [ownershipDenied, setOwnershipDenied] = useState(false)
  const canManageNote = !ownershipDenied && isNoteOwner(note, auth?.user)
  const hasMoreOverride = typeof onMoreActions === 'function'

  useEffect(() => {
    if (!showDeleteDialog) return

    setCountdown(5)

    const timer = setInterval(() => {
      setCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)

    return () => clearInterval(timer)
  }, [showDeleteDialog])

  function openDeleteDialog() {
    if (!canManageNote) return
    setDeleteError('')
    setShowDeleteDialog(true)
  }

  function closeDeleteDialog() {
    if (isDeleting) return
    setShowDeleteDialog(false)
    setDeleteError('')
  }

  async function handleMoveToTrash() {
    if (countdown > 0 || isDeleting || !canManageNote) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      await trashNote(note.note_id)
      setShowDeleteDialog(false)

      if (typeof onDeleted === 'function') {
        onDeleted(note.note_id)
      }
    } catch (err) {
      if (isNotOwnerError(err)) {
        setOwnershipDenied(true)
        setShowDeleteDialog(false)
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
    <>
      <article className={noteCardClass}>
        <div className="flex min-w-0 items-center gap-2 min-[701px]:gap-content">
          <div aria-hidden="true" className="flex size-[32px] shrink-0 items-center justify-center rounded-[6px] bg-[#eeeaff]">
            <img src={notesIcon} alt="" className="block size-[20px] object-contain" />
          </div>
          <h3 className="m-0 min-w-0 wrap-anywhere text-body font-semibold"><UserText>{note.title}</UserText></h3>
        </div>

        <p className="m-0 min-w-0 wrap-anywhere text-body leading-[1.5] text-[#666]">
          <UserText>{formatNotePreview(note.body)}</UserText>
        </p>

        {ownershipDenied && <p role="alert" className="text-red-700">{NOT_OWNER_MESSAGE}</p>}

        <div className="mt-auto flex flex-wrap items-center gap-2 min-[701px]:gap-content">
          <button
            type="button"
            className={noteButtonClass}
            onClick={() => {
              if (typeof onViewNote === 'function') onViewNote(note.note_id)
              else navigate(getViewNotePath(note.note_id))
            }}
          >
            View note
          </button>
          {canManageNote && (
            <>
              <button
                type="button"
                className={noteButtonClass}
                onClick={() => {
                  if (typeof onEditNote === 'function') onEditNote(note.note_id)
                  else navigate(getEditNotePath(note.note_id))
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={noteButtonClass}
                onClick={openDeleteDialog}
              >
                Move to Trash
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={`Share ${note.title}`}
            aria-haspopup={hasMoreOverride ? undefined : 'dialog'}
            aria-expanded={hasMoreOverride ? undefined : isShareOpen}
            aria-controls={isShareOpen ? shareDialogId : undefined}
            className={noteButtonClass}
            onClick={() => {
              if (hasMoreOverride) onMoreActions(note.note_id)
              else setIsShareOpen(true)
            }}
          >
            Share
          </button>
        </div>

      </article>
      {isShareOpen && <NoteShareDialog id={shareDialogId} note={note} onClose={() => setIsShareOpen(false)} />}

      {showDeleteDialog && canManageNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`delete-note-${shareDialogId}`}
            className="w-full max-w-[480px] rounded-xl border border-[#aaa] bg-white p-6 shadow-xl"
          >
            <h2
              id={`delete-note-${shareDialogId}`}
              className="mb-4 text-section font-bold"
            >
              Move this note to trash?
            </h2>

            <p className="mb-3 text-[#666]">{note.title}</p>

            <p role="status" className="mb-6 text-[#666]">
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
    </>
  )
}

export default NoteCard
