import { useEffect, useState } from 'react';
import { Gift, Loader2, Search } from 'lucide-react';
import { GuestCardView } from './GuestCardView';
import type { GuestCard, WaitingPrize } from './useGuests';
import { PageTitle, inputCls } from './ui';

const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));

export function GuestsScreen({ g }: { g: ReturnType<typeof import('./useGuests').useGuests> }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<GuestCard[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return; }
    const t = window.setTimeout(async () => setFound(await g.find(q.trim())), 300);
    return () => window.clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g.loaded) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (g.error === 'setup') return <div><PageTitle title="Guests" intro="Who is dining, what they had last time, and the prizes you can give." /><p className="glass rounded-[22px] p-4 text-[15px]">Guests aren’t switched on yet. Run the part 6 setup in Supabase, then reload.</p></div>;

  return (
    <div>
      <PageTitle title="Guests" intro="Who is dining, what they had last time, and the prizes you can give." />
      <label className="relative block">
        <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#777]" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a guest by name" aria-label="Find a guest by name" className={`${inputCls} pl-12`} />
      </label>

      {found && (
        <section className="mt-4" aria-label="Search results">
          <h3 className="text-[17px] font-bold mb-2">Search results</h3>
          {found.length === 0 ? <p className="text-[15px] text-[#555]">No guest with that name has visited or won here yet.</p>
            : <ul className="space-y-3">{found.map((c) => <li key={c.guest_id}><GuestCardView g={c} onUse={g.markUsed} onBirthday={g.setBirthday} /></li>)}</ul>}
        </section>
      )}

      <section className="mt-6" aria-label="At your tables now">
        <h3 className="text-[17px] font-bold mb-2">At your tables now</h3>
        {g.cards.length === 0 ? <p className="text-[15px] text-[#555]">When a signed-in guest scans a table’s QR code, they show up here with their details.</p>
          : <ul className="space-y-3">{g.cards.map((c) => <li key={c.guest_id}><GuestCardView g={c} onUse={g.markUsed} onBirthday={g.setBirthday} /></li>)}</ul>}
      </section>

      <section className="mt-6" aria-label="Prizes waiting">
        <h3 className="text-[17px] font-bold mb-2 flex items-center gap-2"><Gift className="w-5 h-5 text-[#B33A12]" />Prizes waiting ({g.waiting.length})</h3>
        {g.waiting.length === 0 ? <p className="text-[15px] text-[#555]">No prizes are waiting to be given.</p> : (
          <ul className="glass rounded-[22px] divide-y divide-black/5">
            {g.waiting.map((p: WaitingPrize) => (
              <li key={p.id} className="p-3 flex items-center gap-2">
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold break-words">{p.title}</span><span className="block text-[13px] text-[#666] break-words">{p.guest} · {daysLeft(p.expires_at)} day{daysLeft(p.expires_at) === 1 ? '' : 's'} left</span></span>
                <button onClick={() => g.markUsed(p.id)} className="rs-btn glass-brand px-4 text-[14px] shrink-0">Mark used</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
