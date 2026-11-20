import UserText from '../../../components/UserText'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatNotePreview } from './recent-notes'
import { getEditNotePath, getViewNotePath } from './note-actions'
import NoteShareDialog from './NoteShareDialog'

const notesIcon = `${import.meta.env.BASE_URL}assets/Image (Notes).svg`
const noteCardClass = 'flex min-w-0 flex-col gap-2 rounded-[8px] border border-[#ddd] bg-white p-3 shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:gap-content min-[701px]:p-card'
const noteButtonClass = 'min-h-[36px] cursor-pointer rounded-[5px] border border-[#ddd8fa] bg-white px-control-x py-1.5 text-label text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] min-[701px]:min-h-[40px] min-[701px]:py-control-y'

function NoteCard({ note, onViewNote, onEditNote, onMoreActions }) {
  const navigate = useNavigate()
  const shareDialogId = useId()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const [deleteMessage, setDeleteMessage] = useState(false)
  const hasMoreOverride = typeof onMoreActions === 'function'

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
            onClick={() => setDeleteMessage(true)}
          >
            Delete
          </button>
          <button
            type="button"
            aria-label={`More actions for ${note.title}`}
            aria-haspopup={hasMoreOverride ? undefined : 'dialog'}
            aria-expanded={hasMoreOverride ? undefined : isShareOpen}
            aria-controls={isShareOpen ? shareDialogId : undefined}
            className="min-h-[36px] cursor-pointer rounded-[5px] border-0 bg-white px-control-x py-1.5 text-label text-[#111] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] min-[701px]:min-h-[40px] min-[701px]:py-control-y"
            onClick={() => {
              if (hasMoreOverride) onMoreActions(note.note_id)
              else setIsShareOpen(true)
            }}
          >
            •••
          </button>
        </div>
        {deleteMessage && (
          <p role="status" className="m-0 text-sm text-[#666]">
            Delete notes is not available yet.
          </p>
        )}
      </article>
      {isShareOpen && <NoteShareDialog id={shareDialogId} note={note} onClose={() => setIsShareOpen(false)} />}
    </>
  )
}

export default NoteCard
