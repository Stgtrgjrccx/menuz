import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ReviewChallenge } from '../../types';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile } from '../../utils/dinerProfile';
import { flag, PRIZE_VALID_DAYS } from '../../utils/prizeState';
import { playPrize, useGuest } from '../../lib/guest';
import { AuthCard } from '../home/AuthCard';

/**
 * Prize wheel: one spin a day per restaurant, unlocked after a Google review.
 * The odds come from the restaurant (challenge.win_probability_percent). The wheel always lands
 * on what the odds decided, so what you see is what you get.
 */
const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', cream: '#F5F1E8', sand: '#E8DCC8' };
const SEGMENTS = 8; // even = prize, odd = "try again"
const BASE = ((import.meta as any).env?.BASE_URL as string | undefined) ?? './';

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export const PrizeWheelModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantName: string;
  challenge?: ReviewChallenge | null;
  slug: string;
  tableToken: string;
}> = ({ isOpen, onClose, restaurantId, restaurantName, challenge, slug, tableToken }) => {
  const guest = useGuest();
  const [note, setNote] = useState('');
  const prizeName = (challenge?.reward_item_name && !/complimentary house/i.test(challenge.reward_item_name) ? challenge.reward_item_name : 'Free dessert').replace(/^complimentary\s+/i, '');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ won: boolean; title?: string } | null>(null);
  const alreadySpun = isOpen && flag.spun(restaurantId) && !result;
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) { setSpinning(false); setResult(null); setRotation(0); }
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [isOpen]);

  const segs = useMemo(() => {
    const step = 360 / SEGMENTS;
    return Array.from({ length: SEGMENTS }, (_, i) => {
      const a0 = i * step, a1 = (i + 1) * step;
      const [x0, y0] = polar(150, 150, 146, a0);
      const [x1, y1] = polar(150, 150, 146, a1);
      const prize = i % 2 === 0;
      const fill = prize ? (i % 4 === 0 ? C.orange : C.green) : (i % 4 === 1 ? C.cream : C.sand);
      return { i, d: `M150 150 L${x0} ${y0} A146 146 0 0 1 ${x1} ${y1}Z`, fill, prize, mid: a0 + step / 2, text: prize ? prizeName : 'Try again', light: prize };
    });
  }, [prizeName]);

  // The server decides win or lose (the owner's "N in every M" odds); the wheel then lands on that answer.
  const spin = async () => {
    if (spinning || result || flag.spun(restaurantId)) return;
    setNote('');
    setSpinning(true);
    const r = await playPrize(slug, 'wheel', tableToken);
    if (!r.ok) {
      setSpinning(false);
      const why = (r as any).reason;
      if (why === 'done') flag.setSpun(restaurantId);
      setNote(why === 'done' ? 'You have already spun today. Come back on your next visit!' : why === 'table' ? 'Scan the QR code on your table to play.' : why === 'signin' ? 'Please sign in to play.' : 'We could not reach Menuz. Please try again.');
      return;
    }
    const won = r.won;
    const pool = segs.filter((s) => s.prize === won);
    const target = pool[Math.floor(Math.random() * pool.length)];
    const jitter = (Math.random() - 0.5) * 24;
    const next = rotation + 360 * 6 + (360 - target.mid) - (rotation % 360) + jitter;
    setRotation(next);
    timer.current = window.setTimeout(() => {
      setSpinning(false);
      flag.setSpun(restaurantId);
      setResult(won ? { won: true, title: r.title } : { won: false });
    }, 5200);
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[70] glass-scrim flex items-end sm:items-center justify-center" onClick={spinning ? undefined : onClose} role="dialog" aria-label="Prize wheel">
      <div
        className="glass-sheet w-full max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 relative overflow-y-auto"
        style={{ maxHeight: 'calc(100dvh - var(--mz-top) - 8px)', paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} disabled={spinning} aria-label="Close" className="absolute right-4 top-4 w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-40" style={{ background: C.cream }}>
          <X className="w-4 h-4" />
        </button>
        <p className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: C.orange }}>{restaurantName.toUpperCase()}</p>
        <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 34, letterSpacing: 0.5, lineHeight: 1.05 }}>SPIN &amp; WIN</h2>
        <p className="text-[13px] mt-1" style={{ color: C.grey }}>One spin a day. Win {prizeName.toLowerCase()} for your next visit.</p>

        <div className="relative mx-auto mt-4" style={{ width: 300, height: 318 }}>
          {/* pointer */}
          <svg width="34" height="40" viewBox="0 0 34 40" className="absolute left-1/2 -translate-x-1/2 z-10" style={{ top: 0 }} aria-hidden>
            <path d="M3 3h28L17 37z" fill={C.ink} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
          </svg>
          <div className="absolute left-0" style={{ top: 18, width: 300, height: 300 }}>
            <svg
              viewBox="0 0 300 300"
              width="300"
              height="300"
              style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 5s cubic-bezier(0.12, 0.6, 0.12, 1)' : 'none' }}
              data-testid="wheel"
            >
              <circle cx="150" cy="150" r="149" fill={C.ink} />
              {segs.map((s) => (
                <g key={s.i}>
                  <path d={s.d} fill={s.fill} stroke="#fff" strokeWidth="2" />
                  <text
                    transform={`rotate(${s.mid} 150 150) translate(150 56) rotate(0)`}
                    textAnchor="middle"
                    fill={s.light ? '#fff' : C.ink}
                    style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: s.prize ? 14 : 13, letterSpacing: 0.6 }}
                  >
                    {s.text.toUpperCase().split(' ').map((w, k, a) => (
                      <tspan key={k} x="0" dy={k === 0 ? (a.length > 1 ? -4 : 5) : 15}>{w}</tspan>
                    ))}
                  </text>
                </g>
              ))}
              <circle cx="150" cy="150" r="34" fill="#fff" stroke={C.ink} strokeWidth="4" />
              <image href={`${BASE}brand/menuz-mark.png`} x="133" y="134" width="34" height="32" preserveAspectRatio="xMidYMid meet" />
            </svg>
          </div>
        </div>

        {!guest && !result && <div className="mt-4"><p className="text-[14px] text-center mb-2">Sign in to spin. Your prize is saved to your account.</p><AuthCard title="Sign in to play" onChange={() => {}} /></div>}
        {guest && !result && (
          <button
            type="button"
            onClick={spin}
            disabled={spinning || alreadySpun}
            className="w-full mt-4 py-4 rounded-2xl text-white font-semibold text-[17px] disabled:opacity-50"
            style={{ background: C.orange }}
          >
            {alreadySpun ? "You've used today's spin" : spinning ? 'Spinning…' : 'SPIN'}
          </button>
        )}
        {note && <p className="text-[13px] text-center mt-2" style={{ color: '#C23A1C' }} role="alert">{note}</p>}
        {alreadySpun && <p className="text-[12px] text-center mt-2" style={{ color: C.grey }}>Come back on your next visit for another spin.</p>}

        {result && (
          <div className="mt-4 rounded-2xl p-4 text-center" style={{ background: result.won ? '#FDE5DD' : C.cream }} role="status">
            {result.won ? (
              <>
                <p className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: C.orange }}>YOU WON</p>
                <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28 }}>{(result.title || prizeName).toUpperCase()}</p>
                <p className="text-[12px] mt-2" style={{ color: C.grey }}>Show this screen at the counter. Valid for {PRIZE_VALID_DAYS} days. Saved in your Profile.</p>
              </>
            ) : (
              <>
                <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 26 }}>SO CLOSE!</p>
                <p className="text-[13px]" style={{ color: C.grey }}>Not this time. Your next visit is another chance.</p>
              </>
            )}
            <button type="button" onClick={onClose} className="mt-3 px-6 py-2.5 rounded-full text-white font-semibold flex items-center gap-1.5 mx-auto" style={{ background: C.ink }}>
              <Check className="w-4 h-4" /> Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
