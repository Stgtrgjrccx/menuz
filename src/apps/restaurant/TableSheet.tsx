import { useEffect, useState } from 'react';
import { X, ChefHat, CheckCircle2, Receipt, DoorOpen, Armchair, Bell, FlaskConical, Check, CalendarClock, ArrowRightLeft, Link2, Unlink, Sparkles, UserRound } from 'lucide-react';
import type { DiningTable, FloorOrder, OrderStatus, TeamMember } from './server';
import { money, memberName } from './server';
import { TState, STATE_WORD, STATE_COLOR, seatingOrders, minutesSince, ago, awaitingOrders, shortLabel } from './floorLogic';
import { STATE_ICON } from './Tile';
import type { GuestCard } from './useGuests';

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  received: { to: 'preparing', label: 'Start cooking' },
  preparing: { to: 'ready', label: 'Mark ready' },
  ready: { to: 'served', label: 'Mark served' },
};
const PILL: Record<OrderStatus, string> = {
  awaiting: 'Waiting for approval', received: 'New', preparing: 'Cooking', ready: 'Ready', served: 'Served', cancelled: 'Cancelled',
};

export interface SheetActions {
  approve: (t: DiningTable) => void; decline: (t: DiningTable) => void;
  ackWaiter: (t: DiningTable) => void; seat: (t: DiningTable) => void; askBill: (t: DiningTable) => void;
  closeTable: (t: DiningTable) => Promise<unknown>; tableReady: (t: DiningTable) => void;
  reserve: (t: DiningTable, name: string, at: string | null) => void; unreserve: (t: DiningTable) => void;
  setWaiter: (t: DiningTable, userId: string | null) => void;
  startMove: (t: DiningTable) => void; startJoin: (t: DiningTable) => void; splitTable: (t: DiningTable) => void;
  moveOrder: (o: FloorOrder, s: OrderStatus) => void;
  testCall: (t: DiningTable) => void; testOrder: (t: DiningTable) => void;
}

const timeLabel = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '');

function ReserveForm({ onSave }: { onSave: (name: string, at: string | null) => void }) {
  const [name, setName] = useState(''); const [time, setTime] = useState('');
  const toIso = () => { if (!time) return null; const [h, m] = time.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const cls = 'h-12 rounded-2xl px-3 text-[15px] bg-white/80 border border-black/10 min-w-0';
  return (
    <div className="glass rounded-[20px] p-3 grid gap-2">
      <p className="text-[13px] font-semibold text-[#555]">Hold this table</p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name for the reservation" className={cls} />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" className={cls} />
        <button onClick={() => onSave(name.trim(), toIso())} className="rs-btn glass-brand px-5 text-[15px]">Reserve</button>
      </div>
    </div>
  );
}

export function TableSheet({ t, state, orders, tables, now, team, guests, onClose, onSettings, onOpenTable, actions }: {
  t: DiningTable; state: TState; orders: FloorOrder[]; tables: DiningTable[]; now: number; team: TeamMember[]; guests: GuestCard[];
  onClose: () => void; onSettings: () => void; onOpenTable: (t: DiningTable) => void; actions: SheetActions;
}) {
  const [confirmClose, setConfirmClose] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [more, setMore] = useState(false);
  const lead = t.joined_to ? tables.find((x) => x.id === t.joined_to) || null : null;
  const joined = tables.filter((x) => x.joined_to === t.id);
  const mine = seatingOrders(t, orders).filter((o) => o.status !== 'awaiting').sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
  const waiting = awaitingOrders(t, orders);
  const total = mine.reduce((s, o) => s + o.subtotal, 0);
  const Icon = STATE_ICON[state];
  const waiter = t.served_by ? team.find((m) => m.user_id === t.served_by) : undefined;
  const here = guests.filter((g) => g.table_id === t.id);
  const occupied = !['free', 'reserved', 'cleaning'].includes(state);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={`${t.label}`}
        className="rs-sheet glass-sheet relative w-full md:w-[440px] max-h-[90dvh] md:max-h-none md:h-full rounded-t-[30px] md:rounded-none md:rounded-l-[30px] flex flex-col">
        <div className="flex items-start justify-between px-6 pt-6 pb-3">
          <div className="min-w-0">
            <h2 className="text-[26px] font-bold tracking-tight leading-none">{t.label}{joined.length > 0 && <span className="text-[18px] text-[#666] font-semibold"> + {joined.map((x) => shortLabel(x.label)).join(' + ')}</span>}</h2>
            <p className="mt-2 text-[14px] text-[#444] flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white text-[13px] font-semibold" style={{ background: state === 'free' ? '#8a847b' : STATE_COLOR[state] }}><Icon className="w-3.5 h-3.5" />{STATE_WORD[state]}</span>
              <span>{t.section} · {t.capacity} seats</span>
              {t.seated_at && occupied && <span className="rs-num">· seated {ago(minutesSince(t.seated_at, now))}</span>}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 -mt-1 rounded-full glass flex items-center justify-center shrink-0"><X className="w-5 h-5" /></button>
        </div>

        <div className="rs-scroll overflow-y-auto px-6 pb-6 flex-1 min-h-0 space-y-4">
          {lead && (
            <div className="glass rounded-[20px] p-4">
              <p className="text-[15px]">This table is joined to <b>{lead.label}</b>. Orders, the bill and the waiter are all on {lead.label}.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => onOpenTable(lead)} className="rs-btn glass-strong text-[15px]">Open {lead.label}</button>
                <button onClick={() => actions.splitTable(t)} className="rs-btn glass text-[15px] flex items-center justify-center gap-1.5"><Unlink className="w-4 h-4" />Split off</button>
              </div>
            </div>
          )}

          {!lead && waiting.length > 0 && (
            <div className="rounded-[22px] p-4 text-white" style={{ background: STATE_COLOR.pending }}>
              <p className="text-[13px] font-semibold tracking-[0.08em] opacity-90">FIRST ORDER · WAITING {ago(minutesSince(waiting[0].created_at, now)).toUpperCase()}</p>
              <ul className="mt-2 space-y-1 text-[15px]">
                {waiting.flatMap((o) => o.items.map((l, i) => <li key={o.id + i} className="flex justify-between gap-3"><span><b className="rs-num">{l.qty}×</b> {l.name}</span><span className="rs-num">{money(l.price * l.qty)}</span></li>))}
              </ul>
              <p className="mt-2 text-[13px] opacity-90">Check someone is really at {t.label}. Approving sends it to the kitchen and makes you their waiter.</p>
              <div className="mt-3">
                <button onClick={() => actions.approve(t)} className="rs-btn bg-white text-[#8E1046] text-[16px] w-full flex items-center justify-center gap-2"><Check className="w-5 h-5" />Approve, I'm serving</button>
              </div>
            </div>
          )}

          {state === 'calling' && (
            <button onClick={() => actions.ackWaiter(t)} className="rs-btn glass-brand w-full text-[17px] flex items-center justify-center gap-2"><Bell className="w-5 h-5" /> On my way</button>
          )}

          {!lead && (here.length > 0 || occupied) && (
            <section aria-label="Guests">
              <h3 className="text-[13px] font-semibold tracking-[0.08em] text-[#666] mb-2">GUESTS</h3>
              {here.length === 0 ? <p className="text-[14px] text-[#555]">No signed-in guest has scanned here yet.</p> : (
                <ul className="glass rounded-[20px] divide-y divide-black/5">
                  {here.map((g) => (
                    <li key={g.guest_id} className="flex items-center gap-3 px-4 py-3">
                      <span className="w-9 h-9 rounded-full glass flex items-center justify-center shrink-0"><UserRound className="w-4 h-4 text-[#254638]" /></span>
                      <span className="flex-1 min-w-0 text-[16px] font-semibold break-words">{g.name}</span>
                      <span className="rs-num text-[13px] font-semibold rounded-full px-2.5 py-1 bg-black/5 shrink-0">{g.visits <= 1 ? 'First visit' : `Visit ${g.visits}`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {!lead && occupied && (
            <section aria-label="Waiter serving">
              <h3 className="text-[13px] font-semibold tracking-[0.08em] text-[#666] mb-2">SERVED BY</h3>
              <label className="glass rounded-[20px] px-4 py-2 flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-[#141414] text-white text-[13px] font-bold flex items-center justify-center shrink-0">{waiter ? memberName(waiter).split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() : '?'}</span>
                <select value={t.served_by || ''} onChange={(e) => actions.setWaiter(t, e.target.value || null)} aria-label="Waiter serving this table"
                  className="flex-1 min-w-0 h-11 bg-transparent text-[16px] font-semibold outline-none">
                  <option value="">{waiting.length ? 'Nobody yet: waiting for approval' : 'Nobody assigned'}</option>
                  {team.map((m) => <option key={m.user_id} value={m.user_id}>{memberName(m)}{m.role !== 'staff' ? ` (${m.role})` : ''}</option>)}
                </select>
              </label>
              {t.approved_at && <p className="mt-1.5 px-1 text-[12.5px] text-[#666] rs-num">Approved at {timeLabel(t.approved_at)}</p>}
            </section>
          )}

          {!lead && mine.length > 0 && (
            <section aria-label="Orders">
              <h3 className="text-[13px] font-semibold tracking-[0.08em] text-[#666] mb-2">ORDERS</h3>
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
                          <li key={i} className="flex justify-between gap-3 text-[15px]"><span><span className="rs-num font-semibold">{l.qty}×</span> {l.name}</span><span className="rs-num text-[#555]">{money(l.price * l.qty)}</span></li>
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
              <div className="mt-4 flex items-baseline justify-between px-1">
                <span className="text-[15px] font-semibold">Bill so far</span>
                <span className="rs-num text-[24px] font-bold">{money(total)}</span>
              </div>
            </section>
          )}
          {!lead && occupied && mine.length === 0 && waiting.length === 0 && <p className="text-[15px] text-[#555]">No order yet. The guests are looking at the menu.</p>}

          {/* ---------- actions: one main button for what this table needs next; everything else sits under More ---------- */}
          {!lead && (
            <section aria-label="Table actions" className="grid gap-3 pt-1">
              {state === 'free' && <button onClick={() => actions.seat(t)} className="rs-btn glass-brand text-[16px] flex items-center justify-center gap-2"><Armchair className="w-5 h-5" />Seat guests</button>}
              {state === 'reserved' && <>
                <p className="glass rounded-[18px] px-4 py-3 text-[15px]">Held{t.reserved_name ? <> for <b>{t.reserved_name}</b></> : ''}{t.reserved_for ? <> at <b className="rs-num">{timeLabel(t.reserved_for)}</b></> : ''}.</p>
                <button onClick={() => actions.seat(t)} className="rs-btn glass-brand text-[16px] flex items-center justify-center gap-2"><Armchair className="w-5 h-5" />They're here</button>
              </>}
              {state === 'cleaning' && (
                <button onClick={() => actions.tableReady(t)} className="rs-btn glass-green text-[16px] flex items-center justify-center gap-2"><Sparkles className="w-5 h-5" />Clean, ready for guests</button>
              )}
              {occupied && waiting.length === 0 && state !== 'calling' && (!confirmClose
                ? <button onClick={() => setConfirmClose(true)} className="rs-btn glass-green text-[16px] flex items-center justify-center gap-2"><DoorOpen className="w-5 h-5" />Paid, close</button>
                : <button onClick={async () => { await actions.closeTable(t); onClose(); }} className="rs-btn glass-brand text-[16px]">Yes, close {shortLabel(t.label)}</button>)}
              {confirmClose && <p className="text-[13px] text-[#555] px-1">Closing marks everything served and sends {t.label}{joined.length ? ' and its joined tables' : ''} to Cleaning.</p>}
            </section>
          )}

          <button onClick={() => setMore((v) => !v)} aria-expanded={more} className="rs-btn glass w-full text-[15px]">{more ? 'Fewer options' : 'More'}</button>
          {more && (
            <section aria-label="More options" className="grid grid-cols-2 gap-3">
              {!lead && state === 'free' && <button onClick={() => setReserving((v) => !v)} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2"><CalendarClock className="w-4 h-4" />Reserve</button>}
              {!lead && state === 'free' && reserving && <div className="col-span-2"><ReserveForm onSave={(n, at) => { actions.reserve(t, n, at); setReserving(false); }} /></div>}
              {!lead && state === 'reserved' && <button onClick={() => actions.unreserve(t)} className="rs-btn glass-strong text-[15px]">Cancel hold</button>}
              {!lead && waiting.length > 0 && <button onClick={() => actions.decline(t)} className="rs-btn glass-strong text-[15px]">Not genuine</button>}
              {!lead && occupied && t.approved_at && <button onClick={() => actions.askBill(t)} disabled={t.status === 'bill'} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2"><Receipt className="w-4 h-4" />{t.status === 'bill' ? 'Bill asked' : 'Guests want bill'}</button>}
              {!lead && occupied && t.approved_at && <button onClick={() => actions.startMove(t)} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2"><ArrowRightLeft className="w-4 h-4" />Move party</button>}
              {!lead && (occupied || state === 'free' || state === 'reserved') && (
                <button onClick={() => actions.startJoin(t)} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2"><Link2 className="w-4 h-4" />Join a table</button>
              )}
              {joined.map((x) => (
                <button key={x.id} onClick={() => actions.splitTable(x)} className="rs-btn glass text-[14px] flex items-center justify-center gap-1.5"><Unlink className="w-4 h-4" />Split off {shortLabel(x.label)}</button>
              ))}
              <button onClick={onSettings} className="col-span-2 rs-btn glass-strong text-[15px]">Edit table, QR code or delete</button>
              <div className="col-span-2 pt-3 border-t border-black/10">
                <p className="text-[12px] text-[#666] flex items-center gap-1.5 mb-2"><FlaskConical className="w-3.5 h-3.5" /> Preview: act as a guest at this table</p>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => actions.testCall(t)} className="rs-btn glass text-[14px]" style={{ minHeight: 44 }}>Guest calls waiter</button>
                  <button onClick={() => actions.testOrder(t)} className="rs-btn glass text-[14px]" style={{ minHeight: 44 }}>Guest orders</button>
                </div>
                <p className="mt-2 text-[12px] text-[#777]">Uses the same server calls as the Menuz customer app. A guest's first order waits for approval.</p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
