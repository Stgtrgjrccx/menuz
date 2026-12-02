import React, { useEffect, useState } from 'react';
import { ChevronLeft, Dices, Spade, X } from 'lucide-react';
import { SolitaireGame } from './arcade/SolitaireGame';
import { WhoPaysGame } from './arcade/WhoPaysGame';
import { TriviaGame } from './arcade/TriviaGame';
import type { TriviaDifficulty } from './arcade/triviaData';

export interface TableArcadeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tableLabel?: string;
  restaurantName?: string;
  /** "arcade" = the always-on games. "trivia" = the restaurant's live trivia (shown only when the restaurant starts one). */
  mode?: 'arcade' | 'trivia';
  /** Chosen by the restaurant when it publishes a live trivia. Diners cannot change it. */
  triviaDifficulty?: TriviaDifficulty;
}

type Game = 'home' | 'whopays' | 'solitaire';
const AURORA = 'radial-gradient(120% 55% at 10% 0%, rgba(244,81,30,0.16), transparent 60%), radial-gradient(110% 55% at 100% 30%, rgba(45,74,62,0.22), transparent 62%), #F5F1E8';

/** Full-screen, opaque. Nothing of the menu shows behind it and the menu cannot be scrolled while it is open. */
export const TableArcadeModal: React.FC<TableArcadeModalProps> = ({ isOpen, onClose, tableLabel = 'Table 1', restaurantName = 'Menuz', mode = 'arcade', triviaDifficulty = 'medium' }) => {
  const [game, setGame] = useState<Game>('home');
  const [draw3, setDraw3] = useState(true);
  useEffect(() => { if (isOpen) setGame('home'); }, [isOpen]);
  if (!isOpen) return null;

  const title = mode === 'trivia' ? 'LIVE TRIVIA' : game === 'whopays' ? 'WHO PAYS?' : game === 'solitaire' ? 'SOLITAIRE' : 'TABLE ARCADE';
  const inGame = mode === 'arcade' && game !== 'home';

  return (
    <div className="fixed inset-0 z-[60] flex flex-col" data-mz-overlay role="dialog" aria-label={title} style={{ background: AURORA }}>
      <div className="flex items-center gap-3 px-4 pb-3" style={{ paddingTop: 'calc(var(--mz-top) + 12px)' }}>
        {inGame ? (
          <button type="button" onClick={() => setGame('home')} aria-label="Back to games" className="glass h-11 pl-2 pr-4 rounded-full flex items-center gap-1 font-semibold cursor-pointer"><ChevronLeft className="w-5 h-5" />Games</button>
        ) : <span className="w-0" />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 30, lineHeight: 1, letterSpacing: 0.4 }}>{title}</h2>
          <p className="text-[13px] mt-1 truncate" style={{ color: '#6E6E6E' }}>{restaurantName} · {tableLabel}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="glass shrink-0 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="max-w-[560px] mx-auto">
          {mode === 'trivia' && <TriviaGame difficulty={triviaDifficulty} />}

          {mode === 'arcade' && game === 'home' && (
            <div className="space-y-3.5">
              <button type="button" onClick={() => setGame('whopays')} className="relative w-full overflow-hidden text-left rounded-[30px] p-6 cursor-pointer active:scale-[0.99] transition-transform" style={{ background: 'linear-gradient(150deg,#F4511E,#C23A1C)', color: '#fff', boxShadow: '0 16px 36px rgba(244,81,30,.35), inset 0 1px 0 rgba(255,255,255,.45)' }}>
                <span className="text-[12px] font-semibold tracking-[0.16em] opacity-90">TABLE FAVOURITE</span>
                <span className="block mt-2" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 44, lineHeight: 1 }}>WHO PAYS?</span>
                <span className="block mt-2 text-[16px] opacity-95 max-w-[15rem]">Spin the wheel. One name lands. They pay, or take the forfeit.</span>
                <span className="inline-flex items-center gap-2 mt-5 h-11 px-5 rounded-full bg-white font-semibold text-[15px]" style={{ color: '#C23A1C' }}>Play now</span>
                <Dices className="absolute -right-3 -bottom-3 w-36 h-36 opacity-20 rotate-12" aria-hidden />
              </button>

              <button type="button" onClick={() => setGame('solitaire')} className="glass-strong w-full text-left rounded-[26px] p-5 flex items-center gap-4 cursor-pointer active:scale-[0.99] transition-transform">
                <span className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shrink-0" style={{ background: '#2D4A3E' }}><Spade className="w-7 h-7" /></span>
                <span className="min-w-0"><span className="block text-[19px] font-semibold">Solitaire</span><span className="block text-[14px]" style={{ color: '#6E6E6E' }}>Classic cards. Drag to move.</span></span>
              </button>

              <p className="text-[13px] text-center pt-2" style={{ color: '#6E6E6E' }}>More table games are coming.</p>
            </div>
          )}

          {mode === 'arcade' && game === 'whopays' && <WhoPaysGame />}

          {mode === 'arcade' && game === 'solitaire' && (
            <>
              <div className="glass rounded-full p-1 flex gap-1 mb-3 w-fit" role="radiogroup" aria-label="Cards drawn">
                {([[false, 'Draw 1'], [true, 'Draw 3']] as const).map(([v, l]) => (
                  <button key={l} type="button" role="radio" aria-checked={draw3 === v} onClick={() => setDraw3(v)} className="h-9 px-4 rounded-full text-[14px] font-semibold cursor-pointer" style={draw3 === v ? { background: '#141414', color: '#fff' } : { color: '#3A3A3A' }}>{l}</button>
                ))}
              </div>
              <SolitaireGame key={String(draw3)} draw3={draw3} active />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TableArcadeModal;
