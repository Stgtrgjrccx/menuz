/**
 * Uses Sara's trial chat the way a diner would, with a stand-in for the language model.
 * Run: npm run build:customer && node src/tests/sara-chat.e2e.mjs   (needs ports 4000, 4999 and 5180 free)
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../..');
const dist = path.join(root, 'dist-customer');
const shots = process.env.SHOTS;
const SITE = 'http://localhost:5180/#/r/le-plaisir/menu';
const id = (n) => `item-le-plaisir-${n}`;
const asked = [];

const model = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c)).on('end', () => {
    const { messages } = JSON.parse(body);
    const last = messages.at(-1).content;
    const offer = messages[0].content.match(/suggest this one dish and show it as a card: (\S+)/)?.[1];
    asked.push(last);
    const say = (o) => ({ text: 'Of course.', cards: [], callWaiter: false, declinedLast: false, chips: [], ...o });
    const reply = /popular/i.test(last)
      ? say({ text: 'These two are what most guests come back for.', cards: [{ dishId: id('x9'), reason: 'Creamy and comforting.' }, { dishId: id('x7'), reason: 'Slow cooked and warming.' }], chips: ['Something lighter?'] })
      : /add that/i.test(last) ? say({ text: 'Lovely.', add: [{ dishId: id('x9'), qty: 2 }] })
      : offer ? say({ text: 'This would sit nicely beside it.', cards: [{ dishId: offer, reason: 'A lovely match.' }] }) : say({});
    setTimeout(() => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] })); }, 700);
  });
}).listen(4999);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const site = createServer((req, res) => {
  const asset = new URL(req.url, SITE).pathname;
  let file = path.join(dist, asset);
  if (!existsSync(file) || !statSync(file).isFile()) file = path.join(dist, 'index.html');
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  createReadStream(file).pipe(res);
}).listen(5180);

const api = spawn('node', ['sara-server.js'], {
  cwd: root, stdio: 'ignore',
  env: { ...process.env, PORT: 4000, SARA_LLM_URL: 'http://localhost:4999/v1', SARA_LLM_KEY: 'test', SARA_LLM_MODEL: 'test', NO_PROXY: 'localhost', TMPDIR: mkdtempSync(path.join(tmpdir(), 'sara-')) },
});

const browser = await chromium.launch();
let failed = 0;
const errors = [];
let phones = 0;
async function open(query = '?browse=1&sara=trial', viewport = { width: 390, height: 844 }, slug = 'le-plaisir') {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce', extraHTTPHeaders: { 'cf-connecting-ip': `10.0.0.${++phones}` } }); // each test is its own visitor
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.route(/\/api\/(state|events)/, (r) => r.abort()); // no live sync overwriting what a test sets up
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(SITE.replace('le-plaisir', slug) + query, { waitUntil: 'domcontentloaded' });
  return page;
}
/** A phone at a real table: stands in for the database and remembers what it was asked. */
async function atTable(query, answers = {}) {
  const page = await open('?browse=1');
  const calls = [];
  const db = {
    open_table: { table_id: 't9', label: 'Table 9', section: 'Main', capacity: 4, restaurant_id: 'le-plaisir' },
    table_status: { approved: true }, call_waiter: true, place_order: '11111111-1111-1111-1111-111111111111', my_orders: [], ...answers,
  };
  await page.context().route(/\/rest\/v1\/rpc\//, (r) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers });
    const name = new URL(r.request().url()).pathname.split('/').pop();
    calls.push([name, r.request().postDataJSON()]);
    if (db[name] === 'down') return r.abort();
    return r.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(db[name] ?? null) });
  });
  const visit = async (q) => { await page.goto('about:blank'); await page.goto(SITE + q, { waitUntil: 'domcontentloaded' }); };
  if (query) { await visit(query); await page.getByRole('button', { name: 'Open Sara' }).waitFor(); }
  await visit('?t=secret');
  await page.getByText(/Table 9/).first().waitFor();
  return { page, db, calls, did: (name) => calls.filter(([n]) => n === name).map(([, b]) => b) };
}
async function openChat(page) {
  await page.getByRole('button', { name: /Ask Saरा AI/ }).click();
  await sara(page).getByRole('textbox').waitFor();
}
/** Orders the pasta through Sara and sends it the usual way. */
async function orderPasta(page) {
  await openChat(page);
  await say(page, 'What is popular?');
  await sara(page).locator(`[data-dish="${id('x9')}"]`).getByRole('button', { name: /^Add / }).click();
  await sara(page).getByText('Your order: 1 x Three Cheese White Pasta').waitFor();
  await sara(page).locator(`[data-dish="${id('x5')}"]`).waitFor(); // her pairing has arrived
  await sara(page).getByRole('button', { name: 'Check and send' }).click();
  await page.getByRole('button', { name: /Order to Kitchen/ }).click();
  await page.getByRole('button', { name: 'Back to Menu' }).click();
}
const look = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // the phone is woken up
const sara = (page) => page.getByRole('dialog', { name: 'Chat with Sara' });
async function chat(query, viewport) {
  const page = await open(query, viewport);
  await page.getByRole('button', { name: /Ask Saरा AI/ }).click();
  await sara(page).getByRole('textbox').waitFor();
  return page;
}
async function say(page, text) {
  const n = await sara(page).locator('[data-from=sara]').count();
  await sara(page).getByRole('textbox').fill(text);
  await sara(page).getByRole('button', { name: 'Send' }).click();
  await sara(page).locator('[data-from=sara]').nth(n).waitFor();
}
let free = 7; // pages open at once
const waiting = [];
async function test(name, fn) {
  let page;
  if (free) free--; else await new Promise((go) => waiting.push(go));
  try { page = await fn(); console.log('ok   ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '\n      ', e.message.split('\n').slice(0, 6).join('\n       ')); }
  await page?.context?.().close();
  if (waiting.length) waiting.shift()(); else free++;
}
const shot = (page, name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`) });

for (let i = 0; i < 40; i++) { try { await fetch('http://localhost:4000/health'); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }

await Promise.all([
  test('other restaurants, and a phone with sara=off, keep the old chat', async () => {
    const other = await open('?browse=1', undefined, 'paasha-jw-marriott');
    const off = await open('?browse=1&sara=off');
    for (const page of [other, off]) {
      await page.getByRole('button', { name: /Ask Saरा AI/ }).click();
      await page.getByText(/dining concierge/).waitFor();
      assert.equal(await sara(page).count() + await page.getByRole('button', { name: 'Open Sara' }).count(), 0);
    }
    await other.context().close();
    return off;
  }),
  test('every diner, no table: she helps choose, but nothing can be ordered and nobody is called', async () => {
    const page = await chat('?browse=1');
    assert.equal(await sara(page).getByText(/Trial/).count(), 0);
    await say(page, 'What is popular?');
    await sara(page).locator('[data-dish]').first().waitFor();
    assert.equal(await sara(page).getByRole('button', { name: /^Add / }).count(), 0);
    await shot(page, '10-everyone');
    await say(page, 'ok add that white pasta, two please');
    await sara(page).getByText("To order, please scan your table's QR code.").waitFor();
    await say(page, 'is this nut free?');
    await sara(page).getByText("I can't call the team from here. Please ask them at the restaurant.").waitFor();
    assert.equal(await page.getByRole('alertdialog').count(), 0);
    await sara(page).getByRole('button', { name: 'Scan to order' }).first().click();
    await sara(page).waitFor({ state: 'detached' });
    return page;
  }),
  test('iPhone: nothing sits under the clock, and Sara stands clear of the bottom bar', async () => {
    const page = await open('?browse=1', { width: 393, height: 852 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
    const fab = await page.getByRole('button', { name: 'Open Sara' }).boundingBox();
    const bar = await page.locator('nav.glass-dock').boundingBox();
    const share = await page.getByRole('button', { name: 'Share', exact: true }).last().boundingBox();
    assert.ok(fab.y + fab.height <= bar.y - 4, `Sara ends at ${fab.y + fab.height}, the bar starts at ${bar.y}`);
    assert.ok(Math.abs(fab.y + fab.height / 2 - (share.y + share.height / 2)) < 30, 'level with Share');
    await shot(page, '11-iphone-menu');
    await page.evaluate(() => { const l = [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 900 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? document.scrollingElement; l.scrollTop = 900; });
    await page.waitForTimeout(500);
    const arrow = await page.getByRole('button', { name: 'Back to top' }).boundingBox();
    assert.ok(arrow.y + arrow.height <= fab.y, 'the arrow does not cover Sara');
    await shot(page, '12-iphone-scrolled');
    await page.getByRole('button', { name: 'Open Sara' }).click();
    await sara(page).locator('[data-from=sara]').first().waitFor();
    await page.waitForTimeout(900);
    for (const part of [sara(page).getByRole('heading', { name: 'Sara' }), sara(page).getByRole('button', { name: 'Close chat' }), sara(page).getByRole('button', { name: 'Call waiter' }), sara(page).locator('.sara-touch')]) {
      const { y } = await part.boundingBox();
      assert.ok(y >= 59, `${part} starts at ${y}`);
    }
    await shot(page, '13-iphone-chat');
    return page;
  }),
  test('call waiter button: two taps call once; one tap, or none in time, calls nobody', async () => {
    const { page, did } = await atTable('');
    await page.setViewportSize({ width: 360, height: 740 });
    await openChat(page);
    const button = sara(page).locator('.sara-waiter');
    const close = await sara(page).getByRole('button', { name: 'Close chat' }).boundingBox();
    assert.ok(close.x + close.width <= 360, 'the close button fits');
    await button.click();
    await button.getByText('Tap again').waitFor();
    await shot(page, '14-waiter-armed');
    await button.getByText('Call waiter').waitFor();
    assert.equal(did('call_waiter').length, 0);
    for (let i = 0; i < 5; i++) await button.click({ force: true, delay: 0 });
    await sara(page).getByText('Someone will be with you shortly.').waitFor();
    await button.getByText('Called').waitFor();
    assert.equal(did('call_waiter').length, 1);
    await shot(page, '15-waiter-called');
    return page;
  }),
  test('call waiter button without a table: asks them to scan, calls nobody', async () => {
    const page = await chat('?browse=1');
    await sara(page).getByRole('button', { name: 'Call waiter' }).click();
    await sara(page).getByText("To call the waiter, please scan your table's QR code.").waitFor();
    return page;
  }),
  test('greets without pushing a dish; three chips sit right above the input', async () => {
    const page = await chat();
    await shot(page, '1-greeting');
    await sara(page).locator('[data-from=sara]').first().waitFor();
    assert.equal(await sara(page).locator('[data-dish]').count(), 0);
    const chips = sara(page).locator('[data-chip]');
    assert.equal(await chips.count(), 3);
    const c = await chips.first().boundingBox(), i = await sara(page).getByRole('textbox').boundingBox();
    assert.ok(c.y + c.height <= i.y && i.y - (c.y + c.height) < 30, `chips ${c.y + c.height} input ${i.y}`);
    await page.getByText('Trial: orders and waiter calls are not sent to a restaurant.').waitFor();
    return page;
  }),
  test('thinking, then an answer with photo cards; Add twice adds one and stays in the chat', async () => {
    const page = await chat();
    await sara(page).locator('[data-chip]', { hasText: "What's popular?" }).click();
    await sara(page).getByLabel('Sara is thinking').waitFor();
    const card = sara(page).locator(`[data-dish="${id('x9')}"]`);
    await card.waitFor();
    await card.getByText('₹440').waitFor();
    assert.equal(await card.locator('img').count(), 1);
    await page.waitForTimeout(600);
    await shot(page, '2-cards');
    await card.getByRole('button', { name: /^Add / }).dblclick();
    await sara(page).getByText('Certainly, added.').waitFor();
    await sara(page).locator(`[data-dish="${id('x5')}"]`).waitFor();
    await page.waitForTimeout(400);
    await shot(page, '3-added');
    assert.equal(await sara(page).getByText('Certainly, added.').count(), 1);
    await sara(page).getByText(/^Trial order: 1 x /).waitFor();
    return page;
  }),
  test('saying yes in words really adds it', async () => {
    const page = await chat();
    await say(page, 'What is popular?');
    await say(page, 'ok add that white pasta, two please');
    await sara(page).getByText(/^Certainly\. 2 x .* added\.$/).waitFor();
    await sara(page).locator(`[data-dish="${id('x5')}"]`).last().waitFor();
    await sara(page).getByText(/^Trial order: 2 x /).waitFor();
    return page;
  }),
  test('tapping Sara keeps the chat, the draft and the keyboard', async () => {
    const page = await chat();
    await sara(page).locator('[data-from=sara]').first().waitFor();
    await page.waitForTimeout(700);
    const input = sara(page).getByRole('textbox');
    await input.fill('half a mess');
    const face = () => page.locator('.sara-mascot').screenshot();
    const before = await face();
    await sara(page).locator('.sara-touch').click();
    await page.waitForTimeout(300);
    assert.ok(!before.equals(await face()), 'she reacts');
    assert.equal(await input.inputValue(), 'half a mess');
    assert.ok(await input.evaluate((el) => el === document.activeElement));
    return page;
  }),
  test('real table: Sara follows the phone to the table, and the guest sends one real order', async () => {
    const { page, did } = await atTable('?browse=1&sara=trial');
    await openChat(page);
    await sara(page).getByText('Table 9', { exact: true }).waitFor();
    await sara(page).getByText('Trial at Table 9: orders and waiter calls are real.').waitFor();
    await sara(page).getByRole('button', { name: 'Close chat' }).click();
    await orderPasta(page);
    for (let i = 0; i < 20 && !did('place_order').length; i++) await page.waitForTimeout(100);
    assert.deepEqual(did('place_order').map((b) => [b.p_token, b.p_items]), [['secret', [{ id: id('x9'), qty: 1 }]]]);
    return page;
  }),
  test('every diner at a table: Sara takes a real order, with no trial buttons', async () => {
    const { page, did } = await atTable('');
    await orderPasta(page);
    for (let i = 0; i < 20 && !did('place_order').length; i++) await page.waitForTimeout(100);
    assert.equal(did('place_order').length, 1);
    await openChat(page);
    assert.equal(await sara(page).getByText(/Trial/).count(), 0);
    return page;
  }),
  test('real table: adding a dish sends nothing by itself', async () => {
    const { page, did } = await atTable('?browse=1&sara=trial');
    await openChat(page);
    await say(page, 'What is popular?');
    await say(page, 'ok add that white pasta, two please');
    await sara(page).getByText('Your order: 2 x Three Cheese White Pasta').waitFor();
    await shot(page, '8-real-order');
    await page.waitForTimeout(600);
    assert.equal(did('place_order').length + did('call_waiter').length, 0);
    return page;
  }),
  test('real table: the waiter is really called, and she is honest when it fails', async () => {
    const { page, db, did } = await atTable('?browse=1&sara=trial');
    await openChat(page);
    const call = async () => { await say(page, 'is this nut free?'); await page.getByRole('alertdialog').getByRole('button', { name: 'Call the waiter' }).click(); };
    await call();
    await sara(page).getByText('Someone will be with you shortly.', { exact: false }).waitFor();
    assert.deepEqual(did('call_waiter'), [{ p_slug: 'le-plaisir', p_token: 'secret' }]);
    db.call_waiter = 'down';
    await call();
    await sara(page).getByText('Please wave to someone nearby', { exact: false }).waitFor();
    assert.equal(await sara(page).getByText('Someone will be with you shortly.', { exact: false }).count(), 1);
    return page;
  }),
  test('real table: one dessert suggestion, only 15 minutes after the main is served', async () => {
    const { page, db, did } = await atTable('?browse=1&sara=trial');
    await orderPasta(page);
    const nudge = page.getByRole('status', { name: 'Message from Sara' });
    const row = (o) => [{ id: db.place_order, status: 'served', served_ago: 1000, here: true, billed: false, ...o }];
    await page.waitForTimeout(500);
    for (const early of [{ status: 'preparing', served_ago: null }, { served_ago: 300 }, { billed: true }]) {
      db.my_orders = row(early); const n = did('my_orders').length; await look(page);
      for (let i = 0; i < 30 && did('my_orders').length === n; i++) await page.waitForTimeout(100);
      await page.waitForTimeout(1100);
      assert.equal(await nudge.count(), 0, JSON.stringify(early));
    }
    db.my_orders = row({}); await look(page);
    await nudge.waitFor();
    await shot(page, '9-dessert');
    await nudge.getByRole('button', { name: 'Dismiss' }).click();
    await look(page); await page.waitForTimeout(1500);
    assert.equal(await nudge.count(), 0, 'only once');
    return page;
  }),
  test('real table: nothing after the party has left', async () => {
    const { page, db } = await atTable('?browse=1&sara=trial');
    await orderPasta(page);
    await page.waitForTimeout(500);
    db.my_orders = [{ id: db.place_order, status: 'served', served_ago: 1000, here: false, billed: false }];
    await look(page); await page.waitForTimeout(1500);
    assert.equal(await page.getByRole('status', { name: 'Message from Sara' }).count(), 0);
    return page;
  }),
  test('ordinary diner at a table: the waiter button only says so when it worked', async () => {
    const { page, db, did } = await atTable('', { call_waiter: 'down' });
    const button = page.getByRole('button', { name: 'Call the waiter' });
    await button.click();
    await page.getByRole('alert').getByText(/wave to a team member/).waitFor();
    assert.equal(await page.getByText(/Waiter Alert Transmitted/).count(), 0);
    db.call_waiter = true;
    await button.click();
    await page.getByText('Staff has been notified for Table 9', { exact: false }).waitFor();
    assert.equal(did('call_waiter').length, 2);
    return page;
  }),
  test('typing on when the waiter popup opens does not call the waiter', async () => {
    const page = await chat();
    const input = sara(page).getByRole('textbox');
    await input.fill('is there egg');
    await input.press('Enter');
    await page.getByRole('alertdialog').waitFor();
    await page.keyboard.type(' in the soup');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    assert.equal(await sara(page).getByText(/with you shortly/).count(), 0);
    await page.getByRole('button', { name: 'Keep chatting' }).click();
    assert.ok(await input.evaluate((el) => el === document.activeElement), 'back to typing');
    return page;
  }),
  test('the old chat makes no diet or allergy claims', async () => {
    const page = await open('?browse=1&sara=off');
    await page.getByRole('button', { name: /Ask Saरा AI/ }).click();
    const box = page.getByPlaceholder(/Ask about/);
    for (const q of ['is it eggless?', 'any nuts?']) { await box.fill(q); await box.press('Enter'); }
    await page.getByText(/like our staff to answer/).nth(1).waitFor();
    assert.doesNotMatch(await page.locator('[data-mz-overlay]').innerText(), /gluten|vegan|dietary safety|Verified Match/i);
    return page;
  }),
  test('Send twice quickly posts one message; reopening keeps the conversation', async () => {
    const page = await chat();
    await sara(page).getByRole('textbox').fill('hello there');
    await sara(page).getByRole('button', { name: 'Send' }).dblclick();
    await sara(page).getByText('Of course.').waitFor();
    assert.equal(await sara(page).locator('[data-from=guest]').count(), 1);
    assert.equal(asked.filter((a) => a === 'hello there').length, 1);
    await page.keyboard.press('Escape');
    await sara(page).waitFor({ state: 'detached' });
    const opener = page.getByRole('button', { name: /Ask Saरा AI/ });
    assert.ok(await opener.evaluate((b) => b === document.activeElement), 'focus went back');
    await opener.click();
    await sara(page).getByText('hello there').waitFor();
    return page;
  }),
  test('a dish that sells out after she suggested it cannot be added', async () => {
    const page = await chat();
    await say(page, 'What is popular?');
    const card = sara(page).locator(`[data-dish="${id('x7')}"]`);
    await card.getByRole('button').waitFor();
    await page.evaluate((dish) => {
      const key = Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage[k]).state?.menuItems; } catch { return false; } });
      const s = JSON.parse(localStorage[key]);
      s.state.menuItems.find((m) => m.id === dish).is_available = false;
      localStorage[key] = JSON.stringify(s);
      window.dispatchEvent(new StorageEvent('storage', { key: 'menuz_x' }));
    }, id('x7'));
    await card.getByText('Sold out').waitFor();
    assert.equal(await card.getByRole('button').count(), 0);
    return page;
  }),
  test('allergy question: waiter popup, chat stays, Escape closes the popup first', async () => {
    const page = await chat();
    await say(page, 'is this nut free?');
    const popup = page.getByRole('alertdialog');
    await popup.getByRole('button', { name: 'Call the waiter' }).waitFor();
    await page.waitForTimeout(900);
    await shot(page, '4-waiter');
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'detached' });
    await sara(page).getByText('is this nut free?').waitFor();
    await say(page, 'any dairy free ones?');
    await popup.getByRole('button', { name: 'Keep chatting' }).click();
    await popup.waitFor({ state: 'detached' });
    await say(page, 'thank you');
    await sara(page).getByText('Of course.').waitFor();
    await say(page, 'is it safe for a nut allergy?');
    await popup.getByRole('button', { name: 'Call the waiter' }).click();
    await sara(page).getByText('Someone will be with you shortly.', { exact: false }).waitFor();
    assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage }).includes('waiter_call')), false, 'the trial calls nobody');
    return page;
  }),
  test('returning guest is remembered; main served brings dessert; a nudge shows when closed', async () => {
    const page = await chat();
    await sara(page).getByRole('button', { name: 'Trial options' }).click();
    await shot(page, '5-trial');
    await sara(page).getByRole('button', { name: /Returning guest, Rahul/ }).click();
    await sara(page).getByText(/Rahul.*Butter Chicken/).waitFor();
    assert.equal(await sara(page).locator('[data-dish]').count(), 0);
    await say(page, 'What is popular?');
    await sara(page).locator(`[data-dish="${id('x9')}"]`).getByRole('button').click();
    await sara(page).locator(`[data-dish="${id('x5')}"]`).waitFor();
    await sara(page).getByRole('button', { name: 'Trial options' }).click();
    await sara(page).getByRole('button', { name: /chat closed/ }).click();
    await sara(page).waitFor({ state: 'detached' });
    const nudge = page.getByRole('status', { name: 'Message from Sara' });
    await nudge.waitFor();
    await page.waitForTimeout(400);
    await shot(page, '6-nudge');
    await nudge.getByRole('button', { name: 'Dismiss' }).click();
    await nudge.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Open Sara' }).click();
    await sara(page).locator(`[data-dish="${id('4')}"]`).waitFor();
    return page;
  }),
  test('Start again during a reply: the old reply does not appear', async () => {
    const page = await chat();
    await sara(page).getByRole('textbox').fill('What is popular?');
    await sara(page).getByRole('textbox').press('Enter');
    await sara(page).getByRole('button', { name: 'Trial options' }).click();
    await sara(page).getByRole('button', { name: 'Start again' }).click();
    await page.waitForTimeout(1500);
    assert.equal(await sara(page).locator('[data-dish], [data-from=guest]').count(), 0);
    return page;
  }),
  test('server unreachable: she offers the waiter, never an error', async () => {
    const page = await chat();
    await page.route('**/api/sara/chat', (r) => r.abort());
    await say(page, 'what is good here');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Call the waiter' }).click();
    await sara(page).getByText(/on their way|with you shortly/).waitFor();
    return page;
  }),
  ...[[360, 640], [1280, 800]].map(([width, height]) => test(`fits ${width}x${height} without sideways scrolling`, async () => {
    const page = await chat('?browse=1&sara=trial', { width, height });
    await say(page, 'What is popular?');
    await page.waitForTimeout(400);
    await shot(page, `7-${width}`);
    const box = await sara(page).boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    assert.ok(await sara(page).evaluate((el) => el.scrollWidth <= el.clientWidth));
    const input = await sara(page).getByRole('textbox').boundingBox();
    assert.ok(input.y + input.height <= height);
    return page;
  })),
]);
await test('no page errors', async () => assert.deepEqual([...new Set(errors)], []));
await browser.close(); api.kill(); model.close(); site.close(); model.closeAllConnections(); site.closeAllConnections();
process.exit(failed ? 1 : 0);
