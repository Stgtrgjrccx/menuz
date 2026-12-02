import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';

type Mark = 'X' | 'O' | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const winner = (b: Mark[]): { m: Mark; line: number[] } | null => { for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { m: b[l[0]], line: l }; return null; };

const minimax = (b: Mark[], turn: 'X' | 'O', me: 'X' | 'O'): number => {
  const w = winner(b); if (w) return w.m === me ? 10 : -10;
  if (b.every(Boolean)) return 0;
  const scores = b.map((c, i) => (c ? null : minimax(b.map((x, k) => (k === i ? turn : x)) as Mark[], turn === 'X' ? 'O' : 'X', me))).filter((v): v is number => v !== null);
  return turn === me ? Math.max(...scores) : Math.min(...scores);
};
const bestMove = (b: Mark[], me: 'X' | 'O'): number => {
  if (b.filter(Boolean).length === 0) return [0, 2, 4, 6, 8][Math.floor(Math.random() * 5)];
  let best = -99; let pick = 0; const ties: number[] = [];
  b.forEach((c, i) => { if (c) return; const s = minimax(b.map((x, k) => (k === i ? me : x)) as Mark[], me === 'X' ? 'O' : 'X', me); if (s > best) { best = s; ties.length = 0; ties.push(i); } else if (s === best) ties.push(i); });
  pick = ties[Math.floor(Math.random() * ties.length)]; return pick;
};

export const TicTacToe: React.FC = () => {
  const [vsPhone, setVsPhone] = useState(true);
  const [board, setBoard] = useState<Mark[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [score, setScore] = useState({ X: 0, O: 0, draw: 0 });
  const w = winner(board); const full = board.every(Boolean); const over = !!w || full;

  const play = (i: number) => { if (board[i] || over) return; const b = [...board]; b[i] = turn; setBoard(b); setTurn(turn === 'X' ? 'O' : 'X'); };
  useEffect(() => {
    if (!vsPhone || over || turn !== 'O') return;
    const t = window.setTimeout(() => { const i = bestMove(board, 'O'); const b = [...board]; b[i] = 'O'; setBoard(b); setTurn('X'); }, 450);
    return () => window.clearTimeout(t);
  }, [vsPhone, turn, board, over]);
  useEffect(() => { if (!over) return; setScore((s) => (w ? { ...s, [w.m as 'X' | 'O']: s[w.m as 'X' | 'O'] + 1 } : { ...s, draw: s.draw + 1 })); }, [over]); // eslint-disable-line
  const reset = () => { setBoard(Array(9).fill(null)); setTurn('X'); };
  const mode = (v: boolean) => { setVsPhone(v); setScore({ X: 0, O: 0, draw: 0 }); reset(); };

  const label = w ? (vsPhone ? (w.m === 'X' ? 'You win' : 'Phone wins') : `${w.m} wins`) : full ? 'A draw' : vsPhone ? (turn === 'X' ? 'Your move' : 'Thinking…') : `${turn}’s turn`;

  return (
    <div className="select-none">
      <div className="glass rounded-full p-1 flex gap-1 mb-4 w-fit" role="radiogroup" aria-label="Mode">
        {([[true, 'Vs phone'], [false, '2 players']] as const).map(([v, l]) => (
          <button key={l} type="button" role="radio" aria-checked={vsPhone === v} onClick={() => mode(v)} className="h-10 px-4 rounded-full text-[14px] font-semibold cursor-pointer" style={vsPhone === v ? { background: '#141414', color: '#fff' } : { color: '#3A3A3A' }}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[['X', score.X], ['Draws', score.draw], ['O', score.O]].map(([l, v]) => (<div key={String(l)} className="glass rounded-[18px] py-2.5 text-center"><p className="text-[12px]" style={{ color: '#6E6E6E' }}>{l === 'X' && vsPhone ? 'You (X)' : l === 'O' && vsPhone ? 'Phone (O)' : l}</p><p className="text-[20px] font-semibold">{v}</p></div>))}
      </div>
      <p className="text-center text-[18px] font-semibold mb-3" aria-live="polite">{label}</p>
      <div className="grid grid-cols-3 gap-2.5 mx-auto" style={{ width: 'min(86vw, 340px)' }}>
        {board.map((m, i) => {
          const hot = w?.line.includes(i);
          return (
            <button key={i} type="button" onClick={() => play(i)} aria-label={`Square ${i + 1}${m ? ', ' + m : ''}`} className="aspect-square rounded-[22px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform" style={{ background: hot ? '#E6F1EA' : '#fff', boxShadow: hot ? '0 0 0 3px #2F7A4F' : 'inset 0 0 0 1.5px rgba(20,20,20,.1), 0 2px 6px rgba(20,20,20,.08)', fontFamily: "'Anton', Impact, sans-serif", fontSize: 64, lineHeight: 1, color: m === 'X' ? '#2D4A3E' : '#F4511E' }}>{m}</button>
          );
        })}
      </div>
      <div className="flex justify-center mt-5">
        <button type="button" onClick={reset} className="glass h-12 px-6 rounded-full flex items-center gap-2 font-semibold cursor-pointer"><RotateCcw className="w-4 h-4" />{over ? 'Play again' : 'Restart'}</button>
      </div>
    </div>
  );
};
