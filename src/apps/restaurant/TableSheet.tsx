import { useEffect, useState } from 'react';
import { X, ChefHat, CheckCircle2, Receipt, DoorOpen, Armchair, Bell, FlaskConical } from 'lucide-react';
import type { DiningTable, FloorOrder, OrderStatus } from './server';
import { money } from './server';
import { TState, STATE_WORD, seatingOrders, minutesSince, ago } from './floorLogic';
import { STATE_ICON } from './Tile';
import { GuestCardView } from './GuestCardView';
import type { GuestCard } from './useGuests';

const NEXT: Record<string, { to: OrderStatus; label: string } | undefined> = {
  received: { to: 'preparing', label: 'Start cooking' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'served', label: 'Mark served' },
};
const PILL: Record<OrderStatus, string> = {
  received: 'New', preparing: 'Cooking', ready: 'Ready', served: 'Served', cancelled: 'Cancelled',
};

export function TableSheet({ t, state, orders, now, onClose, onSettings, actions, guests, onUsePrize, onBirthday }: {
  guests: GuestCard[]; onUsePrize: (id: string) => Promise<boolean>; onBirthday: (guestId: string, d: number, m: number) => Promise<boolean>;
  t: DiningTable; state: TState; orders: FloorOrder[]; now: number; onClose: () => void; onSettings: () => void;
  actions: {
    ackWaiter: (t: DiningTable) => void; seat: (t: DiningTable) => void; askBill: (t: DiningTable) => void;
    freeTable: (t: DiningTable) => Promise<void>; moveOrder: (o: FloorOrder, s: OrderStatus) => void;
    testCall: (t: DiningTable) => void; testOrder: (t: DiningTable) => void;
  };
}) {
  const [confirmClose, setConfirmClose] = useState(false);
  const mine = seatingOrders(t, orders).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  const total = mine.reduce((s, o) => s + o.subtotal, 0);
  const Icon = STATE_ICON[state];

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={`${t.label}`}
        className="rs-sheet glass-sheet relative w-full md:w-[420px] max-h-[90dvh] md:max-h-none md:h-full rounded-t-[30px] md:rounded-none md:rounded-l-[30px] flex flex-col">
        <div className="flex items-start justify-between px-6 pt-6 pb-3">
          <div>
            <h2 className="text-[26px] font-bold tracking-tight leading-none">{t.label}</h2>
            <p className="mt-1.5 text-[14px] text-[#555] flex items-center gap-1.5">
              <Icon className="w-4 h-4" /> {STATE_WORD[state]} · {t.section}
              {t.seated_at && state !== 'free' && <span className="rs-num"> · seated {ago(minutesSince(t.seated_at, now))}</span>}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 -mt-1 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>

        <div className="rs-scroll overflow-y-auto px-6 pb-6 flex-1 min-h-0">
          {state === 'calling' && (
            <button onClick={() => actions.ackWaiter(t)} className="rs-btn glass-brand w-full text-[17px] flex items-center justify-center gap-2 mb-4">
              <Bell className="w-5 h-5" /> On my way
            </button>
          )}

          {state === 'free' && (
            <button onClick={() => actions.seat(t)} className="rs-btn glass-strong w-full text-[16px] flex items-center justify-center gap-2 mb-4">
              <Armchair className="w-5 h-5" /> Seat guests here
            </button>
          )}

          {guests.length > 0 && (
            <ul className="mb-4 space-y-3" aria-label="Guests at this table">
              {guests.map((c) => <li key={c.guest_id}><GuestCardView g={c} onUse={onUsePrize} onBirthday={onBirthday} /></li>)}
            </ul>
          )}

          {mine.length === 0 && state !== 'free' && <p className="text-[15px] text-[#555] py-3">No order yet. The guests are looking at the menu.</p>}

          <ul className="space-y-3">
            {mine.map((o) => {
              const next = NEXT[o.status];
              return (
                <li key={o.id} className="glass rounded-[20px] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold px-2.5 py-1 rounded-full bg-black/5">{PILL[o.status]}</span>
                    <span className="rs-num text-[13px] text-[#666]">{ago(minutesSince(o.created_at, now))} ago</span>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {o.items.map((l, i) => (
                      <li key={i} className="flex justify-between gap-3 text-[15px]">
                        <span><span className="rs-num font-semibold">{l.qty}×</span> {l.name}</span>
                        <span className="rs-num text-[#555]">{money(l.price * l.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  {o.notes && <p className="mt-2 text-[13px] text-[#6b4a00] bg-[#FFF3D6] rounded-xl px-3 py-2">Note: {o.notes}</p>}
                  {next && (
                    <button onClick={() => actions.moveOrder(o, next.to)} className="rs-btn glass-strong w-full mt-3 text-[15px] flex items-center justify-center gap-2">
                      {o.status === 'ready' ? <CheckCircle2 className="w-4 h-4" /> : <ChefHat className="w-4 h-4" />} {next.label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {mine.length > 0 && (
            <div className="mt-4 flex items-baseline justify-between px-1">
              <span className="text-[15px] font-semibold">Bill so far</span>
              <span className="rs-num text-[24px] font-bold">{money(total)}</span>
            </div>
          )}

          {state !== 'free' && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => actions.askBill(t)} disabled={t.status === 'bill'} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2">
                <Receipt className="w-4 h-4" /> {t.status === 'bill' ? 'Bill asked' : 'Guests want bill'}
              </button>
              {!confirmClose ? (
                <button onClick={() => setConfirmClose(true)} className="rs-btn glass-green text-[15px] flex items-center justify-center gap-2">
                  <DoorOpen className="w-4 h-4" /> Paid, free table
                </button>
              ) : (
                <button onClick={async () => { await actions.freeTable(t); onClose(); }} className="rs-btn glass-brand text-[15px]">Yes, free {t.label}</button>
              )}
            </div>
          )}

          <button onClick={onSettings} className="rs-btn glass-strong w-full mt-6 text-[15px]">Edit table, QR code or delete</button>
          <div className="mt-5 pt-4 border-t border-black/10">
            <p className="text-[12px] text-[#666] flex items-center gap-1.5 mb-2"><FlaskConical className="w-3.5 h-3.5" /> Preview: act as a guest at this table</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => actions.testCall(t)} className="rs-btn glass text-[14px]" style={{ minHeight: 44 }}>Guest calls waiter</button>
              <button onClick={() => actions.testOrder(t)} className="rs-btn glass text-[14px]" style={{ minHeight: 44 }}>Guest orders</button>
            </div>
            <p className="mt-2 text-[12px] text-[#777]">Uses the same server calls as the Menuz customer app.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
