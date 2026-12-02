import React, { useMemo, useState } from 'react';
import { Delete, Lightbulb, RotateCcw, SkipForward } from 'lucide-react';

const WORDS: Array<[string, string]> = [
  ['PIZZA', 'Round, cheesy, from Italy'], ['BIRYANI', 'Layered rice dish cooked on dum'], ['DOSA', 'Crisp South Indian crepe'], ['SUSHI', 'Rice and fish from Japan'],
  ['NOODLES', 'Slurped with chopsticks'], ['MANGO', 'The king of fruits'], ['PANEER', 'Fresh Indian cheese'], ['CROISSANT', 'Flaky French breakfast'],
  ['TIRAMISU', 'Coffee-soaked Italian dessert'], ['SAMOSA', 'Fried triangle with spiced potato'], ['PASTA', 'Comes in penne and fusilli'], ['BURGER', 'Patty inside a bun'],
  ['CHUTNEY', 'Served with idli and dosa'], ['LASSI', 'Chilled yoghurt drink'], ['KEBAB', 'Grilled on a skewer'], ['BROWNIE', 'Fudgy chocolate square'],
  ['COFFEE', 'Brewed from roasted beans'], ['SALAD', 'Fresh greens in a bowl'], ['SANDWICH', 'Filling between bread'], ['MISAL', 'Spicy sprouts curry from Maharashtra'],
  ['PRAWNS', 'Pink seafood, often grilled'], ['RAMEN', 'Japanese noodle soup'], ['CHEESE', 'Made from milk, often melted'], ['LEMONADE', 'Sweet and sour cooler'],
  ['NACHOS', 'Corn chips with cheese'], ['FALAFEL', 'Fried chickpea balls'], ['SHRIKHAND', 'Sweet strained yoghurt'], ['BAKARWADI', 'Crunchy spiral snack from Pune']
];
const shuffle = (s: string) => { let r = s; for (let k = 0; k < 8 && r === s; k++) r = s.split('').sort(() => Math.random() - 0.5).join(''); return r; };

export const WordScramble: React.FC = () => {
  const order = useMemo(() => [...WORDS].sort(() => Math.random() - 0.5), []);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [status, setStatus] = useState<'play' | 'right' | 'shown'>('play');
  const [word, hintText] = order[n % order.length];
  const tiles = useMemo(() => shuffle(word).split(''), [word, n]);
  const guess = picked.map((i) => tiles[i]).join('');

  const next = () => { setN((v) => v + 1); setPicked([]); setHint(false); setStatus('play'); };
  const tap = (i: number) => {
    if (status !== 'play' || picked.includes(i)) return;
    const p = [...picked, i]; setPicked(p);
    if (p.length === word.length) {
      if (p.map((k) => tiles[k]).join('') === word) { setStatus('right'); setScore((s) => s + 10 + streak * 2 - (hint ? 4 : 0)); setStreak((s) => s + 1); }
      else window.setTimeout(() => setPicked([]), 500);
    }
  };

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-4 text-[14px] font-semibold">
        <span>{score} pts</span>
        <span style={{ color: streak > 1 ? '#F4511E' : '#6E6E6E' }}>{streak > 1 ? `${streak} in a row` : `Word ${(n % order.length) + 1}`}</span>
      </div>

      <div className="glass-strong rounded-[26px] p-5 text-center">
        <p className="text-[12px] font-semibold tracking-[0.14em]" style={{ color: '#F4511E' }}>UNSCRAMBLE THE FOOD</p>
        <div className="flex justify-center gap-1.5 mt-5 flex-wrap" aria-live="polite">
          {word.split('').map((_, i) => (
            <span key={i} className="w-10 h-12 rounded-xl flex items-center justify-center text-[24px] font-semibold" style={{ background: status === 'right' ? '#E6F1EA' : '#fff', border: `2px solid ${status === 'right' ? '#2F7A4F' : 'rgba(20,20,20,.12)'}`, color: status === 'right' ? '#2F7A4F' : '#141414' }}>{status === 'shown' ? word[i] : guess[i] || ''}</span>
          ))}
        </div>
        <p className="mt-4 text-[15px] min-h-[22px]" style={{ color: '#6E6E6E' }}>{hint || status !== 'play' ? hintText : 'Need a clue? Tap the bulb.'}</p>
      </div>

      <div className="flex justify-center gap-2 mt-5 flex-wrap">
        {tiles.map((c, i) => (
          <button key={i} type="button" onClick={() => tap(i)} disabled={picked.includes(i) || status !== 'play'} className="w-12 h-14 rounded-2xl text-[24px] font-semibold cursor-pointer disabled:opacity-25 active:scale-90 transition-transform" style={{ background: '#2D4A3E', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25), 0 3px 8px rgba(20,20,20,.2)' }}>{c}</button>
        ))}
      </div>

      <div className="flex justify-center gap-2.5 mt-6">
        <button type="button" onClick={() => setPicked(picked.slice(0, -1))} disabled={!picked.length || status !== 'play'} aria-label="Delete last letter" className="glass w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer"><Delete className="w-5 h-5" /></button>
        <button type="button" onClick={() => setHint(true)} aria-label="Show a clue" className="glass w-12 h-12 rounded-full flex items-center justify-center cursor-pointer"><Lightbulb className="w-5 h-5" /></button>
        <button type="button" onClick={() => { setStatus('shown'); setStreak(0); }} disabled={status !== 'play'} aria-label="Show the answer" className="glass w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer"><RotateCcw className="w-5 h-5" /></button>
        <button type="button" onClick={next} className="h-12 px-5 rounded-full text-white font-semibold flex items-center gap-2 cursor-pointer" style={{ background: status === 'play' ? '#141414' : '#F4511E' }}>{status === 'play' ? <><SkipForward className="w-4 h-4" />Skip</> : 'Next word'}</button>
      </div>
    </div>
  );
};
