import { useMemo } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import type { DiningTable, FloorOrder } from './server';
import { money } from './server';
import { stateOf, URGENT, URGENT_RANK, STATE_WORD, TState, minutesSince, ago, seatingOrders } from './floorLogic';
import { TableCluster, STATE_ICON, BILL_BG, STATE_DOT } from './Tile';

export function FloorView({ tables, orders, now, onOpen, onAck, onServeReady, onAddTable, onZone, loading }: {
  tables: DiningTable[]; orders: FloorOrder[]; now: number; loading: boolean;
  onOpen: (t: DiningTable) => void; onAck: (t: DiningTable) => void; onServeReady: (t: DiningTable) => void; onAddTable: (zone?: string) => void; onZone: (zone: string) => void;
}) {
  const rows = useMemo(() => tables.map((t) => ({ t, s: stateOf(t, orders) })), [tables, orders]);
  const urgent = rows
    .filter((r) => URGENT.includes(r.s))
    .sort((a, b) => URGENT_RANK[a.s] - URGENT_RANK[b.s] || minutesSince(b.t.waiter_called_at || b.t.seated_at, now) - minutesSince(a.t.waiter_called_at || a.t.seated_at, now));
  const zones = useMemo(() => {
    const m = new Map<string, typeof rows>();
    rows.forEach((r) => { const k = r.t.section || 'Main hall'; m.set(k, [...(m.get(k) || []), r]); });
    return [...m.entries()];
  }, [rows]);

  const busy = rows.filter((r) => r.s !== 'free').length;
  const todayOrders = orders.filter((o) => o.status !== 'cancelled');
  const sales = todayOrders.reduce((s, o) => s + o.subtotal, 0);

  if (loading) return <div className="py-20 text-center text-[#666]" role="status">Loading your floor…</div>;
  if (!tables.length) return (
    <div className="glass rounded-[26px] p-8 text-center mt-6">
      <h2 className="text-[20px] font-bold">No tables yet</h2>
      <p className="mt-2 text-[15px] text-[#555]">Add your first table. You can give it a name, a zone and the number of seats.</p>
      <button onClick={() => onAddTable()} className="rs-btn glass-brand px-6 mt-5 text-[16px] inline-flex items-center gap-2"><Plus className="w-5 h-5" /> Add a table</button>
    </div>
  );

  return (
    <div>
      <section aria-label="Needs you now" className="mt-2">
        <h2 className="text-[20px] font-bold tracking-tight">
          {urgent.length ? <>Needs you now <span className="rs-num text-[#F4511E]">{urgent.length}</span></> : 'Nobody needs you right now'}
        </h2>
        {urgent.length === 0 && <p className="text-[15px] text-[#555] mt-1">When a table calls, wants the bill or has food ready, it shows up here.</p>}
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {urgent.map(({ t, s }) => {
            const Icon = STATE_ICON[s];
            const since = s === 'calling' ? t.waiter_called_at : s === 'bill' ? t.bill_asked_at : seatingOrders(t, orders).find((o) => o.status === 'ready')?.created_at;
            const cls = s === 'calling' ? 'glass-brand rs-calling' : s === 'ready' ? 'glass-green' : '';
            return (
              <li key={t.id} className={`rounded-[22px] p-3 md:p-4 flex items-center gap-3 ${cls}`}
                style={s === 'bill' ? { background: BILL_BG, border: '0.5px solid rgba(255,255,255,.6)', color: '#3d2a00' } : undefined}>
                <button onClick={() => onOpen(t)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[48px]">
                  <span className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/25 flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
                  <span className="min-w-0">
                    <span className="block text-[17px] md:text-[18px] font-bold leading-tight">{t.label}</span>
                    <span className="block text-[12px] md:text-[14px] opacity-90 rs-num whitespace-nowrap">{STATE_WORD[s]} · {ago(minutesSince(since, now))}</span>
                  </span>
                </button>
                {s === 'calling' && <button onClick={() => onAck(t)} className="rs-btn bg-white text-[#B33A12] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0">On my way</button>}
                {s === 'ready' && <button onClick={() => onServeReady(t)} className="rs-btn bg-white text-[#254638] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />Served</button>}
                {s === 'bill' && <button onClick={() => onOpen(t)} className="rs-btn bg-white text-[#3d2a00] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0">Open bill</button>}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-3 px-1">
        <h2 className="text-[20px] font-bold tracking-tight">Floor</h2>
        <p className="rs-num text-[13px] md:text-[14px] text-[#555]">{busy} of {rows.length} tables in use · {money(sales)} today · {todayOrders.length} orders</p>
        <button onClick={() => onAddTable()} className="rs-btn glass-brand px-4 text-[14px] inline-flex items-center gap-1.5 basis-full sm:basis-auto mt-2 sm:mt-0 justify-center"><Plus className="w-4 h-4" /> Add table or zone</button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1" aria-label="What the colours mean">
        {(['calling', 'ready', 'bill', 'cooking', 'seated', 'free'] as TState[]).map((k) => (
          <li key={k} className="flex items-center gap-1.5 text-[12px] text-[#555]"><span className="w-2.5 h-2.5 rounded-full" style={{ background: STATE_DOT[k] }} />{STATE_WORD[k]}</li>
        ))}
      </ul>

      <div className="mt-3 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {zones.map(([zone, zr]) => (
          <section key={zone} aria-label={zone} className="glass rounded-[28px] p-3 pt-4 sm:p-5"
            style={{ backgroundImage: 'radial-gradient(rgba(20,20,20,.07) 1px, transparent 1.2px)', backgroundSize: '18px 18px' }}>
            <div className="flex items-baseline justify-between px-1 pb-3">
              <h3 className="text-[17px] font-bold tracking-tight">{zone}</h3>
              <span className="flex items-center gap-2"><span className="rs-num text-[13px] text-[#666]">{zr.filter((r) => r.s !== 'free').length} of {zr.length} in use</span>
                <button onClick={() => onZone(zone)} aria-label={`Rename or remove ${zone}`} className="min-h-[36px] px-3 rounded-full glass-strong text-[12px] font-semibold">Edit zone</button></span>
            </div>
            <div className="flex flex-wrap justify-center gap-y-5 sm:gap-x-3 pb-1">
              {zr.map(({ t, s }) => <div key={t.id} className="w-1/3 sm:w-auto flex justify-center"><TableCluster t={t} state={s as TState} orders={orders} now={now} onOpen={() => onOpen(t)} /></div>)}
              <div className="w-1/3 sm:w-auto flex justify-center self-start"><button onClick={() => onAddTable(zone)} aria-label={`Add a table to ${zone}`} className="w-[66px] h-[66px] mt-[17px] rounded-[20px] border border-dashed border-black/30 text-[#666] flex flex-col items-center justify-center text-[11px] font-semibold gap-0.5"><Plus className="w-5 h-5" />Add</button></div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
