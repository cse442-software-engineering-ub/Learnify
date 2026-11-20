import assert from 'node:assert/strict'
import test from 'node:test'
import { getNoteOwnerId, isNoteOwner, isNotOwnerError } from '../src/pages/notes/note-ownership.js'

const alex = { user_id: 12 }

test('the owner id is read from the note response', () => {
  assert.equal(getNoteOwnerId({ id: 5, author_id: 12 }), 12)
  assert.equal(getNoteOwnerId({ id: 5, author_id: '12' }), 12)
  assert.equal(getNoteOwnerId({ id: 5, user_id: 12 }), 12)
  for (const data of [{ id: 5 }, { author_id: 0 }, { author_id: -3 }, { author_id: '1.5' }, { author_id: 'abc' }, null]) {
    assert.equal(getNoteOwnerId(data), null)
  }
})

test('only a confirmed owner may move the note to trash', () => {
  assert.equal(isNoteOwner({ author_id: 12 }, alex), true)
  assert.equal(isNoteOwner({ author_id: 99 }, alex), false)
  assert.equal(isNoteOwner({ is_owner: true, author_id: 99 }, alex), true)
  assert.equal(isNoteOwner({ is_owner: false, author_id: 12 }, alex), false)
})

test('missing owner information or user hides the action', () => {
  assert.equal(isNoteOwner({ author_id: null, is_owner: null }, alex), false)
  assert.equal(isNoteOwner({ author_id: 12 }, null), false)
  assert.equal(isNoteOwner({ author_id: 12 }, { user_id: 0 }), false)
  assert.equal(isNoteOwner(null, alex), false)
})

test('ownership errors are told apart from an expired session', () => {
  const error = (status, message) => Object.assign(new Error(message), { status })
  assert.equal(isNotOwnerError(error(403, 'Forbidden')), true)
  assert.equal(isNotOwnerError(error(401, 'Unauthorized: you do not own this note')), true)
  assert.equal(isNotOwnerError(error(401, 'User not authenticated')), false)
  assert.equal(isNotOwnerError(error(404, 'Note not found')), false)
  assert.equal(isNotOwnerError(error(500, 'Server error')), false)
  assert.equal(isNotOwnerError(null), false)
})
