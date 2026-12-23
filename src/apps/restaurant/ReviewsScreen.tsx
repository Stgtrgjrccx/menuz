import { useEffect, useMemo, useState } from 'react';
import { Star, Loader2 } from 'lucide-react';
import { sb } from './server';
import { PageTitle, Card } from './ui';

interface Rev { id: string; rating: number; comment: string; customer_name: string; created_at: string }

export function ReviewsScreen({ slug, back }: { slug: string; back?: () => void }) {
  const [rows, setRows] = useState<Rev[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    const load = async () => { const { data, error } = await sb.from('reviews').select('*').eq('restaurant_id', slug).order('created_at', { ascending: false }).limit(200); if (!on) return; if (error) { setErr(error.message); setRows([]); } else { setErr(''); setRows(data as Rev[]); } };
    load();
    const ch = sb.channel(`rev-${slug}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reviews', filter: `restaurant_id=eq.${slug}` }, load).subscribe();
    return () => { on = false; sb.removeChannel(ch); };
  }, [slug]);
  const stats = useMemo(() => {
    const r = rows || []; const avg = r.length ? r.reduce((s, x) => s + x.rating, 0) / r.length : 0;
    return { n: r.length, avg, dist: [5, 4, 3, 2, 1].map((s) => ({ s, c: r.filter((x) => x.rating === s).length })) };
  }, [rows]);
  if (!rows) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  const missing = /reviews|relation|schema cache/i.test(err);
  return (
    <div>
      <PageTitle title="Reviews" intro="Star ratings diners give after their meal." back={back} />
      {missing && <p role="alert" className="mt-4 rounded-2xl bg-[#FFF3D6] text-[#6b4a00] text-[14px] px-4 py-3">Reviews are not switched on for this server yet. Menuz needs to run the “part 4” setup once.</p>}
      {!missing && err && <p role="alert" className="mt-4 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">{err}</p>}
      {!missing && (
        <>
          <Card>
            <div className="flex items-center gap-4">
              <div><div className="rs-num text-[44px] font-bold leading-none">{stats.n ? stats.avg.toFixed(1) : '–'}</div><div className="text-[13px] text-[#666] mt-1">{stats.n} rating{stats.n === 1 ? '' : 's'}</div></div>
              <ul className="flex-1 space-y-1" aria-label="Ratings breakdown">{stats.dist.map(({ s, c }) => (
                <li key={s} className="flex items-center gap-2 text-[12px]"><span className="w-4 rs-num">{s}★</span><span className="flex-1 h-2 rounded-full bg-black/10 overflow-hidden"><span className="block h-full bg-[#F4511E]" style={{ width: stats.n ? `${(c / stats.n) * 100}%` : 0 }} /></span><span className="w-6 text-right rs-num">{c}</span></li>))}</ul>
            </div>
          </Card>
          {!rows.length && <Card><p className="text-[15px] text-[#555]">No ratings yet. They appear here the moment a diner rates you.</p></Card>}
          <ul className="mt-4 space-y-3">{rows.map((r) => (
            <li key={r.id} className="glass rounded-[22px] p-4">
              <div className="flex items-center justify-between gap-3"><span className="text-[16px] font-semibold truncate">{r.customer_name}</span><span className="text-[12px] text-[#666] shrink-0">{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div>
              <div className="flex gap-0.5 mt-1" aria-label={`${r.rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-4 h-4 ${n <= r.rating ? 'fill-[#F4B400] text-[#F4B400]' : 'text-[#ccc]'}`} />)}</div>
              {r.comment && <p className="mt-2 text-[15px]">{r.comment}</p>}
            </li>))}</ul>
        </>
      )}
    </div>
  );
}
