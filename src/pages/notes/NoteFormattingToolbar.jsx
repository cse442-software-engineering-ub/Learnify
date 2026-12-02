const buttonClass =
  'rounded-md border border-[#d3cbea] bg-white px-3 py-2 text-sm text-[#6047b7] hover:bg-[#f3efff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4] disabled:cursor-not-allowed disabled:opacity-50'

function NoteFormattingToolbar({ onFormat, disabled = false }) {
  return (
    <div
      role="toolbar"
      aria-label="Note formatting"
      className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-[#ddd] bg-[#fafafa] p-2"
    >
      <button
        type="button"
        className={`${buttonClass} font-bold`}
        onClick={() => onFormat('bold')}
        disabled={disabled}
        aria-label="Bold"
        title="Bold"
      >
        B
      </button>

      <button
        type="button"
        className={`${buttonClass} italic`}
        onClick={() => onFormat('italic')}
        disabled={disabled}
        aria-label="Italic"
        title="Italic"
      >
        I
      </button>

      <label className="ml-1 text-sm text-[#555]" htmlFor="note-text-style">
        Text Style
      </label>

      <select
        id="note-text-style"
        aria-label="Text Style"
        defaultValue=""
        disabled={disabled}
        onChange={(event) => {
          if (event.target.value) {
            onFormat(event.target.value)
            event.target.value = ''
          }
        }}
        className="rounded-md border border-[#d3cbea] bg-white px-3 py-2 text-sm text-[#6047b7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6245c4]"
      >
        <option value="">Choose style</option>
        <option value="normal">Normal Text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>
    </div>
  )
}

export default NoteFormattingToolbar
