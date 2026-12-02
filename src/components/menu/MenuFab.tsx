import React from 'react';
import { Camera, Gift, Star } from 'lucide-react';

/**
 * Three round buttons (Review, Win, Share) that float on the menu screen and stay in place while
 * the menu scrolls underneath, just above the bottom bar.
 */
export const MenuFab: React.FC<{
  onReview: () => void;
  onWin: () => void;
  onShare: () => void;
  winUnlocked: boolean;
  /** Lift the buttons when the order tray is showing above the bottom bar. */
  raised?: boolean;
  /** Draw attention to the Review button (the diner opened Win while it was locked). */
  pulseReview?: boolean;
}> = ({ onReview, onWin, onShare, winUnlocked, raised, pulseReview }) => {
  const items = [
    { key: 'review', label: 'Review', icon: <Star className="w-6 h-6" strokeWidth={2.4} />, onClick: onReview, bg: '#2D4A3E', fg: '#FFFFFF' },
    { key: 'win', label: 'Win', icon: <Gift className="w-6 h-6" strokeWidth={2.4} />, onClick: onWin, bg: '#F4511E', fg: '#FFFFFF' },
    { key: 'share', label: 'Share', icon: <Camera className="w-6 h-6" strokeWidth={2.4} />, onClick: onShare, bg: '#141414', fg: '#FFFFFF' }
  ];
  return (
    <div
      className="fixed right-3 z-[45] flex flex-col items-center gap-3 pointer-events-none"
      style={{ bottom: `calc(${raised ? 164 : 86}px + env(safe-area-inset-bottom, 0px))`, transition: 'bottom 200ms ease' }}
      aria-label="Quick actions"
    >
      {items.map((it) => (
        <div key={it.key} className="flex flex-col items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={it.onClick}
            aria-label={it.label}
            className="relative w-[54px] h-[54px] rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
            style={{ background: it.bg, color: it.fg, boxShadow: '0 6px 16px rgba(0,0,0,0.28), 0 0 0 3px #fff' }}
          >
            {it.key === 'review' && pulseReview && <span className="absolute inset-0 rounded-full animate-ping" style={{ background: '#2D4A3E', opacity: 0.35 }} aria-hidden />}
            {it.icon}
            {it.key === 'win' && winUnlocked && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#2F7A4F] border-2 border-white" aria-label="Prize unlocked" />
            )}
          </button>
          <span className="text-[10px] font-semibold text-[#141414] bg-white/95 rounded-full px-1.5 py-[1px] shadow-sm">{it.label}</span>
        </div>
      ))}
    </div>
  );
};
