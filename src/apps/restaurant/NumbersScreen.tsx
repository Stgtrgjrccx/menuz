import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { sb, money } from './server';
import { PageTitle, Card } from './ui';

interface O { status: string; subtotal: number; items: { name: string; qty: number }[]; created_at: string }
const RANGES: [number, string][] = [[1, 'Today'], [7, '7 days'], [30, '30 days']];

export function NumbersScreen({ slug, back }: { slug: string; back?: () => void }) {
  const [days, setDays] = useState(7);
  const [rows, setRows] = useState<O[] | null>(null);
  useEffect(() => {
    let on = true; setRows(null);
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (days - 1));
    sb.from('orders').select('status, subtotal, items, created_at').eq('restaurant_id', slug).gte('created_at', from.toISOString()).neq('status', 'cancelled').limit(5000).then(({ data }) => on && setRows((data || []) as O[]));
    return () => { on = false; };
  }, [slug, days]);
  const s = useMemo(() => {
    const r = rows || []; const sales = r.reduce((a, o) => a + Number(o.subtotal), 0);
    const dish = new Map<string, number>(); const hours = new Array(24).fill(0);
    r.forEach((o) => { (o.items || []).forEach((i) => dish.set(i.name, (dish.get(i.name) || 0) + i.qty)); hours[new Date(o.created_at).getHours()]++; });
    const top = [...dish.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const peak = hours.indexOf(Math.max(...hours));
    const fmt = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;
    return { n: r.length, sales, avg: r.length ? sales / r.length : 0, top, peak: r.length ? `${fmt(peak)} – ${fmt((peak + 1) % 24)}` : '–' };
  }, [rows]);
  return (
    <div>
      <PageTitle title="Numbers" intro="How your restaurant is doing, from orders placed through Menuz." back={back} />
      <div role="radiogroup" aria-label="Period" className="mt-4 glass rounded-full p-1 flex gap-1">{RANGES.map(([d, l]) => <button key={d} role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={`flex-1 min-h-[44px] rounded-full text-[14px] font-semibold ${days === d ? 'glass-brand' : 'text-[#333]'}`}>{l}</button>)}</div>
      {!rows ? <div className="flex justify-center py-12" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div> : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[['Sales', money(s.sales)], ['Orders', String(s.n)], ['Average order', money(s.avg)], ['Busiest hour', s.peak]].map(([l, v]) => (
              <div key={l} className="glass rounded-[22px] p-4"><div className="text-[13px] text-[#666]">{l}</div><div className="rs-num text-[22px] font-bold mt-1 break-words">{v}</div></div>))}
          </div>
          <Card title="Best sellers">{s.top.length ? <ol className="space-y-2">{s.top.map(([n, q], i) => <li key={n} className="flex items-center gap-3 text-[15px]"><span className="rs-num w-5 text-[#999]">{i + 1}</span><span className="flex-1 min-w-0 truncate">{n}</span><span className="rs-num font-semibold">{q}</span></li>)}</ol> : <p className="text-[15px] text-[#555]">No orders in this period yet.</p>}</Card>
        </>
      )}
    </div>
  );
}
