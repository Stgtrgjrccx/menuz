import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, X, Bell, Check } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import type { MenuItem } from '../../types';
import still from '../../assets/sara/still.webp';
import { SaraMascot } from './SaraMascot';
import { SaraTrialPanel } from './SaraTrialPanel';
import { dishesOf, sara, useSara, wordMs, type SaraMessage, type SaraTable } from './saraSession';
import { wakeSara } from './saraApi';
import './sara.css';

const HELLO_MS = 2500;

const WAITER_LABEL = { idle: 'Call waiter', armed: 'Tap again', calling: 'Calling', called: 'Called' };

const DishCard: React.FC<{ dish: MenuItem; reason: string; messageId: number }> = ({ dish, reason, messageId }) => {
  const added = useSara((s) => s.added.includes(`${messageId}:${dish.id}`));
  const soldOut = dish.is_available === false;
  const canOrder = useSara((s) => !!s.table || s.trial);
  return (
    <li data-dish={dish.id} className="sara-card">
      <img src={dish.image_url} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} className={soldOut ? 'grayscale opacity-60' : ''} />
      <div className="p-3.5 flex flex-col flex-1">
        <h3 className="text-[15px] font-semibold leading-snug">{dish.name}</h3>
        <p className="text-[14px] text-[#5F5B53] leading-snug mt-1">{reason}</p>
        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold tabular-nums">₹{dish.price}</span>
          {soldOut ? (
            <span className="text-[14px] font-medium text-[#5F5B53] min-h-[44px] flex items-center">Sold out</span>
          ) : !canOrder ? (
            <button type="button" onClick={() => { sara.close(); window.dispatchEvent(new Event('open-qr-scanner')); }} className="min-h-[44px] px-4 rounded-full border border-[#C93C0E] text-[#B33A12] text-[14px] font-semibold">Scan to order</button>
          ) : (
            <button type="button" aria-disabled={added} aria-label={added ? `${dish.name} added` : `Add ${dish.name}`} onClick={() => void sara.add(messageId, dish)}
              className={`min-h-[44px] min-w-[84px] px-4 rounded-full text-white text-[14px] font-semibold transition-colors ${added ? 'bg-[#2D4A3E]' : 'bg-[#C93C0E] active:scale-95'}`}>
              {added ? 'Added' : 'Add'}
            </button>
          )}
        </div>
      </div>
    </li>
  );
};

const Message: React.FC<{ message: SaraMessage; dishes: Map<string, MenuItem>; fresh: boolean }> = ({ message, dishes, fresh }) => {
  const cards = message.cards.filter((c) => dishes.has(c.dishId));
  const words = message.text.split(' ');
  return (
    <div className="contents">
      <p data-from={message.from} className={`sara-bubble ${message.from}`}>
        {message.from === 'sara' && fresh
          ? words.map((w, i) => <span key={i} className="sara-word" style={{ animationDelay: `${i * wordMs}ms` }}>{w}{i < words.length - 1 ? ' ' : ''}</span>)
          : message.text}
      </p>
      {cards.length > 0 && (
        <ul className="sara-cards" style={fresh ? { animationDelay: `${words.length * wordMs}ms` } : undefined}>
          {cards.map((c) => <DishCard key={c.dishId} dish={dishes.get(c.dishId)!} reason={c.reason} messageId={message.id} />)}
        </ul>
      )}
    </div>
  );
};

/** The guest's real order so far. She adds to it; only the guest sends it. */
const OrderBar: React.FC<{ onReview: () => void }> = ({ onReview }) => {
  const cart = useRestaurantStore((s) => s.cart);
  if (!cart.length) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-1.5 shrink-0 bg-white border-b border-[#E3DDCF] text-[13px]">
      <p className="line-clamp-2">Your order: {cart.map((c) => `${c.quantity} x ${c.name}`).join(', ')}</p>
      <button type="button" onClick={() => { sara.close(); onReview(); }} className="shrink-0 min-h-[44px] px-4 rounded-full bg-[#C93C0E] text-white font-semibold">Check and send</button>
    </div>
  );
};

const Dialog: React.FC<{ onReview: () => void }> = ({ onReview }) => {
  const s = useSara();
  const all = useRestaurantStore((st) => st.menuItems);
  const dishes = useMemo(() => new Map(dishesOf(all, s.restaurantId).map((d) => [d.id, d])), [all, s.restaurantId]);
  const [draft, setDraft] = useState('');
  useEffect(() => { sara.typing(!!draft.trim()); return () => sara.typing(false); }, [draft]);
  const box = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const firstFresh = useRef(s.messages[s.messages.length - 1]?.id ?? 0); // older messages do not animate again on reopening

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.body.style.overflow = scroll; opener?.focus?.(); };
  }, []);

  useEffect(() => {
    if (s.greeted) return;
    const t = setTimeout(sara.greet, HELLO_MS);
    return () => clearTimeout(t);
  }, [s.greeted, s.moodKey]);

  // The popup itself takes focus, never its button: someone still typing must not call the waiter with a space.
  const hadPopup = useRef(false);
  useEffect(() => {
    if (s.popup) popup.current?.focus();
    else if (hadPopup.current) box.current?.querySelector('input')?.focus();
    hadPopup.current = s.popup;
  }, [s.popup]);

  useLayoutEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s.messages.length, s.busy]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); if (s.popup) sara.keepChatting(); else sara.close(); }
    if (e.key !== 'Tab') return;
    const area = s.popup ? popup.current! : box.current!;
    const stops = [...area.querySelectorAll<HTMLElement>('button, input')].filter((el) => el.offsetParent);
    const first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === area || document.activeElement === popup.current)) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };

  const send = (text: string) => { if (!s.busy && text.trim()) { setDraft(''); void sara.send(text); } };
  const behind = (s.popup ? { inert: '' } : {}) as React.HTMLAttributes<HTMLElement>; // out of reach while the popup is up
  const place = s.popup ? 'popup' : s.greeted ? 'header' : 'hello';

  return (
    <div data-mz-overlay className="sara-scrim" onClick={(e) => { if (e.target === e.currentTarget) sara.close(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Chat with Sara" tabIndex={-1} onKeyDown={onKeyDown} className="sara-box">
        <div className={`sara-mascot ${place}`}><SaraMascot mood={s.mood} moodKey={s.moodKey} size="100%" /></div>

        <header className="sara-header" {...behind}>
          <div className={`flex-1 min-w-0 transition-opacity duration-300 ${s.greeted ? 'opacity-100' : 'opacity-0'}`}>
            <h2 className="text-[17px] font-semibold leading-tight">Sara</h2>
            <p className="text-[13px] text-[#5F5B53] truncate">{!s.table && 'Your digital host'}{s.table && s.table.label}</p>
          </div>
          <button type="button" data-state={s.waiter} aria-disabled={s.waiter === 'calling' || s.waiter === 'called'} onClick={() => void sara.tapWaiter()} className="sara-waiter">
            {s.waiter === 'called' ? <Check size={16} strokeWidth={2.4} /> : <Bell size={16} strokeWidth={2.2} />}
            <span aria-live="polite">{WAITER_LABEL[s.waiter]}</span>
          </button>
          <button type="button" aria-label="Close chat" onClick={sara.close} className="w-11 h-11 -mr-2 shrink-0 grid place-items-center rounded-full"><X size={22} /></button>
        </header>
        <div {...behind}>{s.trial && <SaraTrialPanel />}{s.table && <OrderBar onReview={onReview} />}</div>

        <div ref={log} role="log" aria-live="polite" className="sara-log" {...behind}>
          {!s.greeted && (
            <div className="sara-hello">
              <p className="text-[26px] font-semibold leading-tight">Hello, I'm Sara</p>
              <p className="text-[16px] text-[#5F5B53] mt-1.5">Your digital host at {s.restaurantName}</p>
            </div>
          )}
          {s.messages.map((m) => <Message key={m.id} message={m} dishes={dishes} fresh={m.id > firstFresh.current} />)}
          {s.busy && <div role="img" aria-label="Sara is thinking" className="sara-bubble sara sara-dots"><i /><i /><i /></div>}
        </div>

        <footer className="sara-footer" {...behind}>
          <div className="sara-chips">
            {s.chips.map((c) => <button key={c} type="button" data-chip aria-disabled={s.busy} onClick={() => send(c)}>{c}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(draft); }} className="flex items-center gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} autoComplete="off" enterKeyHint="send" aria-label="Message Sara" placeholder="Ask Sara anything" />
            <button type="submit" aria-label="Send" aria-disabled={s.busy || !draft.trim()} className="sara-send"><ArrowUp size={22} /></button>
          </form>
          <p className="text-[12px] text-center text-[#6B665C] mt-2">Sara is a digital host. Please don't share personal details.</p>
        </footer>

        {s.popup && (
          <div className="sara-veil">
            <div ref={popup} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label="Call the waiter?" aria-describedby="sara-popup-text" className="sara-popup">
              <p id="sara-popup-text">{s.messages[s.messages.length - 1]?.text}</p>
              <button type="button" onClick={sara.callWaiter} className="w-full min-h-[50px] rounded-full bg-[#C93C0E] text-white font-semibold">Call the waiter</button>
              <button type="button" onClick={sara.keepChatting} className="w-full min-h-[44px] mt-1.5 text-[15px] font-medium text-[#2D4A3E]">Keep chatting</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/** Sara on a restaurant's menu page: her button, her gentle nudge, and the chat. */
export const SaraChat: React.FC<{ slug: string; restaurantId: string; restaurantName: string; raised: boolean; table: SaraTable | null; trial: boolean; onReview: () => void }> = ({ slug, restaurantId, restaurantName, raised, table, trial, onReview }) => {
  const token = table?.token, label = table?.label;
  useEffect(() => sara.sitAt({ slug, restaurantId, restaurantName }, token && label ? { token, label } : null, trial), [slug, restaurantId, restaurantName, token, label, trial]);
  useEffect(wakeSara, []);
  const open = useSara((s) => s.open);
  const nudge = useSara((s) => s.nudge);
  const dish = useRestaurantStore((s) => nudge?.dishId ? s.menuItems.find((m) => m.id === nudge.dishId)?.name : undefined);
  if (open) return <Dialog onReview={onReview} />;
  const show = () => sara.open({ slug, restaurantId, restaurantName });
  return (
    <div className="sara-dock" style={{ bottom: `calc(${raised ? 176 : 98}px + env(safe-area-inset-bottom, 0px))` }}>
      {nudge && (
        <div role="status" aria-label="Message from Sara" className="sara-nudge">
          <button type="button" onClick={show} className="text-left text-[14px] leading-snug py-3 pl-4">
            <span className="line-clamp-4">{nudge.text}</span>
            {dish && !nudge.text.includes(dish) && <span className="block font-semibold mt-0.5">{dish}</span>}
          </button>
          <button type="button" aria-label="Dismiss" onClick={sara.dismissNudge} className="w-11 h-11 shrink-0 grid place-items-center"><X size={16} /></button>
        </div>
      )}
      <button type="button" aria-label="Open Sara" onClick={show} className="sara-fab"><img src={still} alt="" /></button>
    </div>
  );
};
