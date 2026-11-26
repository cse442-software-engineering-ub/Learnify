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
const rowFocusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]'
const rowActionClass = `inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-[7px] border bg-white px-control-x py-control-y text-label ${rowFocusClass}`

function ShareIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
}

function BookIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" /></svg>
}

function PencilIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
}

function TrashIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg>
}

function NoteCard({ note, titleTag: TitleTag = 'h3', onViewNote, onEditNote, onMoreActions, onDeleted }) {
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

  const shareButtonProps = {
    type: 'button',
    'aria-label': `Share ${note.title}`,
    'aria-haspopup': hasMoreOverride ? undefined : 'dialog',
    'aria-expanded': hasMoreOverride ? undefined : isShareOpen,
    'aria-controls': isShareOpen ? shareDialogId : undefined,
    onClick: handleShare,
  }

  return (
    <>
      <article className="flex min-w-0 gap-3 rounded-[8px] border border-[#ddd] bg-white p-3 shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:gap-4 min-[701px]:p-card">
        <div aria-hidden="true" className="flex size-[40px] shrink-0 items-center justify-center rounded-[8px] bg-[#eeeaff] min-[701px]:size-[52px]">
          <img src={notesIcon} alt="" className="block size-[22px] object-contain min-[701px]:size-[28px]" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <TitleTag className="m-0 min-w-0 wrap-anywhere text-section font-semibold"><UserText>{note.title}</UserText></TitleTag>
            <button
              {...shareButtonProps}
              className={`inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-[#6245c4] bg-white text-[#6245c4] hover:bg-[#eeeaff] ${rowFocusClass}`}
            >
              <ShareIcon />
            </button>
          </div>

          <p className="m-0 min-w-0 wrap-anywhere text-body leading-[1.5] text-[#888]">
            <UserText>{formatNotePreview(note.body)}</UserText>
          </p>

          {ownershipDenied && <p role="alert" className="text-red-700">{NOT_OWNER_MESSAGE}</p>}

          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              className={`${rowActionClass} border-[#6245c4] text-[#6245c4] hover:bg-[#eeeaff]`}
              onClick={handleView}
            >
              <BookIcon />
              View
            </button>
            {canManageNote && (
              <>
                <button
                  type="button"
                  className={`${rowActionClass} border-[#ddd] text-[#111] hover:bg-[#f5f5f5]`}
                  onClick={handleEdit}
                >
                  <PencilIcon />
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Move ${note.title} to trash`}
                  className={`inline-flex size-[40px] cursor-pointer items-center justify-center rounded-[7px] text-red-600 hover:bg-red-50 ${rowFocusClass}`}
                  onClick={openDeleteDialog}
                >
                  <TrashIcon />
                </button>
              </>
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
