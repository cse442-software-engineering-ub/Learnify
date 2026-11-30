import UserText from '../../../components/UserText'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatNotePreview } from './recent-notes'
import { getEditNotePath, getViewNotePath } from './note-actions'
import NoteShareDialog from './NoteShareDialog'
import { useAuth } from '../../../AuthContext'
import { trashNote } from '../../notes/trash-note-api'
import { NOT_OWNER_MESSAGE, isNoteOwner, isNotOwnerError } from '../../notes/note-ownership'

const notesIcon = `${import.meta.env.BASE_URL}assets/Image (Notes).svg`
const noteButtonClass = 'min-h-[36px] cursor-pointer rounded-[5px] border border-[#ddd8fa] bg-white px-control-x py-1.5 text-label text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] min-[701px]:min-h-[40px] min-[701px]:py-control-y'

function TrashIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function NoteCard({
  note,
  titleTag: TitleTag = 'h3',
  onViewNote,
  onEditNote,
  onMoreActions,
  onDeleted,
  onTogglePin,
  isPinning = false,
  pinError = ''
}) {
  const navigate = useNavigate()
  const shareDialogId = useId()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const auth = useAuth()
  const expireSession = auth?.expireSession
  const [ownershipDenied, setOwnershipDenied] = useState(false)
  const canManageNote = !ownershipDenied && isNoteOwner(note, auth?.user)
  const hasMoreOverride = typeof onMoreActions === 'function'
  const showPinControls = typeof onTogglePin === 'function'
  const isPinned = note.is_pinned === true || note.is_pinned === 1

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
    if (isDeleting || !canManageNote) return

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

  function handleView() {
    if (typeof onViewNote === 'function') onViewNote(note.note_id)
    else navigate(getViewNotePath(note.note_id))
  }

  function handleEdit() {
    if (typeof onEditNote === 'function') onEditNote(note.note_id)
    else navigate(getEditNotePath(note.note_id))
  }

  function handleShare() {
    if (hasMoreOverride) onMoreActions(note.note_id)
    else setIsShareOpen(true)
  }

  return (
    <>
      <article className="flex min-w-0 gap-3 rounded-[8px] border border-[#ddd] bg-white p-3 shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:gap-4 min-[701px]:p-card">
        <div aria-hidden="true" className="flex size-[40px] shrink-0 items-center justify-center rounded-[8px] bg-[#eeeaff] min-[701px]:size-[52px]">
          <img src={notesIcon} alt="" className="block size-[22px] object-contain min-[701px]:size-[28px]" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <TitleTag className="m-0 min-w-0 wrap-anywhere text-section font-semibold">
              <UserText>{note.title}</UserText>
            </TitleTag>
            {showPinControls && isPinned && (
              <span className="rounded-md bg-[#eeeaff] px-2 py-1 text-xs font-semibold text-[#6245c4]">
                Pinned
              </span>
            )}
          </div>

          <p className="m-0 min-w-0 wrap-anywhere text-body leading-[1.5] text-[#888]">
            <UserText>{formatNotePreview(note.body)}</UserText>
          </p>

          {ownershipDenied && <p role="alert" className="text-red-700">{NOT_OWNER_MESSAGE}</p>}

            {showPinControls && pinError && (
              <p role="alert" className="text-sm text-red-700">
                {pinError}
              </p>
            )}

          <div className="mt-2 flex flex-wrap items-center gap-2 min-[701px]:gap-content">
            <button
              type="button"
              className={noteButtonClass}
              onClick={handleView}
            >
              View note
            </button>
            {canManageNote && (
              <button
                type="button"
                className={noteButtonClass}
                onClick={handleEdit}
              >
                Edit
              </button>
            )}
            <button
              type="button"
              aria-label={`Share ${note.title}`}
              aria-haspopup={hasMoreOverride ? undefined : 'dialog'}
              aria-expanded={hasMoreOverride ? undefined : isShareOpen}
              aria-controls={isShareOpen ? shareDialogId : undefined}
              className={noteButtonClass}
              onClick={handleShare}
            >
              Share
            </button>
            {showPinControls && canManageNote && (
              <button
                type="button"
                className={noteButtonClass}
                onClick={() => onTogglePin(note.note_id, !isPinned)}
                disabled={isPinning || isDeleting}
                aria-pressed={isPinned}
                aria-label={`${isPinned ? 'Unpin' : 'Pin'} ${note.title}`}
              >
                {isPinning ? 'Saving...' : isPinned ? 'Unpin' : 'Pin'}
              </button>
            )}

            {canManageNote && (
              <button
                type="button"
                aria-label={`Move ${note.title} to trash`}
                title="Move to Trash"
                className="inline-flex size-[36px] cursor-pointer items-center justify-center rounded-[5px] text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] min-[701px]:size-[40px]"
                onClick={openDeleteDialog}
              >
                <TrashIcon />
              </button>
            )}
          </div>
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

            <p className="mb-6 text-[#666]">
              You can restore it from Trash later.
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
                disabled={isDeleting}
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
