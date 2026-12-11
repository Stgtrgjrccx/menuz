import { useState } from 'react';
import { Cake, Gift, History, UserRound, UtensilsCrossed } from 'lucide-react';
import { MONTHS, formatBirthday, isValidBirthday } from '../../utils/birthday';
import type { GuestCard } from './useGuests';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
const KIND: Record<string, string> = { scratch: 'Scratch card', wheel: 'Prize wheel', quiz: 'Quiz win', free_meal: 'Free meal', birthday: 'Birthday treat' };

/** Everything the order taker should know about a guest, at a glance, with the prizes they can give right now. */
function AddBirthday({ onSave }: { onSave: (d: number, m: number) => Promise<boolean> }) {
  const [d, setD] = useState(''); const [m, setM] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ok = !!d && !!m && isValidBirthday(Number(d), Number(m));
  const sel = 'h-11 rounded-xl px-2 text-[15px] bg-white/80 border border-black/10 flex-1 min-w-0';
  return (
    <div className="mt-1">
      <div className="flex gap-2 items-center">
        <select aria-label="Birthday day" value={d} onChange={(e) => setD(e.target.value)} className={sel}><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
        <select aria-label="Birthday month" value={m} onChange={(e) => setM(e.target.value)} className={sel}><option value="">Month</option>{MONTHS.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select>
        <button disabled={!ok || busy} onClick={async () => { setBusy(true); setErr(''); const done = await onSave(Number(d), Number(m)); setBusy(false); if (!done) setErr('Could not save. Try again.'); }} className="rs-btn glass-brand px-4 text-[14px] shrink-0 disabled:opacity-50">{busy ? '…' : 'Save'}</button>
      </div>
      {d && m && !ok && <p className="text-[12px] text-[#B3261E] mt-1">That date does not exist.</p>}
      {err && <p role="alert" className="text-[12px] text-[#B3261E] mt-1">{err}</p>}
    </div>
  );
}

export function GuestCardView({ g, onUse, onBirthday }: { g: GuestCard; onUse: (id: string) => Promise<boolean>; onBirthday?: (guestId: string, d: number, m: number) => Promise<boolean> }) {
  const [busy, setBusy] = useState('');
  const first = g.visits <= 1;
  return (
    <div className="glass-strong rounded-[22px] p-4">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-full glass flex items-center justify-center shrink-0"><UserRound className="w-5 h-5 text-[#254638]" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-bold leading-tight break-words">{g.name}</p>
          <p className="text-[13px] text-[#555]">{g.table ? <span className="font-semibold">{g.table} · </span> : null}{first ? 'First visit here' : `Visit number ${g.visits}`}</p>
        </div>
      </div>
      <ul className="mt-3 space-y-1.5 text-[14px] text-[#333]">
        <li className="flex items-start gap-2"><History className="w-4 h-4 mt-0.5 shrink-0 text-[#777]" /><span>{g.last_visit ? `Last visit ${day(g.last_visit)}` : 'No earlier visit on record'}</span></li>
        <li className="flex items-start gap-2"><UtensilsCrossed className="w-4 h-4 mt-0.5 shrink-0 text-[#777]" /><span className="break-words min-w-0">{g.last_items?.length ? `Last time: ${g.last_items.join(', ')}` : 'No earlier order on record'}</span></li>
        {g.birth_day && g.birth_month ? <li className="flex items-start gap-2"><Cake className="w-4 h-4 mt-0.5 shrink-0 text-[#777]" /><span>Birthday {formatBirthday(g.birth_day, g.birth_month)}</span></li>
          : onBirthday ? <li className="flex items-start gap-2"><Cake className="w-4 h-4 mt-2.5 shrink-0 text-[#777]" /><span className="flex-1 min-w-0"><span className="block text-[13px] text-[#666]">Birthday not given yet</span><AddBirthday onSave={(d, m) => onBirthday(g.guest_id, d, m)} /></span></li> : null}
      </ul>
      {g.prizes.length > 0 && (
        <div className="mt-3 rounded-2xl p-3" style={{ background: '#FDE5DD' }}>
          <p className="text-[12px] font-semibold tracking-[0.1em] text-[#B33A12] flex items-center gap-1.5"><Gift className="w-4 h-4" />TO GIVE</p>
          <ul className="mt-1.5 space-y-2">
            {g.prizes.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold break-words">{p.title}</span><span className="block text-[12px] text-[#666]">{KIND[p.kind] || p.kind} · {daysLeft(p.expires_at)} day{daysLeft(p.expires_at) === 1 ? '' : 's'} left</span></span>
                <button disabled={busy === p.id} onClick={async () => { setBusy(p.id); await onUse(p.id); setBusy(''); }} className="rs-btn glass-brand px-4 text-[14px] shrink-0 disabled:opacity-60">{busy === p.id ? '…' : 'Mark used'}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
