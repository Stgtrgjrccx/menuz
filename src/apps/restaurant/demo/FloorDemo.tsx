import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../index.css';
import '../restaurant.css';
import { FlaskConical, ShoppingBag, ChefHat, FastForward, RotateCcw, LayoutGrid, ClipboardList, UserRound, UtensilsCrossed } from 'lucide-react';
import type { DiningTable, FloorOrder, OrderStatus, TableLayout, TeamMember } from '../server';
import type { FloorPlan } from '../floorPlan';
import type { GuestCard } from '../useGuests';
import { TableGrid, FloorPick } from '../TableGrid';
import { TableSheet } from '../TableSheet';
import { floorStates, isOpen } from '../floorLogic';

/**
 * A clickable preview of the new live floor with a sample restaurant and nothing sent to any server.
 * Same screens as the real restaurant app; the data lives only in this page.
 */
const ME = 'u-ravi';
const TEAM: TeamMember[] = [
  { user_id: 'u-ravi', email: 'ravi@demo.in', role: 'manager' },
  { user_id: 'u-priya', email: 'priya@demo.in', role: 'staff' },
  { user_id: 'u-arjun', email: 'arjun@demo.in', role: 'staff' },
];
const MENU = [
  { id: 'd1', name: 'Masala dosa', price: 180 }, { id: 'd2', name: 'Paneer tikka', price: 320 }, { id: 'd3', name: 'Filter coffee', price: 90 },
  { id: 'd4', name: 'Butter chicken', price: 420 }, { id: 'd5', name: 'Garlic naan', price: 70 }, { id: 'd6', name: 'Mango lassi', price: 140 },
];
const NAMES = ['Asha Kulkarni', 'Rohan Mehta', 'Sneha Patil', 'Kabir Shah', 'Meera Iyer', 'Dev Joshi', 'Ananya Rao'];

// a plan the way a blueprint or an iPhone scan would bring it in: 15 m x 10 m room
const PLAN: FloorPlan = {
  width: 15, height: 10, source: 'blueprint',
  settings: { alertMin: 2, sectionsOn: false },
  walls: [
    { x1: 0, y1: 0, x2: 15, y2: 0 }, { x1: 15, y1: 0, x2: 15, y2: 6.4 }, { x1: 15, y1: 6.4, x2: 15, y2: 10, kind: 'glass' },
    { x1: 15, y1: 10, x2: 8.2, y2: 10, kind: 'glass' }, { x1: 6.6, y1: 10, x2: 0, y2: 10 }, { x1: 0, y1: 10, x2: 0, y2: 0 },
    { x1: 10.6, y1: 0, x2: 10.6, y2: 2.6 }, { x1: 10.6, y1: 6.4, x2: 15, y2: 6.4, kind: 'glass' }, { x1: 4.6, y1: 6.6, x2: 4.6, y2: 10 },
  ],
  zones: [
    { id: 'z1', name: 'Main hall', x: 4.9, y: 0.3, w: 5.5, h: 6.1, color: '#F4511E' },
    { id: 'z2', name: 'Private dining', x: 0.3, y: 6.8, w: 4.1, h: 2.9, color: '#7A4FB0' },
    { id: 'z3', name: 'Terrace', x: 10.9, y: 6.7, w: 3.8, h: 3.0, color: '#254638' },
    { id: 'z4', name: 'Window', x: 10.9, y: 2.9, w: 3.8, h: 3.3, color: '#3D6FB6' },
  ],
  fixtures: [
    { id: 'f1', kind: 'bar', x: 1.2, y: 3.2, w: 1.1, h: 4.6, rot: 0, label: 'Bar' },
    { id: 'f2', kind: 'kitchen', x: 12.8, y: 1.3, w: 4.2, h: 2.2, rot: 0, label: 'Kitchen' },
    { id: 'f3', kind: 'host', x: 9.4, y: 8.6, w: 1.3, h: 0.6, rot: 0, label: 'Host' },
    { id: 'f4', kind: 'door', x: 7.4, y: 10, w: 1.6, h: 0.2, rot: 0, label: 'Entrance' },
    { id: 'f5', kind: 'plant', x: 10.2, y: 9.3, w: 0.6, h: 0.6, rot: 0 },
    { id: 'f6', kind: 'plant', x: 4.9, y: 9.3, w: 0.6, h: 0.6, rot: 0 },
    { id: 'f7', kind: 'pillar', x: 7.6, y: 3.4, w: 0.4, h: 0.4, rot: 0 },
  ],
};
const L = (x: number, y: number, shape: TableLayout['shape'], w: number, h: number, rot = 0): TableLayout => ({ x, y, w, h, rot, shape });
const iso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60000).toISOString();
const mkTable = (id: string, label: string, section: string, capacity: number, layout: TableLayout, extra: Partial<DiningTable> = {}): DiningTable => ({
  id, restaurant_id: 'demo', label, section, capacity, sort_order: 0, is_active: true, token: id, status: 'free',
  waiter_called_at: null, waiter_ack_at: null, bill_asked_at: null, seated_at: null, layout, ...extra,
});
const mkOrder = (table: DiningTable, status: OrderStatus, minsAgo: number, items: [number, number][]): FloorOrder => {
  const lines = items.map(([i, q]) => ({ ...MENU[i], qty: q }));
  return { id: Math.random().toString(36).slice(2), restaurant_id: 'demo', table_id: table.id, table_label: table.label, status, items: lines,
    subtotal: lines.reduce((s, l) => s + l.price * l.qty, 0), notes: '', created_at: iso(minsAgo) };
};

function seed() {
  const tables: DiningTable[] = [
    mkTable('t1', 'Table 1', 'Main hall', 4, L(6.1, 1.6, 'square', 1, 1)),
    mkTable('t2', 'Table 2', 'Main hall', 4, L(8.9, 1.6, 'square', 1, 1)),
    mkTable('t3', 'Table 3', 'Main hall', 2, L(6.0, 3.6, 'round', 0.8, 0.8)),
    mkTable('t4', 'Table 4', 'Main hall', 6, L(9.0, 3.9, 'rect', 1.7, 0.95)),
    mkTable('t5', 'Table 5', 'Main hall', 4, L(6.1, 5.4, 'square', 1, 1)),
    mkTable('t6', 'Table 6', 'Main hall', 2, L(8.9, 5.6, 'round', 0.8, 0.8)),
    mkTable('t7', 'Table 7', 'Window', 2, L(11.8, 4.2, 'booth', 1.0, 0.8)),
    mkTable('t8', 'Table 8', 'Window', 2, L(13.9, 4.2, 'booth', 1.0, 0.8)),
    mkTable('t9', 'Table 9', 'Window', 4, L(12.8, 5.5, 'square', 0.9, 0.9, 45)),
    mkTable('t10', 'Table 10', 'Terrace', 2, L(11.8, 8.2, 'round', 0.8, 0.8)),
    mkTable('t11', 'Table 11', 'Terrace', 4, L(13.8, 8.2, 'round', 1.1, 1.1)),
    mkTable('t12', 'Table 12', 'Private dining', 10, L(2.3, 8.3, 'rect', 3.5, 1.0)),
  ];
  const by = (id: string) => tables.find((t) => t.id === id)!;
  const set = (id: string, p: Partial<DiningTable>) => Object.assign(by(id), p);
  set('t1', { status: 'ordering', seated_at: iso(34), approved_at: iso(33), served_by: 'u-priya' });
  set('t2', { status: 'seated', seated_at: iso(3) });
  set('t4', { status: 'ordering', seated_at: iso(22), approved_at: iso(21), served_by: 'u-arjun' });
  set('t5', { status: 'bill', seated_at: iso(70), approved_at: iso(69), served_by: 'u-priya', bill_asked_at: iso(4) });
  set('t7', { status: 'reserved', reserved_name: 'Mehta, 2', reserved_for: new Date(Date.now() + 40 * 60000).toISOString() });
  set('t9', { status: 'seated', seated_at: iso(15), approved_at: iso(14), served_by: 'u-ravi', waiter_called_at: iso(1) });
  set('t10', { status: 'cleaning' });
  set('t11', { status: 'ordering', seated_at: iso(48), approved_at: iso(47), served_by: 'u-arjun' });
  const orders: FloorOrder[] = [
    mkOrder(by('t1'), 'preparing', 9, [[0, 2], [2, 2]]), mkOrder(by('t1'), 'served', 30, [[5, 2]]),
    mkOrder(by('t2'), 'awaiting', 3, [[3, 1], [4, 3]]),
    mkOrder(by('t4'), 'ready', 2, [[1, 2], [3, 2], [4, 4]]),
    mkOrder(by('t5'), 'served', 50, [[3, 2], [4, 2], [5, 2]]),
    mkOrder(by('t9'), 'served', 10, [[0, 2]]),
    mkOrder(by('t11'), 'served', 40, [[1, 1], [2, 2]]), mkOrder(by('t11'), 'received', 1, [[5, 2]]),
  ];
  // waiters are set up in advance: every table already knows who serves it
  const SERVES: Record<string, string> = { t1: 'u-priya', t2: 'u-priya', t5: 'u-priya', t6: 'u-priya', t3: 'u-arjun', t4: 'u-arjun', t11: 'u-arjun', t12: 'u-arjun', t7: 'u-ravi', t8: 'u-ravi', t9: 'u-ravi', t10: 'u-ravi' };
  tables.forEach((t) => { t.served_by = SERVES[t.id]; });
  const guests: GuestCard[] = [
    { guest_id: 'g1', name: 'Asha Kulkarni', visits: 6, last_visit: null, last_items: null, prizes: [], table_id: 't1' },
    { guest_id: 'g2', name: 'Rohan Mehta', visits: 1, last_visit: null, last_items: null, prizes: [], table_id: 't2' },
    { guest_id: 'g3', name: 'Kabir Shah', visits: 3, last_visit: null, last_items: null, prizes: [], table_id: 't4' },
    { guest_id: 'g4', name: 'Meera Iyer', visits: 12, last_visit: null, last_items: null, prizes: [], table_id: 't4' },
    { guest_id: 'g5', name: 'Dev Joshi', visits: 2, last_visit: null, last_items: null, prizes: [], table_id: 't11' },
  ];
  return { tables, orders, guests };
}

function Demo() {
  const [data, setData] = useState(seed);
  const { tables, orders, guests } = data;
  const [plan, setPlan] = useState<FloorPlan>(PLAN);
  const [offset, setOffset] = useState(0); // "fast-forward" minutes
  const [clock, setClock] = useState(Date.now());
  const now = clock + offset * 60000;
  const [openId, setOpenId] = useState<string | null>(null);
  const [pick, setPick] = useState<FloorPick | null>(null);
  const [toast, setToast] = useState('');
  useEffect(() => { const i = window.setInterval(() => setClock(Date.now()), 15000); return () => window.clearInterval(i); }, []);
  const flash = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2800); };

  const patch = (id: string, p: Partial<DiningTable>) => setData((d) => ({ ...d, tables: d.tables.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
  const setOrders = (fn: (o: FloorOrder[]) => FloorOrder[]) => setData((d) => ({ ...d, orders: fn(d.orders) }));
  const stamp = () => new Date(now).toISOString();
  const states = useMemo(() => floorStates(tables, orders), [tables, orders]);

  const approve = (t: DiningTable) => {
    setOrders((os) => os.map((o) => (o.table_id === t.id && o.status === 'awaiting' ? { ...o, status: 'received' } : o)));
    patch(t.id, { approved_at: stamp(), served_by: t.served_by || ME, status: 'ordering', seated_at: t.seated_at || stamp() });
    flash(`${t.label} approved. The order is with the kitchen and Ravi is serving.`);
  };
  const decline = (t: DiningTable) => {
    setOrders((os) => os.map((o) => (o.table_id === t.id && o.status === 'awaiting' ? { ...o, status: 'cancelled' } : o)));
    if (!t.approved_at) patch(t.id, { status: 'free', seated_at: null });
    flash(`${t.label}'s order was cancelled.`);
  };
  const close = async (t: DiningTable) => {
    setOrders((os) => os.map((o) => (o.table_id === t.id && isOpen(o) ? { ...o, status: o.status === 'awaiting' ? 'cancelled' : 'served' } : o)));
    setData((d) => ({ ...d, tables: d.tables.map((x) => (x.id === t.id || x.joined_to === t.id ? { ...x, status: 'cleaning', joined_to: null, approved_at: null, seated_at: null, waiter_called_at: null, bill_asked_at: null } : x)), guests: d.guests.filter((g) => g.table_id !== t.id) }));
  };
  const onPicked = (to: DiningTable) => {
    if (!pick) return; const from = pick.from; setPick(null);
    if (pick.mode === 'join') { patch(to.id, { joined_to: from.id, status: 'free' }); flash(`${to.label} joined to ${from.label}.`); return; }
    setOrders((os) => os.map((o) => (o.table_id === from.id ? { ...o, table_id: to.id, table_label: to.label } : o)));
    setData((d) => ({ ...d, guests: d.guests.map((g) => (g.table_id === from.id ? { ...g, table_id: to.id } : g)), tables: d.tables.map((x) => {
      if (x.id === to.id) return { ...x, status: from.status, seated_at: from.seated_at, approved_at: from.approved_at, served_by: from.served_by, waiter_called_at: from.waiter_called_at, waiter_ack_at: from.waiter_ack_at, bill_asked_at: from.bill_asked_at, reserved_name: null, reserved_for: null };
      if (x.id === from.id) return { ...x, status: 'cleaning', seated_at: null, approved_at: null, waiter_called_at: null, bill_asked_at: null };
      if (x.joined_to === from.id) return { ...x, joined_to: to.id };
      return x;
    }) }));
    flash(`${from.label}'s party moved to ${to.label}. ${from.label} is now Cleaning.`);
  };

  const guestOrders = (t?: DiningTable) => {
    const free = tables.filter((x) => states[x.id] === 'free' && !x.joined_to);
    const target = t || free[Math.floor(Math.random() * free.length)];
    if (!target) { flash('No free table left. Close one first.'); return; }
    const lead = target.joined_to ? tables.find((x) => x.id === target.joined_to)! : target;
    const ok = !!lead.approved_at;
    const o = mkOrder(lead, ok ? 'received' : 'awaiting', 0, [[Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 2)], [Math.floor(Math.random() * 6), 1]]);
    o.created_at = stamp();
    setOrders((os) => [o, ...os]);
    if (!ok && ['free', 'reserved', 'cleaning'].includes(lead.status)) patch(lead.id, { status: 'seated', seated_at: stamp(), reserved_name: null, reserved_for: null });
    if (!ok && !guests.some((g) => g.table_id === lead.id)) setData((d) => ({ ...d, guests: [...d.guests, { guest_id: o.id, name: NAMES[Math.floor(Math.random() * NAMES.length)], visits: 1 + Math.floor(Math.random() * 5), last_visit: null, last_items: null, prizes: [], table_id: lead.id }] }));
    flash(ok ? `${lead.label} ordered more. It went straight to the kitchen.` : `A guest at ${lead.label} sent a first order. It waits for a waiter.`);
  };
  const kitchenReady = () => {
    const o = orders.find((x) => x.status === 'received' || x.status === 'preparing');
    if (!o) { flash('Nothing is cooking right now.'); return; }
    setOrders((os) => os.map((x) => (x.id === o.id ? { ...x, status: 'ready' } : x)));
    flash(`Kitchen: ${o.table_label}'s food is ready.`);
  };

  const actions = {
    approve, decline,
    ackWaiter: (t: DiningTable) => patch(t.id, { waiter_ack_at: stamp() }),
    seat: (t: DiningTable) => patch(t.id, { status: 'seated', seated_at: stamp(), approved_at: stamp(), served_by: ME, reserved_name: null, reserved_for: null }),
    askBill: (t: DiningTable) => patch(t.id, { status: 'bill', bill_asked_at: stamp() }),
    closeTable: close,
    tableReady: (t: DiningTable) => patch(t.id, { status: 'free' }),
    reserve: (t: DiningTable, name: string, at: string | null) => patch(t.id, { status: 'reserved', reserved_name: name || null, reserved_for: at }),
    unreserve: (t: DiningTable) => patch(t.id, { status: 'free', reserved_name: null, reserved_for: null }),
    setWaiter: (t: DiningTable, u: string | null) => patch(t.id, { served_by: u }),
    startMove: (t: DiningTable) => { setOpenId(null); setPick({ mode: 'move', from: t }); },
    startJoin: (t: DiningTable) => { setOpenId(null); setPick({ mode: 'join', from: t }); },
    splitTable: (t: DiningTable) => patch(t.id, { joined_to: null, status: 'free' }),
    moveOrder: (o: FloorOrder, s: OrderStatus) => setOrders((os) => os.map((x) => (x.id === o.id ? { ...x, status: s } : x))),
    testCall: (t: DiningTable) => { patch(t.id, { waiter_called_at: stamp(), waiter_ack_at: null }); flash(`${t.label} is calling.`); },
    testOrder: (t: DiningTable) => guestOrders(t),
  };
  const open = tables.find((t) => t.id === openId) || null;

  return (
    <div className="rs-bg overflow-x-hidden">
      {/* the same side rail as the real app on iPad and wider, so the floor gets the same room */}
      <nav aria-label="Main (preview)" className="hidden md:flex fixed left-3 top-3 bottom-3 w-[88px] glass-strong rounded-[30px] flex-col items-center py-5 gap-1.5 z-30">
        {[['Tables', LayoutGrid], ['Orders', ClipboardList], ['Guests', UserRound], ['Menu', UtensilsCrossed]].map(([label, I]: any, i) => (
          <span key={label} className={`w-[72px] py-2 rounded-[20px] flex flex-col items-center gap-1 text-[11.5px] font-semibold ${i === 0 ? 'glass-lens text-[#B33A12]' : 'text-[#333] opacity-60'}`}><I className="w-[22px] h-[22px]" />{label}</span>
        ))}
      </nav>
      <div className="md:pl-[112px]">
      <header className="sticky top-0 z-20 px-3 md:px-8 pt-3 pb-3">
        <div className="glass-strong rounded-[24px] px-4 py-2.5 flex items-center gap-3 max-w-[1280px] mx-auto flex-wrap">
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold leading-tight">Demo Bistro</span>
            <span className="flex items-center gap-1.5 text-[12px] text-[#555]"><span className="w-2 h-2 rounded-full bg-[#2E9B57]" /> Preview with sample data · signed in as Ravi (manager)</span>
          </span>
          <span className="hidden sm:flex items-center gap-1.5 text-[12px] font-semibold text-[#666]"><FlaskConical className="w-4 h-4" />Try it:</span>
          <span className="basis-full sm:hidden" />
          <button onClick={() => guestOrders()} className="rs-btn glass px-3 text-[13px] flex items-center gap-1.5" style={{ minHeight: 40 }}><ShoppingBag className="w-4 h-4" />A guest orders</button>
          <button onClick={kitchenReady} className="rs-btn glass px-3 text-[13px] flex items-center gap-1.5" style={{ minHeight: 40 }}><ChefHat className="w-4 h-4" />Kitchen: food ready</button>
          <button onClick={() => { setOffset((o) => o + 3); flash('3 minutes later…'); }} className="rs-btn glass px-3 text-[13px] flex items-center gap-1.5" style={{ minHeight: 40 }}><FastForward className="w-4 h-4" />+3 min</button>
          <button onClick={() => { setData(seed()); setPlan(PLAN); setOffset(0); setPick(null); setOpenId(null); }} className="rs-btn glass px-3 text-[13px] flex items-center gap-1.5" style={{ minHeight: 40 }}><RotateCcw className="w-4 h-4" />Reset</button>
        </div>
      </header>
      <main className="px-4 md:px-8 pb-16 max-w-[1280px] mx-auto">
        <TableGrid tables={tables} orders={orders} now={now} loading={false} team={TEAM} guests={guests} alertMin={10} canEdit
          onOpen={(t) => setOpenId(t.id)} onAck={actions.ackWaiter}
          onServeReady={(t) => setOrders((os) => os.map((o) => (o.table_id === t.id && o.status === 'ready' ? { ...o, status: 'served' } : o)))}
          onApprove={approve} onAddTables={() => flash('Adding several tables at once works in the real app.')}
          onEditTable={(t) => flash(`Editing ${t.label} (name, area, seats, size, shape, QR) works in the real app.`)}
          onPrint={() => flash('Printing QR cards works in the real app.')}
          pick={pick} onPicked={onPicked} onCancelPick={() => setPick(null)} />
      </main>
      </div>
      {open && <TableSheet t={open} state={states[open.id] || 'free'} orders={orders} tables={tables} team={TEAM} guests={guests} now={now}
        onClose={() => setOpenId(null)} onOpenTable={(t) => setOpenId(t.id)} onSettings={() => flash('Table settings and QR codes work in the real app.')} actions={actions} />}
      {toast && <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[60] glass-dark rounded-full px-5 py-3 text-[14px] font-medium max-w-[90vw] text-center">{toast}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
