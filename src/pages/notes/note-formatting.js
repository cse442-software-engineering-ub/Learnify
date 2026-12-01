const MAX_LENGTH = 4000

export function formatNoteText(text, start, end, format) {
  if (typeof text !== 'string') return null

  start = Math.max(0, Math.min(start, text.length))
  end = Math.max(start, Math.min(end, text.length))

  let result
  let selectionStart
  let selectionEnd

  if (format === 'bold' || format === 'italic') {
    const mark = format === 'bold' ? '**' : '*'
    const selected = text.slice(start, end)

    const countStarsBefore = (text.slice(0, start).match(/[*]+$/) || [''])[0].length
    const countStarsAfter = (text.slice(end).match(/^[*]+/) || [''])[0].length

    const surrounding = Math.min(countStarsBefore, countStarsAfter, 3)

    if (selected && surrounding > 0) {
      const currentBold = surrounding >= 2
      const currentItalic = surrounding % 2 === 1

      const nextBold = format === 'bold' ? !currentBold : currentBold
      const nextItalic = format === 'italic' ? !currentItalic : currentItalic

      const newCount = (nextBold ? 2 : 0) + (nextItalic ? 1 : 0)
      const newMarks = '*'.repeat(newCount)

      result = text.slice(0, start - surrounding) +
        newMarks + selected + newMarks +
        text.slice(end + surrounding)

      selectionStart = start - surrounding + newCount
      selectionEnd = selectionStart + selected.length
    } else if (
      selected.startsWith(mark) &&
      selected.endsWith(mark) &&
      selected.length >= mark.length * 2
    ) {
      const inner = selected.slice(mark.length, -mark.length)

      result = text.slice(0, start) + inner + text.slice(end)
      selectionStart = start
      selectionEnd = start + inner.length
    } else {
      const content = selected || (format === 'bold' ? 'bold text' : 'italic text')

      result = text.slice(0, start) + mark + content + mark + text.slice(end)
      selectionStart = start + mark.length
      selectionEnd = selectionStart + content.length
    }
  } else if (['normal', 'h1', 'h2', 'h3'].includes(format)) {
    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const lastSelected = end > start ? end - 1 : end
    const nextNewline = text.indexOf('\n', lastSelected)
    const lineEnd = nextNewline === -1 ? text.length : nextNewline
    const original = text.slice(lineStart, lineEnd)

    const prefix = format === 'normal'
      ? ''
      : '#'.repeat(Number(format[1])) + ' '

    const updated = original.split('\n').map((line) => {
      const clean = line.replace(/^#{1,6}[ \t]+/, '')
      return clean.trim() ? prefix + clean : line
    }).join('\n')

    result = text.slice(0, lineStart) + updated + text.slice(lineEnd)
    selectionStart = lineStart
    selectionEnd = lineStart + updated.length
  } else {
    return null
  }

  if (result.length > MAX_LENGTH) return null

  return { text: result, selectionStart, selectionEnd }
}
