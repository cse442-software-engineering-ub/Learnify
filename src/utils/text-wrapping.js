// Browsers cannot wrap inside a grapheme cluster, even with overflow-wrap:
// anywhere. Repeated spacing marks (such as U+0BCC) can create a very wide
// cluster. Split only unusually long repetitions; preserve ordinary language,
// emoji sequences, and the original text without inserting extra characters.
export function splitRepeatedSpacingMarks(text) {
  const parts = []
  let start = 0

  for (const match of text.matchAll(/(\p{Mc})\1{7,}/gu)) {
    parts.push(text.slice(start, match.index), ...Array.from(match[0]))
    start = match.index + match[0].length
  }

  parts.push(text.slice(start))
  return parts.filter(Boolean)
}

// Run after Markdown parsing so break elements never change Markdown syntax.
export function rehypeWrapRepeatedSpacingMarks() {
  function visit(node) {
    if (!node.children) return

    node.children = node.children.flatMap((child) => {
      if (child.type !== 'text') {
        visit(child)
        return [child]
      }

      return splitRepeatedSpacingMarks(child.value).flatMap((value, index) => [
        ...(index ? [{ type: 'element', tagName: 'wbr', properties: {}, children: [] }] : []),
        { type: 'text', value },
      ])
    })
  }

  return visit
}
