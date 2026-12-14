import assert from 'assert';
import { autoPlan, resolveFloor, chairSpots, defaultShape, readPlan } from '../apps/restaurant/floorPlan';
import { stateOf, floorStates, slowApprovals, awaitingOrders } from '../apps/restaurant/floorLogic';
import type { DiningTable, FloorOrder } from '../apps/restaurant/server';

const T = (id: string, extra: Partial<DiningTable> = {}): DiningTable => ({
  id, restaurant_id: 'cafe', label: `Table ${id}`, section: 'Main hall', capacity: 4, sort_order: 0, is_active: true, token: 'x',
  status: 'free', waiter_called_at: null, waiter_ack_at: null, bill_asked_at: null, seated_at: null, ...extra,
});
const O = (table: string, status: FloorOrder['status'], minsAgo = 1): FloorOrder => ({
  id: Math.random().toString(36).slice(2), restaurant_id: 'cafe', table_id: table, table_label: table, status,
  items: [{ id: 'm', name: 'Dosa', price: 200, qty: 1 }], subtotal: 200, notes: '', created_at: new Date(Date.now() - minsAgo * 60000).toISOString(),
});

export function runFloorTests(): { passed: number; failed: number } {
  let passed = 0, failed = 0;
  const check = (desc: string, fn: () => void) => {
    try { fn(); passed++; console.log(`  [PASS]: ${desc}`); }
    catch (e: any) { failed++; console.error(`❌ [FAIL]: ${desc}`, e.message); }
  };

  check('auto plan places every table inside the room, zone by zone', () => {
    const tables = [...Array(7)].map((_, i) => T(`a${i}`, { capacity: [2, 4, 6, 8][i % 4] })).concat([T('b1', { section: 'Terrace' }), T('b2', { section: 'Terrace' })]);
    const { plan, positions } = autoPlan(tables);
    assert.strictEqual(plan.zones.length, 2);
    for (const t of tables) {
      const p = positions[t.id];
      assert.ok(p, `missing ${t.id}`);
      assert.ok(p.x - p.w / 2 >= 0 && p.x + p.w / 2 <= plan.width, `${t.id} outside width`);
      assert.ok(p.y - p.h / 2 >= 0 && p.y + p.h / 2 <= plan.height, `${t.id} outside height`);
      const z = plan.zones.find((zz) => zz.name === t.section)!;
      assert.ok(p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h, `${t.id} outside its zone`);
    }
  });
  check('auto-placed tables never overlap', () => {
    const tables = [...Array(12)].map((_, i) => T(`t${i}`, { capacity: [2, 4, 6][i % 3] }));
    const { positions } = autoPlan(tables);
    const ids = Object.keys(positions);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = positions[ids[i]], b = positions[ids[j]];
      const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
      assert.ok(apart, `${ids[i]} overlaps ${ids[j]}`);
    }
  });
  check('table shape follows its seats', () => {
    assert.strictEqual(defaultShape(2).shape, 'round');
    assert.strictEqual(defaultShape(4).shape, 'square');
    assert.strictEqual(defaultShape(6).shape, 'rect');
    assert.ok(defaultShape(10).w > defaultShape(6).w);
  });
  check('one chair per seat for every shape', () => {
    for (const shape of ['round', 'square', 'rect', 'booth'] as const) for (const n of [1, 2, 4, 5, 6, 8, 12]) {
      assert.strictEqual(chairSpots({ w: 1.6, h: 0.9, shape }, n).length, n, `${shape} ${n}`);
    }
  });
  check('saved plan keeps table spots; new tables wait below the room', () => {
    const saved = { width: 10, height: 6, walls: [], zones: [], fixtures: [], settings: { alertMin: 3 } };
    const r = resolveFloor(saved, [T('1', { layout: { x: 2, y: 2, w: 1, h: 1, rot: 0, shape: 'square' } }), T('2')]);
    assert.strictEqual(r.isAuto, false);
    assert.deepStrictEqual(r.unplaced, ['2']);
    assert.strictEqual(r.positions['1'].x, 2);
    assert.ok(r.positions['2'].y > 6);
    assert.ok(r.plan.height > 6);
    assert.strictEqual(r.plan.settings.alertMin, 3);
    assert.strictEqual(r.plan.settings.sectionsOn, false);
  });
  check('no saved plan, or a broken one, falls back to the automatic layout', () => {
    assert.strictEqual(readPlan(null), null);
    assert.strictEqual(readPlan({ width: 0, height: 3 }), null);
    assert.strictEqual(resolveFloor({ nonsense: true }, [T('1')]).isAuto, true);
  });

  check('a first order waiting for approval shows as pending, before anything else', () => {
    const t = T('1', { status: 'seated', seated_at: new Date().toISOString(), waiter_called_at: new Date().toISOString() });
    assert.strictEqual(stateOf(t, [O('1', 'awaiting')]), 'pending');
  });
  check('table states follow the meal', () => {
    const seated = new Date(Date.now() - 30 * 60000).toISOString();
    const t = T('1', { status: 'ordering', seated_at: seated, approved_at: seated });
    assert.strictEqual(stateOf(T('1'), []), 'free');
    assert.strictEqual(stateOf(T('1', { status: 'reserved' }), []), 'reserved');
    assert.strictEqual(stateOf({ ...t, status: 'seated' }, []), 'seated');
    assert.strictEqual(stateOf(t, [O('1', 'received')]), 'cooking');
    assert.strictEqual(stateOf(t, [O('1', 'ready')]), 'ready');
    assert.strictEqual(stateOf(t, [O('1', 'served')]), 'served');
    assert.strictEqual(stateOf({ ...t, status: 'bill' }, [O('1', 'served')]), 'bill');
    assert.strictEqual(stateOf(T('1', { status: 'cleaning' }), []), 'cleaning');
  });
  check('a joined table shows its lead table state', () => {
    const lead = T('1', { status: 'seated', seated_at: new Date().toISOString() });
    const s = floorStates([lead, T('2', { joined_to: '1' })], [O('1', 'received')]);
    assert.strictEqual(s['2'], 'cooking');
  });
  check('slow approvals: only first orders waiting past the limit', () => {
    const tables = [T('1', { status: 'seated' }), T('2', { status: 'seated' })];
    const orders = [O('1', 'awaiting', 3), O('2', 'awaiting', 1)];
    const slow = slowApprovals(tables, orders, Date.now(), 2);
    assert.deepStrictEqual(slow.map((s) => s.t.id), ['1']);
    assert.strictEqual(awaitingOrders(tables[0], orders).length, 1);
  });
  return { passed, failed };
}

if (typeof process !== 'undefined' && process.argv && process.argv[1]?.includes('floor.test')) {
  const r = runFloorTests();
  console.log(`\nFloor tests: ${r.passed + r.failed} | Passed: ${r.passed} | Failed: ${r.failed}`);
  if (r.failed > 0) process.exit(1);
}
