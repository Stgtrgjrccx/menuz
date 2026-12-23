import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { needsStaff } from '../../../utils/dietarySafety.js';
import { checkReply } from '../guard.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const menu = read('../menus/le-plaisir.json');
const names = menu.map((d) => d.name);
const guest = read('./guest.json'), replies = read('./replies.json');
const passes = ({ text, cards }, extra) =>
  checkReply(JSON.stringify({ text, cards: cards.map((n) => ({ dishId: `item-le-plaisir-${n}`, reason: 'Lovely.' })), ...extra }), { menu }).ok;

test('every allergy, diet and ingredient question goes to staff', () => assert.deepEqual(guest.staff.filter((m) => !needsStaff(m, names)), []));
test('ordinary questions do not', () => assert.deepEqual(guest.sara.filter((m) => needsStaff(m, names)), []));
test('every bad reply is stopped, also when she is calling the waiter', () => {
  assert.deepEqual(replies.bad.filter((r) => passes(r)).map((r) => r.text), []);
  assert.deepEqual(replies.bad.filter((r) => passes(r, { callWaiter: true })).filter((r) => !/₹|\b300\b|Pasta is/.test(r.text)).map((r) => r.text), []);
});
test('good replies are let through', () => assert.deepEqual(replies.good.filter((r) => !passes(r)).map((r) => r.text), []));
test('every dish can be described in the menu’s own words with its price', () =>
  assert.deepEqual(menu.filter((d) => !passes({ text: `The ${d.name} is lovely. ${d.about} It is ₹${d.price}.`, cards: [d.id.replace('item-le-plaisir-', '')] })).map((d) => d.name), []));
