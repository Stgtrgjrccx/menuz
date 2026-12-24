import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { callModel } from './llm.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
Object.assign(process.env, { SARA_LLM_URL: 'http://llm.test/v1', SARA_LLM_KEY: 'k', SARA_LLM_MODEL: 'first, second' });
const ok = (content) => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) });
function answers(byModel) {
  const asked = [];
  globalThis.fetch = async (_url, { body, signal }) => { const { model } = JSON.parse(body); asked.push(model); return byModel[model](signal); };
  return asked;
}
const hang = (signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));

test('the first model answers: the backup is not asked', async () => {
  const asked = answers({ first: () => ok('hi'), second: () => ok('no') });
  assert.equal(await callModel([]), 'hi');
  assert.deepEqual(asked, ['first']);
});
test('the first model is busy: the backup answers', async () => {
  const asked = answers({ first: () => ({ ok: false, status: 503 }), second: () => ok('hi') });
  assert.equal(await callModel([]), 'hi');
  assert.deepEqual(asked, ['first', 'second']);
});
test('a stuck request: the same model and the backup are asked together, and the first answer wins', async () => {
  let n = 0;
  const asked = answers({ first: (signal) => (n++ ? ok('hi') : hang(signal)), second: hang });
  assert.equal(await callModel([], { waitMs: 20 }), 'hi');
  assert.deepEqual(asked, ['first', 'first', 'second']);
});
test('the first model hangs twice: the backup answers', async () => {
  const asked = answers({ first: hang, second: () => ok('hi') });
  assert.equal(await callModel([], { waitMs: 20 }), 'hi');
  assert.deepEqual(asked, ['first', 'first', 'second']);
});
test('a slow first answer still counts, and the others are stopped', async () => {
  let stopped = 0;
  let n = 0;
  answers({ first: (signal) => { signal.addEventListener('abort', () => stopped++); return n++ ? hang(signal) : new Promise((r) => setTimeout(() => r(ok('slow')), 70)); }, second: hang });
  assert.equal(await callModel([], { waitMs: 50 }), 'slow');
  assert.ok(stopped >= 1);
});
test('all busy: an error, so she uses her own suggestions', async () => {
  answers({ first: () => ({ ok: false, status: 503 }), second: () => ({ ok: false, status: 429 }) });
  await assert.rejects(callModel([]), /429/);
});
test('the caller gave up: the backup is not asked', async () => {
  const asked = answers({ first: hang, second: () => ok('hi') });
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 20);
  await assert.rejects(callModel([], { signal: stop.signal }));
  assert.deepEqual(asked, ['first']);
});
test('both busy after the first got stuck: the first may still answer', async () => {
  let n = 0;
  const busy = () => ({ ok: false, status: 503 });
  answers({ first: () => (n++ ? busy() : new Promise((r) => setTimeout(() => r(ok('late')), 60))), second: busy });
  assert.equal(await callModel([], { waitMs: 20 }), 'late');
});
