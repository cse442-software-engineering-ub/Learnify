import assert from 'node:assert/strict'
import test from 'node:test'
import { splitLinks } from '../src/utils/linkify.js'

const links = (text) => splitLinks(text).filter((part) => part.type === 'link').map((part) => part.href)
const roundTrip = (text) => splitLinks(text).map((part) => part.value).join('')

test('http and https addresses become links and the text is unchanged', () => {
  const text = 'Read the syllabus at https://www.buffalo.edu before class.'
  assert.deepEqual(splitLinks(text), [
    { type: 'text', value: 'Read the syllabus at ' },
    { type: 'link', value: 'https://www.buffalo.edu', href: 'https://www.buffalo.edu' },
    { type: 'text', value: ' before class.' },
  ])
  assert.deepEqual(links('[test] link check https://example.com'), ['https://example.com'])
  assert.deepEqual(links('HTTP://EXAMPLE.COM/Path'), ['HTTP://EXAMPLE.COM/Path'])
})

test('trailing punctuation and unmatched brackets stay outside the link', () => {
  const text = 'See https://www.buffalo.edu, http://example.com. (also https://example.org/page?id=5)'
  assert.deepEqual(links(text), ['https://www.buffalo.edu', 'http://example.com', 'https://example.org/page?id=5'])
  assert.deepEqual(links('Wiki: https://en.wikipedia.org/wiki/Set_(mathematics).'), ['https://en.wikipedia.org/wiki/Set_(mathematics)'])
  assert.deepEqual(links('"https://example.com/a?b=1&c=2#top"!'), ['https://example.com/a?b=1&c=2#top'])
  assert.equal(roundTrip(text), text)
})

test('line breaks and long links are kept', () => {
  const text = `First line\nhttps://example.com/${'a'.repeat(100)}\nLast line`
  assert.deepEqual(links(text), [`https://example.com/${'a'.repeat(100)}`])
  assert.equal(roundTrip(text), text)
})

test('unsafe or incomplete addresses stay plain text', () => {
  for (const text of [
    'javascript:alert(1) and www.buffalo.edu and buffalo.edu',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com mailto:someone@example.com',
    'https:// and http:/// and https://',
    'https:///example.com and https://\\example.com',
    'user@https://example.com',
    'Just a normal sentence.',
  ]) {
    assert.deepEqual(links(text), [], text)
    assert.equal(roundTrip(text), text)
  }
  assert.deepEqual(splitLinks(''), [])
  assert.deepEqual(splitLinks(null), [])
})

test('HTML stays text and only the address inside it is a link', () => {
  const text = '<a href="https://example.com">click me</a> <b>bold</b>'
  assert.deepEqual(links(text), ['https://example.com'])
  assert.equal(roundTrip(text), text)
  assert.ok(splitLinks(text).some((part) => part.type === 'text' && part.value.includes('click me</a> <b>bold</b>')))
})
