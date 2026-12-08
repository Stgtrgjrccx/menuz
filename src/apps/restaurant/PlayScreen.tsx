import { useEffect, useState } from 'react';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { useProfile } from './useProfile';
import { QuizScreen } from './QuizScreen';
import { PageTitle, Card, Toggle, Saved, inputCls, areaCls } from './ui';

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
        <p className="mt-4 text-[13px] text-[#555]">How often prizes are won is set once for all prizes, in “Scratch card and wheel odds”.</p>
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
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer ${label}`} onClick={() => set(v - 1)} className="w-12 h-12 rounded-2xl glass-strong text-[22px] font-bold">−</button>
      <span className="rs-num w-12 text-center text-[24px] font-bold">{v}</span>
      <button type="button" aria-label={`More ${label}`} onClick={() => set(v + 1)} className="w-12 h-12 rounded-2xl glass-strong text-[22px] font-bold">+</button>
    </div>
  );
  return (
    <Card title="Scratch card and wheel odds" hint="Decide how many tables win. The draw is exact: in every group of tables, this many win, no more and no less.">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="text-[15px] font-semibold">Out of every</span><Step v={of} set={setOfN} label="tables" />
        <span className="text-[15px] font-semibold">tables,</span><Step v={win} set={setWinN} label="winning tables" />
        <span className="text-[15px] font-semibold">win.</span>
      </div>
      <p className="mt-3 text-[14px] text-[#555]">That is {win} in {of} tables. Every guest at a table can scratch and spin, but a table can win only once. It can win again after the table is freed and a new party sits down.</p>
      <label htmlFor="sc-prize" className="block mt-4 text-[13px] font-semibold">Scratch card prize</label>
      <input id="sc-prize" value={prize} onChange={(e) => setPrize(e.target.value)} onBlur={() => push(win, of, prize)} placeholder="Free starter" className={inputCls} />
      <Saved state={state} />
    </Card>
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
      <PageTitle title="Play & rewards" intro="Games your diners play at the table, and the prizes they can win." />
      <Card title="Live quiz" hint="Run a timed quiz for your tables: pick topics, check the questions, open a lobby, start. Winners are announced on every phone.">
        <button onClick={() => setQuiz(true)} className="rs-btn glass-brand w-full text-[16px]">Open Live quiz</button>
      </Card>
      <OddsCard p={p} save={save} state={state} />
      <Card title="Prizes" hint="What diners can win when they play. Switch one off to pause it.">
        {!offers.length && <p className="text-[14px] text-[#555] mb-3">You haven’t added prizes yet, so diners see Menuz’s standard prizes. Add one to take over.</p>}
        <ul className="divide-y divide-black/5">
          {offers.map((o) => (
            <li key={o.id} className="py-2 flex items-center gap-2">
              <button onClick={() => setSheet(o)} className="flex-1 min-w-0 text-left min-h-[52px]"><span className="block text-[16px] font-semibold truncate">{o.title}</span><span className="block text-[13px] text-[#666]">{TYPES.find((t) => t[0] === o.reward_type)?.[1]}</span></button>
              <button role="switch" aria-checked={o.is_active} aria-label={`${o.title} on or off`} onClick={() => saveOffers(offers.map((x) => x.id === o.id ? { ...x, is_active: !x.is_active } : x))} className={`shrink-0 w-[52px] h-[32px] rounded-full p-[3px] ${o.is_active ? 'bg-[#2E9B57]' : 'bg-[#C9C9C9]'}`}><span className={`block w-[26px] h-[26px] rounded-full bg-white shadow transition-transform ${o.is_active ? 'translate-x-[20px]' : ''}`} /></button>
            </li>
          ))}
        </ul>
        <button onClick={() => setSheet('new')} className="rs-btn glass-brand w-full mt-3 text-[15px] flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add a prize</button>
      </Card>
      <Card title="Redeeming a prize"><p className="text-[14px] text-[#555]">A diner shows you a code on their phone. Checking and marking codes as used from here is coming next, because prizes must first be decided on the server.</p></Card>
      {sheet && <OfferSheet slug={slug} initial={sheet === 'new' ? null : sheet} onClose={() => setSheet(null)} onSave={(o) => saveOffers(offers.some((x) => x.id === o.id) ? offers.map((x) => x.id === o.id ? o : x) : [...offers, o])} onDelete={sheet === 'new' ? undefined : () => saveOffers(offers.filter((x) => x.id !== (sheet as Offer).id))} />}
    </div>
  );
}
