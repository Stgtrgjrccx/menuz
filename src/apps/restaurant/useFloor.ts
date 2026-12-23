import { useCallback, useEffect, useRef, useState } from 'react';
import { sb, DiningTable, FloorOrder, OrderStatus, TableLayout, TeamMember } from './server';
import type { FloorPlan } from './floorPlan';
import { isOpen } from './floorLogic';

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

export function useFloor(slug: string | null) {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orders, setOrders] = useState<FloorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [live, setLive] = useState(false);
  const [plan, setPlan] = useState<unknown>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const timer = useRef<number | null>(null);
  const me = useRef<string | null>(null);
  useEffect(() => { sb.auth.getSession().then(({ data }) => { me.current = data.session?.user.id ?? null; }); }, []);

  const load = useCallback(async () => {
    if (!slug) return;
    const [t, o, p] = await Promise.all([
      sb.from('dining_tables').select('*').eq('restaurant_id', slug).eq('is_active', true).order('sort_order'),
      sb.from('orders').select('*').eq('restaurant_id', slug).gte('created_at', startOfToday()).order('created_at', { ascending: false }).limit(300),
      sb.from('floor_plans').select('plan').eq('restaurant_id', slug).maybeSingle(),
    ]);
    // before part 9 is run, there is no floor_plans table: the floor simply lays itself out
    setPlan(p.error ? null : (p.data as any)?.plan ?? null);
    if (t.error || o.error) { setError((t.error || o.error)!.message); setLoading(false); return; }
    setError(null);
    setTables((t.data || []) as DiningTable[]);
    setOrders(((o.data || []) as any[]).map((r) => ({ ...r, subtotal: Number(r.subtotal) })) as FloorOrder[]);
    setLoading(false);
  }, [slug]);

  const soon = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(load, 150);
  }, [load]);

  useEffect(() => {
    setLoading(true); setTables([]); setOrders([]);
    load();
    if (!slug) return;
    const ch = sb.channel(`floor-${slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dining_tables', filter: `restaurant_id=eq.${slug}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${slug}` }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'floor_plans', filter: `restaurant_id=eq.${slug}` }, soon)
      .subscribe((s) => setLive(s === 'SUBSCRIBED'));
    sb.rpc('team_list', { p_slug: slug }).then(({ data }) => setTeam((data as TeamMember[]) || []), () => {});
    const poll = window.setInterval(load, 6000);
    const tick = window.setInterval(() => setNow(Date.now()), 20000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { sb.removeChannel(ch); window.clearInterval(poll); window.clearInterval(tick); document.removeEventListener('visibilitychange', onVis); };
  }, [slug, load, soon]);

  // ---- actions (each updates the screen at once, then the server) ----
  const patchTable = async (id: string, patch: Partial<DiningTable>) => {
    setTables((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const { error: e } = await sb.from('dining_tables').update(patch).eq('id', id);
    if (e) { setError(e.message); load(); }
  };
  const patchOrder = async (id: string, patch: Partial<FloorOrder>) => {
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    const { error: e } = await sb.from('orders').update(patch).eq('id', id);
    if (e) { setError(e.message); load(); }
  };

  const ackWaiter = (t: DiningTable) => patchTable(t.id, { waiter_ack_at: new Date().toISOString() });
  // a team member seating the party themselves is the approval: their orders go straight to the kitchen
  const seat = (t: DiningTable) => { const at = new Date().toISOString(); return patchTable(t.id, { status: 'seated', seated_at: at, approved_at: at, served_by: me.current, reserved_name: null, reserved_for: null }); };
  const askBill = (t: DiningTable) => patchTable(t.id, { status: 'bill', bill_asked_at: new Date().toISOString() });

  const freeTable = async (t: DiningTable) => {
    const open = orders.filter((o) => o.table_id === t.id && isOpen(o));
    await Promise.all(open.map((o) => patchOrder(o.id, { status: 'served' })));
    await patchTable(t.id, { status: 'free', waiter_called_at: null, waiter_ack_at: null, bill_asked_at: null, seated_at: null });
  };

  // ---- the live floor (part 9 server functions) ----
  const call = async (fn: string, args: Record<string, unknown>, optimistic?: () => void) => {
    optimistic?.();
    const { data, error: e } = await sb.rpc(fn, args);
    if (e || data === false) { setError(e?.message || 'That change was not allowed. The table may have changed; it has been refreshed.'); }
    await load();
    return !e && data !== false;
  };
  const approve = (t: DiningTable) => call('staff_approve_table', { p_table: t.id }, () =>
    setOrders((os) => os.map((o) => (o.table_id === t.id && o.status === 'awaiting' ? { ...o, status: 'received' } : o))));
  const decline = (t: DiningTable) => call('staff_decline_table', { p_table: t.id }, () =>
    setOrders((os) => os.map((o) => (o.table_id === t.id && o.status === 'awaiting' ? { ...o, status: 'cancelled' } : o))));
  const setWaiter = (t: DiningTable, userId: string | null) => call('staff_set_waiter', { p_table: t.id, p_user: userId }, () =>
    setTables((ts) => ts.map((x) => (x.id === t.id ? { ...x, served_by: userId } : x))));
  const moveParty = (from: DiningTable, to: DiningTable) => call('staff_move_party', { p_from: from.id, p_to: to.id });
  const joinTables = (lead: DiningTable, other: DiningTable) => call('staff_join_tables', { p_lead: lead.id, p_other: other.id }, () =>
    setTables((ts) => ts.map((x) => (x.id === other.id ? { ...x, joined_to: lead.id } : x))));
  const splitTable = (t: DiningTable) => call('staff_split_table', { p_table: t.id }, () =>
    setTables((ts) => ts.map((x) => (x.id === t.id ? { ...x, joined_to: null } : x))));
  const closeTable = (t: DiningTable) => call('staff_close_table', { p_table: t.id }, () =>
    setTables((ts) => ts.map((x) => (x.id === t.id || x.joined_to === t.id ? { ...x, status: 'cleaning', joined_to: null, approved_at: null, served_by: null, seated_at: null } : x))));
  const tableReady = (t: DiningTable) => patchTable(t.id, { status: 'free' });
  const reserve = (t: DiningTable, name: string, at: string | null) => patchTable(t.id, { status: 'reserved', reserved_name: name || null, reserved_for: at });
  const unreserve = (t: DiningTable) => patchTable(t.id, { status: 'free', reserved_name: null, reserved_for: null });
  const saveFloor = async (p: FloorPlan, positions: Record<string, TableLayout>) => {
    setPlan(p);
    setTables((ts) => ts.map((t) => (positions[t.id] ? { ...t, layout: positions[t.id] } : t)));
    return call('staff_save_floor', { p_slug: slug, p_plan: p, p_positions: Object.entries(positions).map(([id, layout]) => ({ id, layout })) });
  };

  const moveOrder = async (o: FloorOrder, status: OrderStatus) => {
    await patchOrder(o.id, { status });
    const t = tables.find((x) => x.id === o.table_id);
    if (!t) return;
    const others = orders.filter((x) => x.table_id === t.id && x.id !== o.id && isOpen(x));
    if (status === 'ready' && t.status !== 'bill') await patchTable(t.id, { status: 'ready' });
    if (status === 'served' && !others.some((x) => x.status === 'ready') && t.status === 'ready') {
      await patchTable(t.id, { status: others.length ? 'ordering' : 'seated' });
    }
  };

  // ---- tables and codes ----
  /** What the owner picked for shape and size, as the table's saved "layout" (merged with anything already there). */
  const layoutWith = (old: unknown, d: { shape?: string; size?: string }) => {
    const base = { ...((old as Record<string, unknown>) || {}) };
    if (d.shape) base.shape = d.shape;
    if (d.size === 'auto') delete base.size; else if (d.size) base.size = d.size;
    return base;
  };
  const addTables = async (count: number, t: { section: string; capacity: number; shape?: string; size?: string }) => {
    const nums = tables.map((x) => parseInt((x.label.match(/^table\s*(\d+)$/i) || [])[1] || '0', 10));
    const start = Math.max(tables.length, ...nums, 0) + 1;
    const top = Math.max(0, ...tables.map((x) => x.sort_order || 0));
    const stamp = Date.now().toString(36);
    const rows = Array.from({ length: count }, (_, i) => ({
      id: `tbl-${slug}-${stamp}-${i}`, restaurant_id: slug, label: `Table ${start + i}`, section: t.section, capacity: t.capacity,
      sort_order: top + i + 1, layout: layoutWith({}, t),
    }));
    const { error: e } = await sb.from('dining_tables').insert(rows);
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const addTable = async (t: { label: string; section: string; capacity: number; shape?: string; size?: string }) => {
    const id = `tbl-${slug}-${Date.now().toString(36)}`;
    const { error: e } = await sb.from('dining_tables').insert({ id, restaurant_id: slug, label: t.label, section: t.section, capacity: t.capacity, sort_order: tables.length + 1, layout: layoutWith({}, t) });
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const saveTable = async (id: string, t: { label: string; section: string; capacity: number; shape?: string; size?: string }) => {
    const old = tables.find((x) => x.id === id)?.layout;
    const { shape, size, ...rest } = t;
    const { error: e } = await sb.from('dining_tables').update({ ...rest, layout: layoutWith(old, { shape, size }) }).eq('id', id);
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const deleteTable = async (id: string) => {
    const { error: e } = await sb.from('dining_tables').delete().eq('id', id);
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const renameZone = async (from: string, to: string) => {
    const { error: e } = await sb.from('dining_tables').update({ section: to }).eq('restaurant_id', slug).eq('section', from);
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const deleteZone = async (zone: string) => {
    const { error: e } = await sb.from('dining_tables').delete().eq('restaurant_id', slug).eq('section', zone);
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const rotateCode = async (id: string) => {
    const { data, error: e } = await sb.rpc('rotate_table_token', { p_table_id: id });
    if (e || !data) { setError(e?.message || 'Could not replace the code'); return null; }
    await load(); return data as string;
  };

  return { me: me.current, plan, team, approve, decline, setWaiter, moveParty, joinTables, splitTable, closeTable, tableReady, reserve, unreserve, saveFloor, renameZone, deleteZone, addTable, addTables, saveTable, deleteTable, rotateCode, tables, orders, loading, error, now, live, reload: load, ackWaiter, seat, askBill, freeTable, moveOrder, clearError: () => setError(null) };
}
