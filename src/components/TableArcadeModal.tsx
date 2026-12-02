import React, { useEffect, useState } from 'react';
import { ChevronLeft, Dices, Grid2x2, Spade, Type, X, Hash } from 'lucide-react';
import { SolitaireGame } from './arcade/SolitaireGame';
import { WhoPaysGame } from './arcade/WhoPaysGame';
import { TriviaGame } from './arcade/TriviaGame';
import { MemoryGame } from './arcade/MemoryGame';
import { WordScramble } from './arcade/WordScramble';
import { TicTacToe } from './arcade/TicTacToe';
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
  /** Dish photos of this restaurant, used by the memory game. */
  photos?: string[];
}

type Game = 'home' | 'whopays' | 'solitaire' | 'memory' | 'words' | 'tictactoe';
const AURORA = 'radial-gradient(120% 55% at 10% 0%, rgba(244,81,30,0.16), transparent 60%), radial-gradient(110% 55% at 100% 30%, rgba(45,74,62,0.22), transparent 62%), #F5F1E8';

/** Full-screen, opaque. Nothing of the menu shows behind it and the menu cannot be scrolled while it is open. */
export const TableArcadeModal: React.FC<TableArcadeModalProps> = ({ isOpen, onClose, tableLabel = 'Table 1', restaurantName = 'Menuz', mode = 'arcade', triviaDifficulty = 'medium', photos = [] }) => {
  const [game, setGame] = useState<Game>('home');
  const [draw3, setDraw3] = useState(true);
  useEffect(() => { if (isOpen) setGame('home'); }, [isOpen]);
  if (!isOpen) return null;

  const title = mode === 'trivia' ? 'LIVE TRIVIA' : game === 'whopays' ? 'WHO PAYS?' : game === 'solitaire' ? 'SOLITAIRE' : game === 'memory' ? 'MEMORY' : game === 'words' ? 'WORDS' : game === 'tictactoe' ? 'TIC TAC TOE' : 'TABLE ARCADE';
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

              <div className="grid grid-cols-2 gap-3.5">
                {([
                  ['solitaire', 'Solitaire', 'Drag the cards', Spade, '#2D4A3E'],
                  ['memory', 'Memory match', 'Find the dish pairs', Grid2x2, '#F4511E'],
                  ['words', 'Word scramble', 'Unscramble the food', Type, '#141414'],
                  ['tictactoe', 'Tic tac toe', 'You vs phone, or two', Hash, '#4E7566']
                ] as const).map(([id, name, sub, Icon, bg]) => (
                  <button key={id} type="button" onClick={() => setGame(id as Game)} className="glass-strong text-left rounded-[26px] p-4 flex flex-col gap-3 min-h-[148px] cursor-pointer active:scale-[0.98] transition-transform">
                    <span className="w-12 h-12 rounded-2xl flex items-center justify-center text-white" style={{ background: bg, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)' }}><Icon className="w-6 h-6" /></span>
                    <span className="mt-auto"><span className="block text-[18px] font-semibold leading-tight">{name}</span><span className="block text-[13px] mt-0.5" style={{ color: '#6E6E6E' }}>{sub}</span></span>
                  </button>
                ))}
              </div>

            </div>
          )}

          {mode === 'arcade' && game === 'whopays' && <WhoPaysGame />}
          {mode === 'arcade' && game === 'memory' && <MemoryGame photos={photos} />}
          {mode === 'arcade' && game === 'words' && <WordScramble />}
          {mode === 'arcade' && game === 'tictactoe' && <TicTacToe />}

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
