import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface Tile { id: number; pair: number; src: string }
const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

/** Match the pairs. Uses the restaurant's own dish photos. */
export const MemoryGame: React.FC<{ photos: string[] }> = ({ photos }) => {
  const pool = useMemo(() => [...new Set(photos)], [photos]);
  const make = (): Tile[] => {
    const chosen = shuffle(pool).slice(0, 8);
    return shuffle(chosen.flatMap((src, pair) => [{ id: pair * 2, pair, src }, { id: pair * 2 + 1, pair, src }]));
  };
  const [tiles, setTiles] = useState<Tile[]>(make);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const lock = useRef(false);
  const won = tiles.length > 0 && matched.size === tiles.length / 2;

  useEffect(() => {
    if (!started || won) return;
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [started, won]);

  const flip = (i: number) => {
    if (lock.current || open.includes(i) || matched.has(tiles[i].pair)) return;
    setStarted(true);
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      lock.current = true;
      const [a, b] = next;
      window.setTimeout(() => {
        if (tiles[a].pair === tiles[b].pair) setMatched((s) => new Set(s).add(tiles[a].pair));
        setOpen([]); lock.current = false;
      }, tiles[a].pair === tiles[b].pair ? 380 : 800);
    }
  };
  const again = () => { setTiles(make()); setOpen([]); setMatched(new Set()); setMoves(0); setSecs(0); setStarted(false); lock.current = false; };
  const fmt = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  if (pool.length < 4) return <p className="text-center py-12" style={{ color: '#6E6E6E' }}>This game needs a few dish photos.</p>;

  return (
    <div className="select-none">
      <div className="flex items-center justify-between mb-3.5 text-[14px]">
        <div className="flex items-center gap-4 font-semibold"><span>{fmt}</span><span>{moves} moves</span><span>{matched.size}/{tiles.length / 2}</span></div>
        <button type="button" onClick={again} className="glass h-11 px-4 rounded-full flex items-center gap-2 font-semibold cursor-pointer"><RotateCcw className="w-4 h-4" />New game</button>
      </div>
      <div className="grid grid-cols-4 gap-2.5" style={{ perspective: 900 }}>
        {tiles.map((t, i) => {
          const up = open.includes(i) || matched.has(t.pair);
          return (
            <button key={t.id} type="button" onClick={() => flip(i)} aria-label={up ? 'Dish photo' : 'Hidden card'} className="relative aspect-[3/4] cursor-pointer" style={{ transformStyle: 'preserve-3d', transition: 'transform .45s cubic-bezier(.16,1,.3,1)', transform: up ? 'rotateY(180deg)' : 'none' }}>
              <span className="absolute inset-0 rounded-[16px] flex items-center justify-center" style={{ backfaceVisibility: 'hidden', background: 'linear-gradient(145deg,#3C6354,#24402F)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.2), 0 3px 8px rgba(20,20,20,.25)' }}>
                <span style={{ fontFamily: "'Anton', Impact, sans-serif", color: 'rgba(245,241,232,.8)', fontSize: 30 }}>M</span>
              </span>
              <span className="absolute inset-0 rounded-[16px] overflow-hidden" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', boxShadow: matched.has(t.pair) ? '0 0 0 3px #6CF0B8, 0 3px 8px rgba(20,20,20,.25)' : '0 3px 8px rgba(20,20,20,.25)' }}>
                <img src={t.src} alt="" className="w-full h-full object-cover" draggable={false} />
              </span>
            </button>
          );
        })}
      </div>
      {won && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-6" style={{ background: 'rgba(20,20,20,.45)' }}>
          <div className="glass-strong rounded-[28px] p-7 text-center max-w-xs w-full">
            <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 40 }}>ALL MATCHED</p>
            <p className="text-[15px] mt-1" style={{ color: '#6E6E6E' }}>{moves} moves · {fmt}</p>
            <button type="button" onClick={again} className="mt-5 w-full h-12 rounded-2xl text-white font-semibold cursor-pointer" style={{ background: '#F4511E' }}>Play again</button>
          </div>
        </div>
      )}
    </div>
  );
};
