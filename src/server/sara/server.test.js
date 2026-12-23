import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createSaraServer } from '../../../sara-server.js';

const SITE = 'https://menuz-8bha.onrender.com';
let asked = 0;
const server = createSaraServer({ callModel: async () => { asked++; throw new Error('busy'); } });
await new Promise((done) => server.listen(0, done));
after(() => server.close());
const url = `http://localhost:${server.address().port}`;
const chat = (body, headers = {}) => fetch(`${url}/api/sara/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const hello = { slug: 'le-plaisir', message: "what's popular", cart: [] };

test('answers the Menuz site', async () => {
  const res = await chat(hello);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), SITE);
  assert.ok((await res.json()).text);
});
test('answers the menuz.co.in address too', async () => assert.equal((await chat(hello, { Origin: 'https://menuz.co.in' })).headers.get('access-control-allow-origin'), 'https://menuz.co.in'));
test('other websites are not given access', async () => assert.equal((await chat(hello, { Origin: 'https://example.com' })).headers.get('access-control-allow-origin'), null));
test('the browser may ask first', async () => {
  const res = await fetch(`${url}/api/sara/chat`, { method: 'OPTIONS', headers: { Origin: SITE } });
  assert.equal(res.status, 204);
  assert.match(res.headers.get('access-control-allow-headers'), /content-type/i);
});
test('nonsense, huge messages and other pages are turned away', async () => {
  assert.equal((await chat('{oops')).status, 400);
  assert.equal((await chat({ ...hello, message: 'a'.repeat(40000) })).status, 413);
  assert.equal((await fetch(`${url}/api/state`)).status, 404);
  assert.equal((await fetch(`${url}/health`)).status, 200);
});
test('after 20 messages a minute from one visitor the model is left alone, and a faked address does not help', async () => {
  asked = 0;
  for (let i = 0; i < 30; i++) assert.equal((await chat({ ...hello, message: 'tell me about the soup' }, { 'X-Forwarded-For': `9.9.9.${i}, 1.2.3.4, 10.0.0.1` })).status, 200);
  assert.ok(asked > 0 && asked <= 40, `asked ${asked}`); // she may try twice for one message
  const before = asked;
  await chat({ ...hello, message: 'tell me about the soup' }, { 'X-Forwarded-For': '7.7.7.7, 1.2.3.4, 10.0.0.1' });
  assert.equal(asked, before);
});

test("the host's own visitor address wins when other addresses change on every message, as on Render", async () => {
  asked = 0;
  for (let i = 0; i < 26; i++) await chat({ ...hello, message: 'tell me about the soup' }, { 'CF-Connecting-IP': '5.6.7.8', 'X-Forwarded-For': `5.6.7.8, 172.71.0.${i}, 10.0.0.1` });
  assert.ok(asked > 0 && asked <= 40, `asked ${asked}`);
  const before = asked;
  await chat({ ...hello, message: 'tell me about the soup' }, { 'CF-Connecting-IP': '5.6.7.8', 'X-Forwarded-For': '172.71.9.9, 10.0.0.1' });
  assert.equal(asked, before);
});
