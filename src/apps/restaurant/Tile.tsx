import { Bell, BellRing, Receipt, Flame, Users, Armchair } from 'lucide-react';
import type { DiningTable, FloorOrder } from './server';
import { money } from './server';
import { TState, STATE_WORD, seatingOrders, minutesSince, ago } from './floorLogic';

export const STATE_ICON: Record<TState, React.ComponentType<{ className?: string }>> = {
  calling: Bell, ready: BellRing, bill: Receipt, cooking: Flame, seated: Users, free: Armchair,
};

// Colour carries state, but every state also has its own icon and word.
export const STATE_STYLE: Record<TState, string> = {
  calling: 'glass-brand rs-calling',
  ready: 'glass-green',
  bill: 'text-[#3d2a00]',
  cooking: 'glass text-[#141414]',
  seated: 'glass text-[#141414]',
  free: 'text-[#6b6b6b] border border-dashed border-black/20 bg-white/30',
};
export const BILL_BG = 'linear-gradient(180deg, #FFD36E, #F2B84B)';

export function Tile({ t, state, orders, now, onOpen }: {
  t: DiningTable; state: TState; orders: FloorOrder[]; now: number; onOpen: () => void;
}) {
  const Icon = STATE_ICON[state];
  const mine = seatingOrders(t, orders);
  const total = mine.reduce((s, o) => s + o.subtotal, 0);
  const since =
    state === 'calling' ? t.waiter_called_at :
    state === 'bill' ? t.bill_asked_at :
    state === 'ready' ? mine.find((o) => o.status === 'ready')?.created_at :
    t.seated_at;
  const mins = minutesSince(since, now);
  const number = t.label.replace(/^table\s*/i, '');
  return (
    <button
      onClick={onOpen}
      aria-label={`${t.label}, ${STATE_WORD[state]}${state !== 'free' ? ', ' + ago(mins) : ''}`}
      className={`relative rounded-[22px] p-3 text-left min-h-[104px] flex flex-col justify-between transition-transform active:scale-[.97] ${STATE_STYLE[state]}`}
      style={state === 'bill' ? { background: BILL_BG, border: '0.5px solid rgba(255,255,255,.6)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.7), 0 8px 20px rgba(242,184,75,.35)' } : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="rs-num text-[26px] leading-none font-bold tracking-tight">{number}</span>
        <Icon className="w-[18px] h-[18px] opacity-90" />
      </div>
      <div>
        <div className="text-[13px] font-semibold leading-tight">{STATE_WORD[state]}</div>
        <div className="rs-num text-[12px] opacity-80 mt-0.5">
          {state === 'free' ? `${t.capacity} seats` : `${ago(mins)}${total > 0 ? ' · ' + money(total) : ''}`}
        </div>
      </div>
    </button>
  );
}
