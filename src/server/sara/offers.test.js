import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextOffer } from './offers.js';
import blueprint from './blueprints/le-plaisir.js';

const menu = JSON.parse(readFileSync(new URL('./menus/le-plaisir.json', import.meta.url)));
const id = (n) => `item-le-plaisir-${n}`;
const cartOf = (...ids) => ids.map((i) => ({ id: i, qty: 1 }));
const ask = (over) => nextOffer({ menu, blueprint, cart: [], declined: [], declineCount: 0, moment: 'chat', profile: {}, ...over });
const kindOf = (i) => menu.find((d) => d.id === i).kind;
const PASTA = id('x9');
const [first, second] = blueprint.pairings[PASTA];

test('menu has enough dishes of every kind', () => {
  assert.ok(menu.length >= 15);
  for (const k of ['starter', 'main', 'dessert', 'drink']) assert.ok(menu.some((d) => d.kind === k), k);
  assert.equal(kindOf(id('2')), 'dessert');
});
test('every id in the blueprint is on the menu, and every main has a pairing', () => {
  const ids = new Set(menu.map((d) => d.id));
  const used = [...blueprint.popular, ...blueprint.drinks, ...blueprint.sides, ...blueprint.desserts,
    ...Object.keys(blueprint.pairings), ...Object.values(blueprint.pairings).flat().map((p) => p.id)];
  for (const u of used) assert.ok(ids.has(u), u);
  for (const d of menu.filter((x) => x.kind === 'main')) assert.ok(blueprint.pairings[d.id]?.length, d.name);
});
test('each pairing reason is one short sentence', () => {
  for (const p of Object.values(blueprint.pairings).flat()) assert.ok(p.why.split(/\s+/).length <= 14, p.why);
});
test('empty cart: nothing is pushed', () => assert.equal(ask({}), null));
test('main in the cart: its first pairing', () => assert.deepEqual(ask({ cart: cartOf(PASTA) }), { ...first, moment: 'chat' }));
test('first pairing already in the cart: the second', () => assert.equal(ask({ cart: cartOf(PASTA, first.id), moment: 'added' }).id, second.id));
test('a declined dish is never offered again', () => {
  assert.equal(ask({ cart: cartOf(PASTA), declined: [first.id], declineCount: 1 }).id, second.id);
  for (const moment of ['chat', 'added', 'served', 'checkout'])
    for (const d of menu) assert.notEqual(ask({ cart: cartOf(PASTA), declined: [d.id], moment })?.id, d.id);
});
test('after two refusals she stops', () => {
  for (const moment of ['chat', 'added', 'served', 'checkout']) assert.equal(ask({ cart: cartOf(PASTA), declineCount: 2, moment }), null);
});
test('main served: first dessert that is not in the cart', () => {
  assert.equal(ask({ cart: cartOf(PASTA), moment: 'served' }).id, blueprint.desserts[0]);
});
test('dessert is not pushed before the main is served', () => {
  for (const m of menu.filter((d) => d.kind === 'main'))
    for (const moment of ['chat', 'added']) assert.notEqual(kindOf(ask({ cart: cartOf(m.id), moment }).id), 'dessert');
});
test('checkout with dessert and drink already chosen: nothing', () => {
  assert.equal(ask({ cart: cartOf(PASTA, id('x14'), id('x16')), moment: 'checkout' }), null);
});
test('a vegetarian guest is never offered a non-vegetarian dish', () => {
  for (const m of menu) for (const moment of ['chat', 'added', 'served', 'checkout']) {
    const offer = ask({ cart: cartOf(m.id), moment, profile: { veg: true } });
    if (offer) assert.equal(menu.find((d) => d.id === offer.id).veg, true);
  }
});
test('a dish missing from the menu (sold out) is skipped', () => {
  const left = menu.filter((d) => d.id !== first.id);
  assert.equal(ask({ menu: left, cart: cartOf(PASTA) }).id, second.id);
});
