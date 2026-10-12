import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatNotePreview } from './recent-notes'
import { getEditNotePath, getViewNotePath } from './note-actions'
import NoteShareDialog from './NoteShareDialog'

const notesIcon = `${import.meta.env.BASE_URL}assets/Image (Notes).svg`
const noteCardClass = 'min-w-0 rounded-[8px] border border-[#ddd] bg-white p-[12px] shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:min-h-[125px]'
const noteButtonClass = 'min-h-[23px] cursor-pointer rounded-[5px] border border-[#ddd8fa] bg-white px-[9px] text-[8px] text-[#6245c4] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]'

function NoteCard({ note, onViewNote, onEditNote, onMoreActions }) {
  const navigate = useNavigate()
  const shareDialogId = useId()
  const [isShareOpen, setIsShareOpen] = useState(false)
  const hasMoreOverride = typeof onMoreActions === 'function'

  return (
    <>
      <article className={noteCardClass}>
        <div className="flex min-w-0 items-center gap-[9px]">
          <div aria-hidden="true" className="flex size-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[#eeeaff]">
            <img src={notesIcon} alt="" className="block size-[20px] object-contain" />
          </div>
          <h3 className="m-0 min-w-0 wrap-break-word text-[11px]">{note.title}</h3>
        </div>

        <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] min-w-0 wrap-break-word text-[9px] leading-[1.35] text-[#666]">
          {formatNotePreview(note.body)}
        </p>

        <div className="flex flex-wrap items-center gap-[6px]">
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
            aria-label={`More actions for ${note.title}`}
            aria-haspopup={hasMoreOverride ? undefined : 'dialog'}
            aria-expanded={hasMoreOverride ? undefined : isShareOpen}
            aria-controls={isShareOpen ? shareDialogId : undefined}
            className="min-h-[23px] cursor-pointer rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111] hover:bg-[#eeeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]"
            onClick={() => {
              if (hasMoreOverride) onMoreActions(note.note_id)
              else setIsShareOpen(true)
            }}
          >
            •••
          </button>
        </div>
      </article>
      {isShareOpen && <NoteShareDialog id={shareDialogId} note={note} onClose={() => setIsShareOpen(false)} />}
    </>
  )
}

export default NoteCard
