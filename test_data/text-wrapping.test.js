import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ReactMarkdown from 'react-markdown'
import {
  rehypeWrapRepeatedSpacingMarks,
  splitRepeatedSpacingMarks,
} from '../src/utils/text-wrapping.js'

test('ordinary language and emoji do not gain break opportunities', () => {
  for (const text of [
    'Welcome back, Alex Student',
    'W'.repeat(500),
    'தமிழ் கௌ',
    '👨‍👩‍👧‍👦 🏳️‍🌈',
    'e\u0301'.repeat(20),
    '\u0bcc'.repeat(7),
  ]) {
    assert.deepEqual(splitRepeatedSpacingMarks(text), [text])
  }
})

test('pathological spacing-mark repetitions can wrap without changing text', () => {
  const text = `Before ${'\u0bcc'.repeat(500)} after ${'\u093e'.repeat(20)}.`
  const parts = splitRepeatedSpacingMarks(text)
  assert.equal(parts.join(''), text)
  assert.ok(parts.length > 500)
  assert.ok(parts.every(part => !part.includes('\u0bcc\u0bcc')))
  assert.deepEqual(splitRepeatedSpacingMarks(''), [])
})

test('Markdown keeps formatting and original text while allowing mark runs to wrap', () => {
  const text = '\u0bcc'.repeat(50)
  const source = `**Heading**\n\n${text}\n\n\`${text}\`\n\n\`\`\`txt\n${text}\n\`\`\``
  const html = renderToStaticMarkup(createElement(ReactMarkdown, {
    rehypePlugins: [rehypeWrapRepeatedSpacingMarks],
  }, source))
  assert.ok(html.includes('<strong>Heading</strong>'))
  assert.ok(html.includes('<pre><code class="language-txt">'))
  assert.ok(html.includes('<wbr/>'))
  const renderedText = html.replace(/<[^>]*>/g, '')
  assert.equal(renderedText.match(/\u0bcc/g).length, 150)
  assert.ok(renderedText.includes(text))
  assert.ok(!renderedText.includes('\u200b'))
})
