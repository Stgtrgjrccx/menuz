import React from 'react';
import { Gift, Lock, Sparkles, X } from 'lucide-react';

/** The Win button's pop-up: prize wheel (unlocks after a review) and scratch card (after the bill). */
export const WinSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  restaurantName: string;
  wheelUnlocked: boolean;
  onSpin: () => void;
  onReview: () => void;
}> = ({ isOpen, onClose, restaurantName, wheelUnlocked, onSpin, onReview }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/60 flex items-end justify-center" onClick={onClose} role="dialog" aria-label="Win a prize">
      <div className="w-full max-w-xl bg-white rounded-t-3xl p-5 pb-8 space-y-4" onClick={(e) => e.stopPropagation()} style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">WIN AT {restaurantName.toUpperCase()}</p>
            <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>YOUR PRIZES</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-[#F5F1E8] flex items-center justify-center shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-black/10 p-4 flex items-center gap-3">
          <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={{ background: wheelUnlocked ? '#FDE5DD' : '#F5F1E8' }}>
            {wheelUnlocked ? <Sparkles className="w-6 h-6 text-[#F4511E]" /> : <Lock className="w-5 h-5 text-[#6E6E6E]" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[15px]">Prize wheel</p>
            <p className="text-[12px] text-[#6E6E6E]">{wheelUnlocked ? 'You posted a review. Spin to win a prize from the restaurant.' : 'Post a review of this restaurant to unlock your spin.'}</p>
          </div>
          <button
            type="button"
            onClick={wheelUnlocked ? onSpin : onReview}
            className="shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold text-white"
            style={{ background: wheelUnlocked ? '#F4511E' : '#2D4A3E' }}
          >
            {wheelUnlocked ? 'Spin' : 'Write review'}
          </button>
        </div>

        <div className="rounded-2xl border border-black/10 p-4 flex items-center gap-3 opacity-90">
          <div className="w-12 h-12 rounded-full bg-[#F5F1E8] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#6E6E6E]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[15px]">Scratch card</p>
            <p className="text-[12px] text-[#6E6E6E]">Unlocks after you pay the bill. Your next-visit reward is hidden underneath.</p>
          </div>
          <span className="shrink-0 text-[12px] font-semibold text-[#6E6E6E] flex items-center gap-1">
            <Gift className="w-4 h-4" /> Locked
          </span>
        </div>
      </div>
    </div>
  );
};
