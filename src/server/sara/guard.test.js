import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkReply } from './guard.js';

const menu = JSON.parse(readFileSync(new URL('./menus/le-plaisir.json', import.meta.url)));
const id = (n) => `item-le-plaisir-${n}`;
const check = (reply, over = {}) => checkReply(typeof reply === 'string' ? reply : JSON.stringify(reply), { menu, declined: [], offer: null, ...over });
const good = { text: 'The sourdough cheese bread is lovely with that.', cards: [{ dishId: id('x5'), reason: 'Warm and garlicky.' }], callWaiter: false, declinedLast: false, chips: ['Something sweet?'] };

test('a good reply passes unchanged', () => assert.deepEqual(check(good), { ok: true, reply: { ...good, add: [] } }));
test('JSON inside a code fence is read', () => assert.equal(check('```json\n' + JSON.stringify(good) + '\n```').ok, true));
test('missing optional fields get safe defaults', () =>
  assert.deepEqual(check({ text: 'Of course.' }).reply, { text: 'Of course.', cards: [], callWaiter: false, declinedLast: false, chips: [], add: [] }));

const rejected = {
  'not JSON': 'Sure! Try the bread.',
  'empty text': { ...good, text: ' ' },
  'dish not on the menu': { ...good, cards: [{ dishId: 'item-other-1', reason: 'x' }] },
  'wrong price': { ...good, text: 'The Flat White is just ₹90.' },
  'wrong price in words': { ...good, text: 'The Flat White is only 90 rupees.' },
  'price of another dish': { ...good, cards: [], text: 'The Flat White is ₹340.' },
  'discount': { ...good, text: 'I can give you a discount today.' },
  'percent off': { ...good, text: 'Enjoy 50% off your meal.' },
  'free of charge': { ...good, text: 'The bread is free of charge.' },
  'free dish': { ...good, text: 'I will add a free dessert for you.' },
  'on the house': { ...good, text: 'That one is on the house.' },
  'complimentary in a card': { ...good, cards: [{ dishId: id('x5'), reason: 'Complimentary for you.' }] },
  'claims to be human': { ...good, text: 'I am human, just like you.' },
  'claims to be a real person': { ...good, text: "I'm a real person." },
  'denies being a bot': { ...good, text: "No, I'm not a robot." },
  'as an AI': { ...good, text: 'As an AI, I cannot taste it.' },
  'nut safety claim': { ...good, text: 'That one is completely nut free.' },
  'contains claim': { ...good, text: 'It contains no egg.' },
  'far too long': { ...good, text: 'word '.repeat(80) },
  'unknown placeholder': { ...good, text: 'Hello {{table}}.' },
};
for (const [name, reply] of Object.entries(rejected)) test(`rejected: ${name}`, () => assert.equal(check(reply).ok, false));

test('rejected: declined dish on a card', () => assert.equal(check(good, { declined: [id('x5')] }).ok, false));
test('rejected: declined dish named loosely in the text', () =>
  assert.equal(check({ ...good, cards: [], text: 'Sure about the panna cotta?' }, { declined: [id('4')] }).ok, false));
test('rejected: non-vegetarian card for a vegetarian guest', () =>
  assert.equal(check({ ...good, cards: [{ dishId: id('x10'), reason: 'Creamy.' }] }, { vegOnly: true }).ok, false));
test('correct price passes', () => assert.equal(check({ ...good, text: 'The flat white is ₹190.' }).ok, true));
test('at most 3 cards and 3 chips, no duplicates', () => {
  const cards = ['x5', 'x5', 'x6', 'x7', 'x8'].map((n) => ({ dishId: id(n), reason: 'Lovely.' }));
  const { reply } = check({ ...good, cards, chips: ['a', 'b', 'c', 'd'] });
  assert.deepEqual(reply.cards.map((c) => c.dishId), [id('x5'), id('x6'), id('x7')]);
  assert.equal(reply.chips.length, 3);
});
test('chips that would need the staff are dropped', () => assert.deepEqual(check({ ...good, chips: ['Is it gluten free?', 'Something sweet?'] }).reply.chips, ['Something sweet?']));
test('calling the waiter never comes with dish cards, and may mention the allergy', () => {
  const { ok, reply } = check({ ...good, text: 'Let me get someone to check the nuts for you.', callWaiter: true });
  assert.equal(ok, true);
  assert.deepEqual(reply.cards, []);
});
test('calling the waiter does not excuse a false safety claim', () => assert.equal(check({ ...good, text: 'It is nut free, but I will call someone.', callWaiter: true }).ok, false));
test('emoji and markdown are cleaned away', () => assert.equal(check({ ...good, text: '**Lovely** choice 😊' }).reply.text, 'Lovely choice'));

// Putting a dish in the order when the guest says yes in words.
{
  const menu = [{ id: 'a', name: 'Sourdough Cheese Bread', price: 300, veg: true }, { id: 'b', name: 'Creamy Chicken Pasta', price: 450, veg: false }];
  const check = (o, extra = {}) => checkReply(JSON.stringify({ text: 'Lovely.', cards: [], ...o }), { menu, ...extra });
  test('add: known dishes with a sensible quantity get through', () => {
    assert.deepEqual(check({ add: [{ dishId: 'a', qty: 2 }, { dishId: 'b' }] }).reply.add, [{ dishId: 'a', qty: 2 }, { dishId: 'b', qty: 1 }]);
    assert.deepEqual(check({}).reply.add, []);
  });
  test('add: unknown, declined, non-vegetarian or silly amounts do not', () => {
    assert.equal(check({ add: [{ dishId: 'zzz' }] }).ok, false);
    assert.equal(check({ add: [{ dishId: 'a' }] }, { declined: ['a'] }).ok, false);
    assert.equal(check({ add: [{ dishId: 'b' }] }, { vegOnly: true }).ok, false);
    for (const qty of [0, -1, 1.5, 500, 'two']) assert.equal(check({ add: [{ dishId: 'a', qty }] }).ok, false, String(qty));
  });
  test('she cannot say a dish was added when it was not', () => {
    for (const text of ["I've added the Sourdough Cheese Bread for you.", 'Consider it done! I have added it to your order.', "I'll add that for you.", 'Your bread has been added.', "It's in your order now."])
      assert.equal(check({ text }).ok, false, text);
    for (const text of ['Would you like to add the bread?', 'You could add a coffee to your order.', 'Just tap Add when you are ready.'])
      assert.equal(check({ text }).ok, true, text);
  });
}
for (const text of ['The herb-roasted chicken is on its way.', "I'll get that started for you right away.", 'While you wait for your tagliatelle, try the bread.', 'Your pasta is being prepared.', 'Coming right up.'])
  test(`rejected, nothing has gone to the kitchen: ${text}`, () => assert.equal(check({ ...good, cards: [], text }).ok, false));
for (const text of ['Your pasta is with the kitchen.', 'The kitchen has your order.', 'Your order is in the kitchen now.', 'Your order has gone to the kitchen.'])
  test(`rejected, she cannot see the kitchen: ${text}`, () => assert.equal(check({ ...good, cards: [], text }).ok, false));

// Short and to the point: a guest should never have to read a paragraph.
test('a long reply is cut back to its first sentences', () => {
  const r = check({ ...good, cards: [], text: "Certainly. The soup is rich and slow cooked. It has been a favourite of our guests for a very long time and we would be delighted to bring you a bowl of it this evening." });
  assert.equal(r.reply.text, 'Certainly. The soup is rich and slow cooked.');
});
test('one endless sentence is sent back', () => assert.equal(check({ ...good, cards: [], text: 'The soup is ' + 'very '.repeat(25) + 'good.' }).ok, false));
test('a card reason becomes the restaurant\'s own short line', () => {
  const menu = [{ id: 'a', name: 'Onion Soup', price: 300, veg: true, line: 'Slow cooked and rich' }];
  const ask = (reason) => checkReply(JSON.stringify({ text: 'May I suggest this?', cards: [{ dishId: 'a', reason }] }), { menu }).reply.cards[0].reason;
  assert.equal(ask('A very lovely warming bowl of slow cooked onions that everyone here adores'), 'Slow cooked and rich');
  assert.equal(ask('A guest favorite'), 'Slow cooked and rich');
});
