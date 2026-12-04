import { Bell, BellRing, Receipt, Flame, Users, Armchair } from 'lucide-react';
import type { DiningTable, FloorOrder } from './server';
import { money } from './server';
import { TState, STATE_WORD, seatingOrders, minutesSince, ago } from './floorLogic';

export const STATE_ICON: Record<TState, React.ComponentType<{ className?: string }>> = {
  calling: Bell, ready: BellRing, bill: Receipt, cooking: Flame, seated: Users, free: Armchair,
};
export const BILL_BG = 'linear-gradient(180deg, #FFD36E, #F2B84B)';
export const STATE_DOT: Record<TState, string> = {
  calling: '#F4511E', ready: '#254638', bill: '#F2B84B', cooking: '#E88A3C', seated: '#8A8A8A', free: '#C9C9C9',
};

// the table top: colour carries state, and every state also has its own icon and word
const TOP: Record<TState, { cls: string; style?: React.CSSProperties }> = {
  calling: { cls: 'glass-brand rs-calling' },
  ready: { cls: 'glass-green' },
  bill: { cls: 'text-[#3d2a00]', style: { background: BILL_BG, border: '0.5px solid rgba(255,255,255,.7)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.8), 0 8px 18px rgba(242,184,75,.4)' } },
  cooking: { cls: 'glass text-[#141414]', style: { background: 'linear-gradient(180deg, rgba(255,255,255,.9), rgba(255,222,196,.75))' } },
  seated: { cls: 'glass-strong text-[#141414]' },
  free: { cls: 'text-[#7a7a7a] border border-dashed border-black/25 bg-white/35' },
};
const CHAIR: Record<TState, string> = {
  calling: 'rgba(244,81,30,.45)', ready: 'rgba(37,70,56,.5)', bill: 'rgba(242,184,75,.7)', cooking: 'rgba(232,138,60,.45)', seated: 'rgba(20,20,20,.18)', free: 'rgba(20,20,20,.10)',
};

/** Shape of the table follows its seats, like the real room. */
function shape(c: number) {
  if (c <= 2) return { w: 58, h: 58, round: true, top: 1, bottom: 1, left: 0, right: 0 };
  if (c <= 4) return { w: 66, h: 66, round: false, top: 2, bottom: 2, left: 0, right: 0 };
  if (c <= 6) return { w: 104, h: 66, round: false, top: 2, bottom: 2, left: 1, right: 1 };
  return { w: 136, h: 66, round: false, top: 3, bottom: 3, left: 1, right: 1 };
}

function Chairs({ n, vertical, color }: { n: number; vertical?: boolean; color: string }) {
  return (
    <div className={`flex ${vertical ? 'flex-col' : 'flex-row'} items-center justify-center gap-[7px]`} aria-hidden>
      {Array.from({ length: n }).map((_, i) => (
        <span key={i} style={{ width: vertical ? 9 : 20, height: vertical ? 20 : 9, borderRadius: 6, background: color }} />
      ))}
    </div>
  );
}

export function TableCluster({ t, state, orders, now, onOpen }: {
  t: DiningTable; state: TState; orders: FloorOrder[]; now: number; onOpen: () => void;
}) {
  const Icon = STATE_ICON[state];
  const s = shape(t.capacity || 4);
  const mine = seatingOrders(t, orders);
  const total = mine.reduce((sum, o) => sum + o.subtotal, 0);
  const since =
    state === 'calling' ? t.waiter_called_at :
    state === 'bill' ? t.bill_asked_at :
    state === 'ready' ? mine.find((o) => o.status === 'ready')?.created_at :
    t.seated_at;
  const mins = minutesSince(since, now);
  const number = t.label.replace(/^table\s*/i, '');
  const top = TOP[state];
  const color = CHAIR[state];
  const longLabel = number.length > 4;

  return (
    <button
      onClick={onOpen}
      aria-label={`${t.label}, ${STATE_WORD[state]}${state !== 'free' ? ', ' + ago(mins) : ''}, ${t.capacity} seats`}
      className="group flex flex-col items-center gap-2 p-1.5 rounded-[26px] transition-transform active:scale-[.96] hover:-translate-y-0.5"
    >
      <div className="inline-grid items-center justify-items-center" style={{ gridTemplateColumns: 'auto auto auto', gap: 6 }}>
        <span /><Chairs n={s.top} color={color} /><span />
        <Chairs n={s.left} vertical color={color} />
        <div
          className={`${top.cls} flex flex-col items-center justify-center`}
          style={{ width: s.w, height: s.h, borderRadius: s.round ? 999 : 20, ...top.style }}
        >
          <span className={`rs-num font-bold leading-none tracking-tight ${longLabel ? 'text-[13px] px-1 text-center' : 'text-[22px]'}`}>{number}</span>
          <Icon className="w-[14px] h-[14px] mt-1 opacity-85" />
        </div>
        <Chairs n={s.right} vertical color={color} />
        <span /><Chairs n={s.bottom} color={color} /><span />
      </div>
      <div className="text-center leading-tight">
        <div className="text-[12.5px] font-semibold">{STATE_WORD[state]}</div>
        <div className="rs-num text-[11.5px] text-[#5a5a5a]">
          {state === 'free' ? `${t.capacity} seats` : `${ago(mins)}${total > 0 ? ' · ' + money(total) : ''}`}
        </div>
      </div>
    </button>
  );
}
