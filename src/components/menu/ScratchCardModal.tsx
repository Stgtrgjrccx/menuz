import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { flag, PRIZE_VALID_DAYS } from '../../utils/prizeState';
import { playPrize, useGuest, PlayResult } from '../../lib/guest';
import { AuthCard } from '../home/AuthCard';

/** The scratch card: appears after the bill is paid and the rating is given. Prize: a free starter next visit. */
export const ScratchCardModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantName: string;
  slug: string;
  tableToken: string;
}> = ({ isOpen, onClose, restaurantId, restaurantName, slug, tableToken }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const moves = useRef(0);
  const [revealed, setRevealed] = useState(false);
  const guest = useGuest();
  const [play, setPlay] = useState<PlayResult | 'loading' | null>(null);
  const won = play && play !== 'loading' && (play as any).ok ? (play as any).won : false;
  const prizeTitle = play && play !== 'loading' && (play as any).ok ? (play as any).title : '';
  const done = useRef(false);

  // the server decides win or lose the moment the card opens (one card a day per restaurant)
  useEffect(() => {
    if (!isOpen) { setPlay(null); return; }
    if (!guest) { setPlay({ ok: false, reason: 'signin' }); return; }
    let alive = true;
    setPlay('loading');
    playPrize(slug, 'scratch', tableToken).then((r) => { if (alive) { setPlay(r); if (r.ok || (r as any).reason === 'done') flag.setScratched(restaurantId); } });
    return () => { alive = false; };
  }, [isOpen, guest?.id, slug, tableToken, restaurantId]);

  const ready = !!play && play !== 'loading' && play.ok;
  useEffect(() => {
    if (!isOpen || !ready) { setRevealed(false); done.current = false; return; }
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, '#C9CCD1'); g.addColorStop(0.5, '#EEF0F2'); g.addColorStop(1, '#B9BDC4');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#6E6E6E';
    ctx.font = '600 26px Rubik, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', c.width / 2, c.height / 2 + 9);
  }, [isOpen, ready]);

  const scratch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || revealed) return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * c.width;
    const y = ((e.clientY - r.top) / r.height) * c.height;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
    moves.current++;
    if (moves.current % 6 === 0) {
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let i = 3; i < d.length; i += 4 * 40) if (d[i] === 0) clear++;
      if (clear / (d.length / (4 * 40)) > 0.42) reveal();
    }
  };

  const reveal = () => {
    if (done.current) return;
    done.current = true;
    setRevealed(true);
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[70] glass-scrim flex items-end sm:items-center justify-center" onClick={onClose} role="dialog" aria-label="Scratch card">
      <div className="glass-sheet w-full max-w-md rounded-t-[28px] sm:rounded-[28px] p-6 text-center relative" style={{ paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom, 0px))' }} onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-white flex items-center justify-center"><X className="w-4 h-4" /></button>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">BILL PAID · THANK YOU</p>
        <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 38, lineHeight: 1.05 }}>SCRATCH &amp; WIN</h2>
        {play === 'loading' || play === null ? (
          <p className="mt-8 mb-8 text-[15px] text-[#6E6E6E]" role="status">Getting your card…</p>
        ) : !play.ok ? (
          (play as any).reason === 'signin' ? (
            <div className="mt-4 text-left">
              <p className="text-[15px] mb-3 text-center">Sign in to scratch your card. Your prize is saved to your account.</p>
              <AuthCard title="Sign in to play" onChange={() => { /* the card reloads by itself once signed in */ }} />
            </div>
          ) : (
            <p className="mt-6 mb-6 text-[16px] leading-snug px-2">
              {(play as any).reason === 'done' ? 'You have already scratched your card today. Come back on your next visit!'
                : (play as any).reason === 'table' ? 'Scan the QR code on your table to play.'
                : 'We could not reach Menuz. Please try again in a moment.'}
            </p>
          )
        ) : (
          <>
            <div className="relative mx-auto mt-4 rounded-3xl overflow-hidden bg-white shadow-lg" style={{ width: 300, height: 190 }}>
              <div className="absolute inset-0 flex flex-col items-center justify-center px-4" style={{ background: won ? '#FDE5DD' : '#EFEFEF' }}>
                {won ? (
                  <>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">YOU WON</p>
                    <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 34, lineHeight: 1.05 }}>{prizeTitle.toUpperCase()}</p>
                    <p className="text-[12px] text-[#6E6E6E] mt-1">on your next visit · valid {PRIZE_VALID_DAYS} days</p>
                  </>
                ) : (
                  <>
                    <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, lineHeight: 1.1 }}>NOT THIS TIME</p>
                    <p className="text-[13px] text-[#6E6E6E] mt-1">Come back on your next visit and try again.</p>
                  </>
                )}
              </div>
              <canvas
                ref={canvas}
                width={300}
                height={190}
                className="absolute inset-0 touch-none transition-opacity duration-500"
                style={{ opacity: revealed ? 0 : 1, pointerEvents: revealed ? 'none' : 'auto' }}
                data-testid="scratch-canvas"
                onPointerDown={(e) => { drawing.current = true; (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); scratch(e); }}
                onPointerMove={scratch}
                onPointerUp={() => { drawing.current = false; }}
                onPointerCancel={() => { drawing.current = false; }}
              />
            </div>
            <p className="text-[12px] text-[#6E6E6E] mt-3">{revealed ? (won ? 'Saved in your Profile. Show this screen to your server on your next visit.' : 'Thanks for playing!') : 'Use your finger to scratch the silver area.'}</p>
          </>
        )}
        {(revealed || (play && play !== 'loading' && !play.ok && (play as any).reason !== 'signin')) && (
          <button type="button" onClick={onClose} className="mt-3 px-8 py-3 rounded-full text-white font-semibold" style={{ background: '#141414' }}>Done</button>
        )}
      </div>
    </div>
  );
};
