import { formatNotePreview } from './recent-notes'

const noteCardClass = 'min-w-0 rounded-[8px] border border-[#ddd] bg-white p-[12px] shadow-[0_2px_5px_rgba(0,0,0,0.04)] min-[701px]:min-h-[125px]'
const noteButtonClass = 'min-h-[23px] rounded-[5px] border border-[#ddd8fa] bg-white px-[9px] text-[8px] text-[#6245c4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] disabled:cursor-not-allowed disabled:opacity-50'

function NoteCard({ note, onViewNote, onEditNote, onMoreActions }) {
  return (
    <article className={noteCardClass}>
      <div className="flex min-w-0 items-center gap-[9px]">
        <div aria-hidden="true" className="flex size-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[#eeeaff] text-[#7657db]">▧</div>
        <h3 className="m-0 min-w-0 wrap-break-word text-[11px]">{note.title}</h3>
      </div>

      <p className="m-0 mt-[11px] mb-[9px] min-h-[24px] min-w-0 wrap-break-word text-[9px] leading-[1.35] text-[#666]">
        {formatNotePreview(note.body)}
      </p>

      <div className="flex flex-wrap items-center gap-[6px]">
        <button
          type="button"
          className={noteButtonClass}
          disabled={typeof onViewNote !== 'function'}
          onClick={() => onViewNote(note.note_id)}
        >
          View note
        </button>
        <button
          type="button"
          className={noteButtonClass}
          disabled={typeof onEditNote !== 'function'}
          onClick={() => onEditNote(note.note_id)}
        >
          Edit
        </button>
        <button
          type="button"
          aria-label={`More actions for ${note.title}`}
          className="min-h-[23px] rounded-[5px] border-0 bg-white px-[9px] text-[12px] text-[#111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={typeof onMoreActions !== 'function'}
          onClick={() => onMoreActions(note.note_id)}
        >
          •••
        </button>
      </div>
    </article>
  )
}

export default NoteCard
