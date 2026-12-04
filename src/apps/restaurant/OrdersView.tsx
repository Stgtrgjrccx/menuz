import type { FloorOrder, OrderStatus } from './server';
import { money } from './server';
import { minutesSince, ago } from './floorLogic';
import { useState } from 'react';
import { ChefHat, CheckCircle2, Flame, Inbox } from 'lucide-react';

const COLS: { key: OrderStatus; title: string; next?: { to: OrderStatus; label: string }; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'received', title: 'New', next: { to: 'preparing', label: 'Start cooking' }, icon: Inbox },
  { key: 'preparing', title: 'Cooking', next: { to: 'ready', label: 'Mark ready' }, icon: Flame },
  { key: 'ready', title: 'Ready to serve', next: { to: 'served', label: 'Mark served' }, icon: CheckCircle2 },
];

export function OrdersView({ orders, now, onMove }: { orders: FloorOrder[]; now: number; onMove: (o: FloorOrder, s: OrderStatus) => void }) {
  const [tab, setTab] = useState<OrderStatus>('received');
  const served = orders.filter((o) => o.status === 'served').length;
  orders = orders.filter((o) => o.status !== 'served' && o.status !== 'cancelled');
  return (
    <div>
      <h2 className="text-[20px] font-bold tracking-tight mt-2">Orders</h2>
      <p className="text-[14px] text-[#555] mt-1 rs-num">{served} served today</p>
      <div role="tablist" aria-label="Order stage" className="md:hidden mt-4 glass rounded-full p-1 flex gap-1">
        {COLS.map((c) => { const n = orders.filter((o) => o.status === c.key).length; return (
          <button key={c.key} role="tab" aria-selected={tab === c.key} onClick={() => setTab(c.key)} className={`flex-1 min-h-[44px] rounded-full text-[14px] font-semibold flex items-center justify-center gap-1.5 ${tab === c.key ? 'glass-brand' : 'text-[#333]'}`}>
            {c.title === 'Ready to serve' ? 'Ready' : c.title}<span className="rs-num text-[13px] opacity-80">{n}</span></button>); })}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {COLS.map((c) => {
          const list = orders.filter((o) => o.status === c.key).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
          const Icon = c.icon;
          return (
            <section key={c.key} aria-label={c.title} className={`glass rounded-[28px] p-4 ${tab === c.key ? '' : 'hidden md:block'}`}>
              <h3 className="hidden md:flex items-center gap-2 text-[16px] font-bold px-1 pb-3"><Icon className="w-4 h-4" /> {c.title} <span className="rs-num text-[#666] font-semibold">{list.length}</span></h3>
              {list.length === 0 && <p className="text-[14px] text-[#777] px-1 py-4">Nothing here.</p>}
              <ul className="space-y-3">
                {list.map((o) => (
                  <li key={o.id} className="glass-strong rounded-[20px] p-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[17px] font-bold">{o.table_label || 'Table'}</span>
                      <span className="rs-num text-[13px] text-[#666]">{ago(minutesSince(o.created_at, now))} ago</span>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {o.items.map((l, i) => <li key={i} className="text-[15px]"><span className="rs-num font-semibold">{l.qty}×</span> {l.name}</li>)}
                    </ul>
                    {o.notes && <p className="mt-2 text-[13px] text-[#6b4a00] bg-[#FFF3D6] rounded-xl px-3 py-2">Note: {o.notes}</p>}
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="rs-num text-[14px] text-[#555]">{money(o.subtotal)}</span>
                      {c.next && <button onClick={() => onMove(o, c.next!.to)} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-1.5"><ChefHat className="w-4 h-4" />{c.next.label}</button>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
