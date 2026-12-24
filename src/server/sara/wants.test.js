import test from 'node:test';
import assert from 'node:assert/strict';
import { understand } from './wants.js';

const drinks = [{ id: 'a', kind: 'drink' }, { id: 'b', kind: 'drink' }];
const after = { wants: { kind: 'drink', text: 'Something to drink?' }, last: drinks };
const focus = (m, o = after) => understand(m, o).focus;

test('asks for more of the same', () => {
  for (const m of ['Anything else?', 'what other options do you have', 'any others?', 'show me more', 'aur kuch hai?', 'do you have other drinks'])
    assert.deepEqual(focus(m), { kind: 'drink', more: true }, m);
});
test('not a request for more', () => {
  for (const m of ["I'll take the other one", 'what about the other one', "I'll have another one", 'nothing more, thank you', "I can't eat any more", 'yes', 'is it sweet?', 'the first one'])
    assert.equal(focus(m), null, m);
});
test('only the dish they want is named, not what it goes with', () => {
  assert.equal(focus('something to eat with my coffee'), null);
  assert.equal(focus('what goes with a coffee'), null);
  assert.equal(focus('no dessert for me'), null);
  assert.deepEqual(focus('a drink with my dessert', {}), { kind: 'drink', more: false });
  assert.deepEqual(focus("I don't want dessert, just a drink", {}), { kind: 'drink', more: false });
});
test('without an earlier request the last cards tell what it was about', () => {
  assert.deepEqual(focus('anything else?', { last: drinks }), { kind: 'drink', more: true });
  assert.equal(focus('anything else?', { last: [] }), null);
  assert.equal(focus('anything else?', { last: [drinks[0], { id: 'c', kind: 'main' }] }), null);
});
