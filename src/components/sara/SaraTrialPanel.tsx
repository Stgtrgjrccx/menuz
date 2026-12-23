import React, { useState } from 'react';
import { sara, useSara } from './saraSession';

/** Only in the trial: lets the owner play different guests and moments of a meal. */
export const SaraTrialPanel: React.FC = () => {
  const [open, setOpen] = useState(false);
  const guest = useSara((s) => s.guest);
  const order = useSara((s) => s.order);
  const table = useSara((s) => s.table);
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  const button = 'min-h-[44px] px-4 rounded-full border border-[#DDD5C4] bg-white text-[14px] font-medium text-left aria-pressed:bg-[#2D4A3E] aria-pressed:text-white aria-pressed:border-[#2D4A3E]';
  return (
    <div className="bg-[#EFE9DD] text-[#141414] px-4 py-1.5 shrink-0">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] leading-snug text-[#5F5B53]">{table ? `Trial at ${table.label}: orders and waiter calls are real.` : 'Trial: orders and waiter calls are not sent to a restaurant.'}</p>
        <button type="button" aria-expanded={open} onClick={() => { sara.greet(); setOpen(!open); }} className="shrink-0 min-h-[44px] px-2 text-[13px] font-semibold text-[#2D4A3E] underline underline-offset-4">
          Trial options
        </button>
      </div>
      {order.length > 0 && <p className="text-[13px] pb-1.5">Trial order: {order.map((o) => `${o.qty} x ${o.name}`).join(', ')}</p>}
      {open && (
        <div className="flex flex-wrap gap-2 pb-2.5">
          <button type="button" className={button} aria-pressed={guest === 'new'} onClick={run(() => sara.restart('new'))}>New guest</button>
          <button type="button" className={button} aria-pressed={guest === 'returning'} onClick={run(() => sara.restart('returning'))}>Returning guest, Rahul</button>
          {!table && <>
          <button type="button" className={button} onClick={run(() => void sara.moment('served'))}>Main course served</button>
          <button type="button" className={button} onClick={run(() => { const asked = sara.moment('served'); sara.close(); void asked; })}>Main served, chat closed</button>
          <button type="button" className={button} onClick={run(() => void sara.moment('checkout'))}>About to order</button>
          </>}
          <button type="button" className={button} onClick={run(() => sara.restart(guest))}>Start again</button>
        </div>
      )}
    </div>
  );
};
