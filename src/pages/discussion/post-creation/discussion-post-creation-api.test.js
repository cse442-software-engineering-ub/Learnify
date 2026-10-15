import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDiscussionPost, POST_CREATION_LIMITS } from './discussion-post-creation-api.js';

function mockFetch(context, implementation) {
  return context.mock.method(globalThis, 'fetch', implementation);
}

test('posts credentialed JSON to the deployment base and preserves nonblank text', async (context) => {
  const signal = new AbortController().signal;
  const fetch = mockFetch(context, async () => new Response('{"post_id":42}', { status: 201 }));
  const result = await createDiscussionPost({ courseId: '3148493', title: ' A title ', body: 'Hello, world!\n', baseUrl: '/learnify', signal });
  assert.deepEqual(result, { post_id: 42 });
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, '/learnify/api/post_discussion_post.php');
  assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'include');
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' });
  assert.equal(options.signal, signal);
  assert.deepEqual(JSON.parse(options.body), { course_id: 3148493, title: ' A title ', body: 'Hello, world!\n' });
});

test('serializes omitted, blank, and explicit null bodies as JSON null', async (context) => {
  const fetch = mockFetch(context, async () => new Response('', { status: 200 }));
  for (const fields of [{}, { body: '\n ' }, { body: null }]) {
    assert.deepEqual(await createDiscussionPost({ courseId: 1, title: 'Title', ...fields }), {});
    const [url, options] = fetch.mock.calls.at(-1).arguments;
    assert.equal(url, '/api/post_discussion_post.php');
    assert.deepEqual(JSON.parse(options.body), { course_id: 1, title: 'Title', body: null });
  }
});

test('rejects omitted, null, and whitespace-only titles before fetching', async (context) => {
  const fetch = mockFetch(context, async () => { throw new Error('Unexpected request'); });
  for (const title of [undefined, null, '', ' \n\t ', ' '.repeat(101)]) {
    await assert.rejects(createDiscussionPost({ courseId: 1, title, body: 'Hello' }), { message: 'Your post needs a title.', status: 400 });
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('accepts exact input limits and a 204 success', async (context) => {
  mockFetch(context, async () => new Response(null, { status: 204 }));
  assert.deepEqual(POST_CREATION_LIMITS, { title: 100, body: 500 });
  assert.deepEqual(await createDiscussionPost({ courseId: 2147483647, title: 'x'.repeat(100), body: 'y'.repeat(500) }), {});
});

test('rejects invalid course IDs and oversized or nontext fields before fetching', async (context) => {
  const fetch = mockFetch(context, async () => { throw new Error('Unexpected request'); });
  for (const courseId of [undefined, null, '', '1.5', 1.5, -1, 0, ' 1', true, {}, 2147483648, Number.MAX_SAFE_INTEGER]) {
    await assert.rejects(createDiscussionPost({ courseId }), { message: 'Invalid course ID.', status: 400 });
  }
  for (const fields of [{ title: 'x'.repeat(101) }, { body: 'x'.repeat(501) }, { title: 1 }, { body: {} }]) {
    await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title', ...fields }), { status: 400 });
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('surfaces JSON rejection messages, including errors inside HTTP 200 responses', async (context) => {
  const fetch = mockFetch(context, async () => new Response('{"error":"Course access denied"}', { status: 403 }));
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'Course access denied', status: 403 });
  fetch.mock.mockImplementation(async () => new Response('{"error":"Title rejected"}'));
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'Title rejected', status: 400 });
  fetch.mock.mockImplementation(async () => new Response('{"success":false,"message":"Posting is closed"}'));
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'Posting is closed', status: 400 });
});

test('recognizes HTTP and JSON authentication failures', async (context) => {
  const fetch = mockFetch(context, async () => new Response('<html>Unauthorized</html>', { status: 401 }));
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { status: 401 });
  for (const error of ['User not authenticated', 'Missing auth_token', 'Invalid or expired auth token']) {
    fetch.mock.mockImplementation(async () => new Response(JSON.stringify({ error })));
    await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'User not authenticated. Please log in again.', status: 401 });
  }
});

test('rejects nonempty invalid success responses and failed empty HTTP responses', async (context) => {
  const fetch = mockFetch(context, async () => new Response(''));
  for (const raw of ['<html>Missing endpoint</html>', '{bad json', 'null', 'true', '1', '"ok"', '[]']) {
    fetch.mock.mockImplementation(async () => new Response(raw));
    await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }));
  }
  fetch.mock.mockImplementation(async () => new Response('', { status: 500 }));
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'Could not create the post. Please try again.', status: 500 });
});

test('reports network failures with status zero and preserves cancellation', async (context) => {
  const fetch = mockFetch(context, async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), { message: 'Could not create the post. Please try again. Check your connection.', status: 0 });
  const abort = new DOMException('Cancelled', 'AbortError');
  fetch.mock.mockImplementation(async () => { throw abort; });
  await assert.rejects(createDiscussionPost({ courseId: 1, title: 'Title' }), (error) => error === abort);
});
