import React from 'react';
import { Check, Gift, Lock, Sparkles, Star, X } from 'lucide-react';
import { flag } from '../../utils/prizeState';

/**
 * The Win button's pop-up. Two prizes, each with a clear state:
 *  - Prize wheel: unlocks after a Google review (use the Review button).
 *  - Scratch card: unlocks after the bill is paid, then a quick star rating, then the card.
 */
export const WinSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantName: string;
  onReview: () => void;
  onSpin: () => void;
  onRate: () => void;
  onScratch: () => void;
}> = ({ isOpen, onClose, restaurantId, restaurantName, onReview, onSpin, onRate, onScratch }) => {
  if (!isOpen) return null;
  const reviewed = flag.reviewed(restaurantId);
  const spun = flag.spun(restaurantId);
  const paid = flag.billPaid(restaurantId);
  const rated = flag.rated(restaurantId);
  const scratched = flag.scratched(restaurantId);

  const Row: React.FC<{ icon: React.ReactNode; title: string; text: string; action?: React.ReactNode; muted?: boolean }> = ({ icon, title, text, action, muted }) => (
    <div className={`rounded-[22px] glass p-4 flex items-center gap-3 ${muted ? 'opacity-75' : ''}`}>
      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={{ background: muted ? '#F5F1E8' : '#FDE5DD' }}>{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[15px]">{title}</p>
        <p className="text-[12px] text-[#6E6E6E] leading-snug">{text}</p>
      </div>
      {action}
    </div>
  );
  const Btn: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
    <button type="button" onClick={onClick} className="shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold text-white" style={{ background: '#F4511E' }}>{children}</button>
  );

  return (
    <div className="fixed inset-0 z-[60] glass-scrim flex items-end justify-center" onClick={onClose} role="dialog" aria-label="Win a prize">
      <div className="glass-sheet w-full max-w-xl rounded-t-[28px] p-5 space-y-3" onClick={(e) => e.stopPropagation()} style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">WIN AT {restaurantName.toUpperCase()}</p>
            <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>YOUR PRIZES</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-[#F5F1E8] flex items-center justify-center shrink-0"><X className="w-4 h-4" /></button>
        </div>

        {spun ? (
          <Row icon={<Check className="w-6 h-6 text-[#2F7A4F]" />} title="Prize wheel" text="You've used today's spin. Any prize you won is in your Profile." muted />
        ) : reviewed ? (
          <Row icon={<Sparkles className="w-6 h-6 text-[#F4511E]" />} title="Prize wheel" text="Your Google review is done. Spin to win." action={<Btn onClick={onSpin}>Spin</Btn>} />
        ) : (
          <Row icon={<Star className="w-6 h-6 text-[#F4511E]" />} title="Prize wheel" text="Post a quick Google review, then spin to win." action={<Btn onClick={onReview}>Review</Btn>} />
        )}

        {scratched ? (
          <Row icon={<Check className="w-6 h-6 text-[#2F7A4F]" />} title="Scratch card" text="Scratched today. Your prize is in your Profile." muted />
        ) : paid && rated ? (
          <Row icon={<Gift className="w-6 h-6 text-[#F4511E]" />} title="Scratch card" text="Thanks for rating. Your card is ready." action={<Btn onClick={onScratch}>Scratch</Btn>} />
        ) : paid ? (
          <Row icon={<Gift className="w-6 h-6 text-[#F4511E]" />} title="Scratch card" text="Bill paid. Give a quick star rating to unlock your card." action={<Btn onClick={onRate}>Rate</Btn>} />
        ) : (
          <Row icon={<Lock className="w-5 h-5 text-[#6E6E6E]" />} title="Scratch card" text="Locked. It appears after the bill is paid. You'll rate your visit in stars, then scratch." muted />
        )}
      </div>
    </div>
  );
};
