import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';

type Stakes = 'family' | 'friends' | 'bill';
const STAKES: Array<[Stakes, string]> = [['family', 'Family'], ['friends', 'Friends'], ['bill', 'The bill']];
const OUTCOMES: Record<Stakes, Array<{ tag: string; text: string }>> = {
  family: [
    { tag: 'Roar', text: 'Roars like a lion for five seconds.' },
    { tag: 'Star turn', text: 'Sings the chorus of a favourite cartoon song.' },
    { tag: 'Compliments', text: 'Gives everyone at the table a compliment.' },
    { tag: 'Funny face', text: 'Pulls the funniest face for the group photo.' },
    { tag: 'Treat', text: 'Lucky one. Picks the dessert for the table.' }
  ],
  friends: [
    { tag: 'Photographer', text: 'Takes and posts the table selfie.' },
    { tag: 'Drinks round', text: 'Buys the next round of drinks.' },
    { tag: 'Accent', text: 'Speaks in a fancy accent until the food arrives.' },
    { tag: 'Share the fries', text: 'Shares half their starter with everyone.' },
    { tag: 'Immunity', text: 'Free pass. Safe from every forfeit today.' }
  ],
  bill: [
    { tag: 'Pays the bill', text: 'Pays the entire bill for the table.' },
    { tag: 'Desserts', text: 'Pays for all desserts and coffees.' },
    { tag: 'Drinks tab', text: 'Covers the whole drinks tab.' },
    { tag: 'The tip', text: 'Covers the tip and service charge.' },
    { tag: 'Next dinner', text: 'Hosts everyone at the next dinner.' }
  ]
};
const SEG = [
  { bg: '#2D4A3E', fg: '#FFFFFF' }, { bg: '#F4511E', fg: '#FFFFFF' }, { bg: '#F5F1E8', fg: '#141414' }, { bg: '#141414', fg: '#FFFFFF' },
  { bg: '#4E7566', fg: '#FFFFFF' }, { bg: '#FF8A5B', fg: '#141414' }, { bg: '#E8DCC8', fg: '#141414' }, { bg: '#3A3A3A', fg: '#FFFFFF' }
];

export const WhoPaysGame: React.FC = () => {
  const [names, setNames] = useState<string[]>(['Guest 1', 'Guest 2', 'Guest 3', 'Guest 4']);
  const [input, setInput] = useState('');
  const [stakes, setStakes] = useState<Stakes>('bill');
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ name: string; tag: string; text: string } | null>(null);

  const n = names.length;
  const seg = 360 / n;

  const spin = () => {
    if (spinning || n < 2) return;
    setResult(null); setSpinning(true);
    const win = Math.floor(Math.random() * n);
    // The pointer is at the top. Segment i is centred at i*seg + seg/2 (clockwise from the top).
    const centre = win * seg + seg / 2;
    const jitter = (Math.random() - 0.5) * seg * 0.6;
    const target = rot - (rot % 360) + 360 * 6 + (360 - centre) + jitter;
    setRot(target);
    window.setTimeout(() => {
      setSpinning(false);
      const o = OUTCOMES[stakes][Math.floor(Math.random() * OUTCOMES[stakes].length)];
      setResult({ name: names[win], ...o });
    }, 4300);
  };

  const gradient = names.map((_, i) => `${SEG[i % SEG.length].bg} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ');

  return (
    <div className="w-full">
      <div className="glass rounded-full p-1 flex gap-1 mb-4" role="radiogroup" aria-label="Stakes">
        {STAKES.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={stakes === id} onClick={() => { setStakes(id); setResult(null); }} className="flex-1 h-10 rounded-full text-[14px] font-semibold cursor-pointer" style={stakes === id ? { background: '#F4511E', color: '#fff' } : { color: '#3A3A3A' }}>{label}</button>
        ))}
      </div>

      <div className="relative mx-auto" style={{ width: 'min(78vw, 320px)', aspectRatio: '1' }}>
        <div className="absolute left-1/2 -top-1 -translate-x-1/2 z-10" style={{ width: 0, height: 0, borderLeft: '12px solid transparent', borderRight: '12px solid transparent', borderTop: '22px solid #141414', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.3))' }} aria-hidden />
        <div className="w-full h-full rounded-full" style={{ background: `conic-gradient(from 0deg, ${gradient})`, transform: `rotate(${rot}deg)`, transition: spinning ? 'transform 4.2s cubic-bezier(.12,.72,.12,1)' : 'none', boxShadow: '0 0 0 5px #fff, 0 12px 32px rgba(20,20,20,.22)' }}>
          {names.map((nm, i) => (
            <span key={i} className="absolute left-1/2 top-1/2 text-[13px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis" style={{ width: '50%', boxSizing: 'border-box', paddingLeft: '24%', paddingRight: '5%', color: SEG[i % SEG.length].fg, transformOrigin: '0 0', transform: `rotate(${i * seg + seg / 2 - 90}deg) translateY(-50%)` }}>{nm}</span>
          ))}
        </div>
        <button type="button" onClick={spin} disabled={spinning || n < 2} aria-label="Spin" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] rounded-full text-white font-semibold text-[15px] cursor-pointer disabled:opacity-70" style={{ background: '#141414', boxShadow: '0 0 0 4px #fff, 0 6px 14px rgba(0,0,0,.3)' }}>{spinning ? '…' : 'SPIN'}</button>
      </div>

      <div className="mt-5 min-h-[112px]" aria-live="polite">
        {result && (
          <div className="glass-strong rounded-[24px] p-5 text-center">
            <p className="text-[12px] font-semibold tracking-[0.14em]" style={{ color: '#F4511E' }}>{result.tag.toUpperCase()}</p>
            <p className="mt-1" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 32 }}>{result.name.toUpperCase()}</p>
            <p className="text-[16px] mt-1">{result.text}</p>
          </div>
        )}
      </div>

      <div className="mt-2">
        <p className="text-[14px] font-semibold mb-2">Who is at the table? <span className="font-normal" style={{ color: '#6E6E6E' }}>(2 to 8)</span></p>
        <div className="flex flex-wrap gap-2">
          {names.map((nm, i) => (
            <span key={i} className="glass h-10 pl-4 pr-2 rounded-full flex items-center gap-1 text-[14px] font-semibold">
              {nm}
              {n > 2 && <button type="button" onClick={() => { setNames(names.filter((_, k) => k !== i)); setResult(null); }} aria-label={`Remove ${nm}`} className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>}
            </span>
          ))}
        </div>
        {n < 8 && (
          <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); const v = input.trim().slice(0, 14); if (v) { setNames([...names, v]); setInput(''); setResult(null); } }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Add a name" className="flex-1 min-w-0 h-12 rounded-2xl px-4 text-[16px] border bg-white outline-none focus:border-[#2D4A3E]" style={{ borderColor: 'rgba(20,20,20,.12)' }} />
            <button type="submit" aria-label="Add name" className="w-12 h-12 rounded-2xl text-white flex items-center justify-center cursor-pointer" style={{ background: '#2D4A3E' }}><Plus className="w-5 h-5" /></button>
          </form>
        )}
      </div>
    </div>
  );
};
