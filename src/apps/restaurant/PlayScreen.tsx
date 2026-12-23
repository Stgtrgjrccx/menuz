import { useEffect, useState } from 'react';
import { Plus, Trash2, Loader2, Trophy, Ticket, Gift } from 'lucide-react';
import { useProfile } from './useProfile';
import { QuizScreen } from './QuizScreen';
import { PageTitle, Saved, inputCls, areaCls } from './ui';

interface Offer { id: string; title: string; description: string; reward_type: string; reward_item_name: string; win_probability_percent: number; is_active: boolean; terms: string; redemption_code_prefix: string }
const TYPES: [string, string][] = [['free_drink', 'Free drink'], ['free_dessert', 'Free dessert'], ['free_starter', 'Free starter'], ['free_food_item', 'Free dish'], ['discount', 'Discount']];

function OfferSheet({ initial, onSave, onDelete, onClose, slug }: { initial: Offer | null; onSave: (o: Offer) => void; onDelete?: () => void; onClose: () => void; slug: string }) {
  const [o, setO] = useState<Offer>(initial || { id: `ch-${slug}-${Date.now().toString(36)}`, title: '', description: '', reward_type: 'free_dessert', reward_item_name: '', win_probability_percent: 20, is_active: true, terms: 'Valid on dine-in. One per table.', redemption_code_prefix: slug.slice(0, 3).toUpperCase() });
  const [del, setDel] = useState(false);
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Prize" className="rs-sheet glass-sheet relative w-full md:w-[480px] max-h-[92dvh] overflow-y-auto rounded-t-[30px] md:rounded-[30px] p-6">
        <h2 className="text-[22px] font-bold tracking-tight">{initial ? 'Edit prize' : 'Add a prize'}</h2>
        <label htmlFor="of-t" className="block mt-4 text-[13px] font-semibold">What do diners win?</label>
        <input id="of-t" value={o.title} onChange={(e) => setO({ ...o, title: e.target.value, reward_item_name: e.target.value })} placeholder="Free brownie" className={inputCls} />
        <fieldset className="mt-4"><legend className="text-[13px] font-semibold">Kind</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">{TYPES.map(([k, l]) => <button key={k} type="button" aria-pressed={o.reward_type === k} onClick={() => setO({ ...o, reward_type: k })} className={`min-h-[46px] rounded-2xl border text-[14px] font-semibold ${o.reward_type === k ? 'glass-lens border-[#F4511E] text-[#B33A12]' : 'bg-white/60 border-black/10'}`}>{l}</button>)}</div></fieldset>
                <label htmlFor="of-terms" className="block mt-4 text-[13px] font-semibold">Rules</label>
        <textarea id="of-terms" rows={2} value={o.terms} onChange={(e) => setO({ ...o, terms: e.target.value })} className={areaCls} />
        <button disabled={!o.title.trim()} onClick={() => { onSave({ ...o, title: o.title.trim(), description: o.description || o.title.trim() }); onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">Save prize</button>
        {onDelete && (del ? <button onClick={() => { onDelete(); onClose(); }} className="rs-btn glass-brand w-full mt-3 text-[15px]">Yes, delete this prize</button> : <button onClick={() => setDel(true)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E] flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Delete prize</button>)}
        <button onClick={onClose} className="rs-btn glass w-full mt-3 text-[14px]">Cancel</button>
      </div>
    </div>
  );
}

/** "2 winners in every 12 players": exact, drawn from a shuffled box on the server, so it really is 2 in 12. */
function OddsCard({ p, save, state }: { p: any; save: (patch: any) => Promise<boolean>; state: any }) {
  const cur = p.settings.odds?.scratch || {};
  const [of, setOf] = useState<number>(Number(cur.of) || 12);
  const [win, setWin] = useState<number>(Number.isFinite(Number(cur.win)) && cur.win !== undefined ? Number(cur.win) : 2);
  const [prize, setPrize] = useState<string>(p.settings.scratch_prize || 'Free starter');
  const push = (w: number, o: number, pr = prize) => save({ settings: { odds: { scratch: { win: w, of: o }, wheel: { win: w, of: o } }, scratch_prize: pr.trim() || 'Free starter' } });
  const setOfN = (n: number) => { const o = Math.min(50, Math.max(2, n)); const w = Math.min(win, o); setOf(o); setWin(w); push(w, o); };
  const setWinN = (n: number) => { const w = Math.min(of, Math.max(0, n)); setWin(w); push(w, of); };
  const Step = ({ v, set, label }: { v: number; set: (n: number) => void; label: string }) => (
    <div className="flex items-center justify-between rounded-2xl bg-white/60 p-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => set(v - 1)} className="w-11 h-11 rounded-xl glass-strong text-[22px] font-bold">−</button>
      <span className="rs-num text-[22px] font-bold">{v}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => set(v + 1)} className="w-11 h-11 rounded-xl glass-strong text-[22px] font-bold">+</button>
    </div>
  );
  return (
    <>
      <section className="glass rounded-[26px] p-5">
        <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-2xl bg-[#FFE9DF] text-[#B33A12] flex items-center justify-center"><Ticket className="w-5 h-5" /></span>
          <h3 className="text-[17px] font-bold">Win chance</h3></div>
        <p className="rs-num mt-4 text-[44px] leading-none font-bold text-[#B33A12]">{win}<span className="text-[22px] font-semibold text-[#777]"> in {of}</span></p>
        <p className="text-[14px] text-[#666] mt-1">tables win</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div><p className="text-[12.5px] font-semibold text-[#777] mb-1.5">Every</p><Step v={of} set={setOfN} label="tables" /></div>
          <div><p className="text-[12.5px] font-semibold text-[#777] mb-1.5">Winners</p><Step v={win} set={setWinN} label="winning tables" /></div>
        </div>
        <Saved state={state} />
      </section>
      <section className="glass rounded-[26px] p-5">
        <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-2xl bg-[#E4F4EA] text-[#1F7A43] flex items-center justify-center"><Gift className="w-5 h-5" /></span>
          <h3 className="text-[17px] font-bold">Scratch prize</h3></div>
        <label htmlFor="sc-prize" className="sr-only">Scratch card prize</label>
        <input id="sc-prize" value={prize} onChange={(e) => setPrize(e.target.value)} onBlur={() => push(win, of, prize)} placeholder="Free starter" className={`${inputCls} mt-4`} />
      </section>
    </>
  );
}

export function PlayScreen({ slug }: { slug: string }) {
  const { p, state, save } = useProfile(slug);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [sheet, setSheet] = useState<Offer | 'new' | null>(null);
  const [quiz, setQuiz] = useState(false);
  useEffect(() => { if (p && !offers) setOffers(Array.isArray(p.settings.challenges) ? p.settings.challenges : []); }, [p, offers]);
  if (!p || !offers) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (quiz) return <QuizScreen slug={slug} back={() => setQuiz(false)} />;
  const saveOffers = (list: Offer[]) => { setOffers(list); save({ settings: { challenges: list } }); };

  return (
    <div>
      <PageTitle title="Play & rewards" />
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <button onClick={() => setQuiz(true)} className="glass rounded-[26px] p-5 text-left md:col-span-2 flex items-center gap-4 min-h-[88px]">
          <span className="w-12 h-12 rounded-2xl bg-[#EDE7FB] text-[#5B3FB5] flex items-center justify-center shrink-0"><Trophy className="w-6 h-6" /></span>
          <span className="flex-1 min-w-0"><span className="block text-[17px] font-bold">Live quiz</span><span className="block text-[14px] text-[#666]">Start a quiz for your tables</span></span>
          <span className="rs-btn glass-brand px-5 text-[15px] shrink-0">Open</span>
        </button>
        <OddsCard p={p} save={save} state={state} />
      </div>
      <h3 className="text-[17px] font-bold mt-6">Prizes</h3>
      {!offers.length && <p className="text-[13.5px] text-[#666] mt-1">None added. Diners see Menuz’s standard prizes.</p>}
      <ul className="mt-3 grid grid-cols-2 lg:grid-cols-3 gap-3">
        {offers.map((o) => (
          <li key={o.id} className={`glass rounded-[24px] p-4 flex flex-col ${o.is_active ? '' : 'opacity-60'}`}>
            <button onClick={() => setSheet(o)} className="text-left min-h-[64px]"><span className="block text-[16px] font-semibold leading-snug break-words line-clamp-2">{o.title}</span><span className="block text-[13px] text-[#666] mt-0.5">{TYPES.find((t) => t[0] === o.reward_type)?.[1]}</span></button>
            <button role="switch" aria-checked={o.is_active} aria-label={`${o.title} on or off`} onClick={() => saveOffers(offers.map((x) => x.id === o.id ? { ...x, is_active: !x.is_active } : x))} className={`mt-3 shrink-0 w-[52px] h-[32px] rounded-full p-[3px] ${o.is_active ? 'bg-[#2E9B57]' : 'bg-[#C9C9C9]'}`}><span className={`block w-[26px] h-[26px] rounded-full bg-white shadow transition-transform ${o.is_active ? 'translate-x-[20px]' : ''}`} /></button>
          </li>
        ))}
        <li><button onClick={() => setSheet('new')} className="w-full h-full min-h-[120px] rounded-[24px] border-2 border-dashed border-[#F4511E]/50 text-[#B33A12] font-semibold text-[15px] flex flex-col items-center justify-center gap-1.5"><Plus className="w-6 h-6" />Add a prize</button></li>
      </ul>
      {sheet && <OfferSheet slug={slug} initial={sheet === 'new' ? null : sheet} onClose={() => setSheet(null)} onSave={(o) => saveOffers(offers.some((x) => x.id === o.id) ? offers.map((x) => x.id === o.id ? o : x) : [...offers, o])} onDelete={sheet === 'new' ? undefined : () => saveOffers(offers.filter((x) => x.id !== (sheet as Offer).id))} />}
    </div>
  );
}
