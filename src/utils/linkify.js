// Finds http(s) web addresses in plain user text. Everything else stays text,
// so callers render it through React and it is escaped as usual.
const URL_CANDIDATE = /(?<![\w@/.-])https?:\/\/(?![/\\])[^\s<>"'`]+/giu
const TRAILING_PUNCTUATION = /[.,;:!?'"*_~]$/u
const CLOSING_BRACKETS = { ')': '(', ']': '[', '}': '{' }

function count(text, character) {
  let total = 0
  for (const current of text) if (current === character) total += 1
  return total
}

// Sentence punctuation after a link is not part of it, and neither is a
// closing bracket unless the link opened one, e.g. https://en.wikipedia.org/wiki/A_(B).
function trimTrailing(candidate) {
  let url = candidate
  for (;;) {
    const last = url.at(-1)
    if (TRAILING_PUNCTUATION.test(url)) {
      url = url.slice(0, -1)
    } else if (CLOSING_BRACKETS[last] && count(url, last) > count(url, CLOSING_BRACKETS[last])) {
      url = url.slice(0, -1)
    } else {
      return url
    }
  }
}

function safeHref(url) {
  try {
    const parsed = new URL(url)
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname) return url
  } catch {
    // Not a valid address, so it stays plain text.
  }
  return null
}

// Returns [{ type: 'text', value }, { type: 'link', value, href }, ...].
// Joining every value gives back the original text exactly.
export function splitLinks(text) {
  if (typeof text !== 'string' || text === '') return []

  const parts = []
  let start = 0

  for (const match of text.matchAll(URL_CANDIDATE)) {
    const url = trimTrailing(match[0])
    const href = safeHref(url)
    if (!href) continue

    if (match.index > start) parts.push({ type: 'text', value: text.slice(start, match.index) })
    parts.push({ type: 'link', value: url, href })
    start = match.index + url.length
  }

  if (start < text.length) parts.push({ type: 'text', value: text.slice(start) })
  return parts
}
