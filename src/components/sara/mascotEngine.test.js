import test from 'node:test';
import assert from 'node:assert/strict';
import { SaraMascot } from './mascotEngine.js';

globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
/** Her movement without any drawing. */
function jelly(opts) {
  const s = new SaraMascot({}, {}, { manual: true, ...opts });
  s.destroy();
  return s;
}
/** Runs her for a while and reports how far she squashed and swayed. */
function watch(s, seconds) {
  let squash = 0, left = 0, right = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    s.update(1 / 60);
    squash = Math.max(squash, Math.abs(s.s.sq.x)); left = Math.min(left, s.s.l1.x); right = Math.max(right, s.s.l1.x);
  }
  return { squash, left, right };
}

test('a tap makes her jiggle, then she settles', () => {
  const s = jelly();
  assert.ok(watch(s, 1).squash < 0.01);
  s.poke(0);
  assert.ok(watch(s, 1).squash > 0.08);
  watch(s, 4);
  assert.ok(watch(s, 1).squash < 0.02);
});
test('she sways away from the side that was tapped', () => {
  const a = jelly(); a.poke(-1); const l = watch(a, 0.25);
  const b = jelly(); b.poke(1); const r = watch(b, 0.25);
  assert.ok(l.right > 20 && l.left > -5, JSON.stringify(l));
  assert.ok(r.left < -20 && r.right < 5, JSON.stringify(r));
});
test('many quick taps build up but never tear her apart', () => {
  const s = jelly(); let most = 0;
  for (let i = 0; i < 40; i++) { s.poke(1); const w = watch(s, 0.08); most = Math.max(most, -w.left, w.right); }
  assert.ok(most < 170, `swayed ${most}`);
});
test('a tap does not interrupt what she is doing', () => {
  const s = jelly(); s.play('thinking'); s.poke(0); watch(s, 1);
  assert.equal(s.state, 'thinking');
});
test('with reduced motion she smiles but does not move', () => {
  const s = jelly({ calm: true }); s.poke(1);
  const w = watch(s, 0.3);
  assert.deepEqual([w.squash, w.left, w.right], [0, 0, 0]);
  assert.ok(s.cur.mo > 0.4);
});
