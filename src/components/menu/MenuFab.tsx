import React, { useEffect, useState } from 'react';
import { Camera, Gift } from 'lucide-react';

/**
 * Two glass buttons (Win, Share) that float on the menu screen and stay in place while the menu
 * scrolls underneath, just above the bottom bar. The Google review lives inside Win.
 */
export const MenuFab: React.FC<{
  onWin: () => void;
  onShare: () => void;
  winUnlocked: boolean;
  /** Lift the buttons when the order tray is showing above the bottom bar. */
  raised?: boolean;
  /** The restaurant has started a live trivia game: show its entry above Win. */
  triviaLive?: boolean;
  onTrivia?: () => void;
  /** Win needs a scanned table (prizes are for diners who are actually there). */
  showWin?: boolean;
}> = ({ onWin, onShare, winUnlocked, raised, triviaLive, onTrivia, showWin = true }) => {
  // The two buttons draw the eye with a small hop.
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    // Still for 8 seconds, then moves for 5 (a 13-second cycle).
    let off: number;
    const fire = () => { setNudge(true); off = window.setTimeout(() => setNudge(false), 5000); };
    const first = window.setTimeout(fire, 8000);
    const again = window.setInterval(fire, 13000);
    return () => { window.clearTimeout(first); window.clearInterval(again); window.clearTimeout(off); };
  }, []);
  const items = [
    { key: 'win', label: 'Win', icon: <Gift className="w-6 h-6" strokeWidth={2.2} />, onClick: onWin, cls: 'glass-brand' },
    { key: 'share', label: 'Share', icon: <Camera className="w-6 h-6" strokeWidth={2.2} />, onClick: onShare, cls: 'glass-green' }
  ];
  return (
    <div
      className="fixed right-3 z-[45] flex flex-col items-center gap-3 pointer-events-none"
      style={{ bottom: `calc(${raised ? 176 : 98}px + env(safe-area-inset-bottom, 0px))`, transition: 'bottom 200ms ease' }}
      aria-label="Quick actions"
    >
      {triviaLive && (
        <button
          type="button"
          onClick={onTrivia}
          aria-label="Live trivia. Tap to play"
          className="glass-dark pointer-events-auto h-12 pl-3.5 pr-4 rounded-full flex items-center gap-2 text-[14px] font-semibold active:scale-95 transition-transform cursor-pointer"
        >
          <span className="relative flex w-2.5 h-2.5" aria-hidden>
            <span className="absolute inset-0 rounded-full bg-[#FF5A36] animate-ping" />
            <span className="relative w-2.5 h-2.5 rounded-full bg-[#FF5A36]" />
          </span>
          Live trivia
        </button>
      )}
      {items.filter((it) => showWin || it.key !== 'win').map((it) => (
        <div key={it.key} className="flex flex-col items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={it.onClick}
            aria-label={it.label}
            className={`${it.cls} relative w-[56px] h-[56px] rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${nudge ? 'mz-nudge' : ''}`}
            
          >
            {it.icon}
            {it.key === 'win' && winUnlocked && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#2F7A4F] border-2 border-white" aria-label="Prize unlocked" />
            )}
          </button>
          <span className="glass text-[11px] font-semibold text-[#141414] rounded-full px-2 py-[1px]">{it.label}</span>
        </div>
      ))}
    </div>
  );
};
