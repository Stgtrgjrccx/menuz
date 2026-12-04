import { useCallback, useEffect, useRef, useState } from 'react';
import { sb, DiningTable, FloorOrder, OrderStatus } from './server';
import { isOpen } from './floorLogic';

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

export function useFloor(slug: string | null) {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [orders, setOrders] = useState<FloorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [live, setLive] = useState(false);
  const timer = useRef<number | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    const [t, o] = await Promise.all([
      sb.from('dining_tables').select('*').eq('restaurant_id', slug).eq('is_active', true).order('sort_order'),
      sb.from('orders').select('*').eq('restaurant_id', slug).gte('created_at', startOfToday()).order('created_at', { ascending: false }).limit(300),
    ]);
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
      .subscribe((s) => setLive(s === 'SUBSCRIBED'));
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
  const seat = (t: DiningTable) => patchTable(t.id, { status: 'seated', seated_at: new Date().toISOString() });
  const askBill = (t: DiningTable) => patchTable(t.id, { status: 'bill', bill_asked_at: new Date().toISOString() });

  const freeTable = async (t: DiningTable) => {
    const open = orders.filter((o) => o.table_id === t.id && isOpen(o));
    await Promise.all(open.map((o) => patchOrder(o.id, { status: 'served' })));
    await patchTable(t.id, { status: 'free', waiter_called_at: null, waiter_ack_at: null, bill_asked_at: null, seated_at: null });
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
  const addTable = async (t: { label: string; section: string; capacity: number }) => {
    const id = `tbl-${slug}-${Date.now().toString(36)}`;
    const { error: e } = await sb.from('dining_tables').insert({ id, restaurant_id: slug, label: t.label, section: t.section, capacity: t.capacity, sort_order: tables.length + 1 });
    if (e) { setError(e.message); return false; }
    await load(); return true;
  };
  const saveTable = async (id: string, t: { label: string; section: string; capacity: number }) => {
    const { error: e } = await sb.from('dining_tables').update(t).eq('id', id);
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

  return { renameZone, deleteZone, addTable, saveTable, deleteTable, rotateCode, tables, orders, loading, error, now, live, reload: load, ackWaiter, seat, askBill, freeTable, moveOrder, clearError: () => setError(null) };
}
