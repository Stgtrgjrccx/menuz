import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';

type Suit = 'S' | 'H' | 'D' | 'C';
interface Card { id: string; suit: Suit; rank: number; faceUp: boolean }
interface State { stock: Card[]; waste: Card[]; found: Card[][]; tab: Card[][]; moves: number; score: number }
type From = { kind: 'waste' } | { kind: 'tab'; col: number; idx: number };

const RED = (s: Suit) => s === 'H' || s === 'D';
const RANK = (r: number) => (r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r));
const GLYPH: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

function deal(): State {
  const deck: Card[] = [];
  (['S', 'H', 'D', 'C'] as Suit[]).forEach((suit) => { for (let rank = 1; rank <= 13; rank++) deck.push({ id: `${suit}${rank}`, suit, rank, faceUp: false }); });
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const tab: Card[][] = [[], [], [], [], [], [], []];
  for (let c = 0; c < 7; c++) for (let r = 0; r <= c; r++) { const k = deck.pop()!; k.faceUp = r === c; tab[c].push(k); }
  return { stock: deck, waste: [], found: [[], [], [], []], tab, moves: 0, score: 0 };
}

const clone = (s: State): State => ({ ...s, stock: s.stock.map((c) => ({ ...c })), waste: s.waste.map((c) => ({ ...c })), found: s.found.map((p) => p.map((c) => ({ ...c }))), tab: s.tab.map((p) => p.map((c) => ({ ...c }))) });

const canTab = (dest: Card[], first: Card) => (dest.length === 0 ? first.rank === 13 : dest[dest.length - 1].faceUp && RED(dest[dest.length - 1].suit) !== RED(first.suit) && dest[dest.length - 1].rank === first.rank + 1);
const canFound = (pile: Card[], c: Card) => (pile.length === 0 ? c.rank === 1 : pile[pile.length - 1].suit === c.suit && pile[pile.length - 1].rank + 1 === c.rank);

const CardFace: React.FC<{ c: Card; w: number; lifted?: boolean }> = ({ c, w, lifted }) => {
  const h = w * 1.4;
  if (!c.faceUp) {
    return (
      <div className="rounded-[10px]" style={{ width: w, height: h, background: 'linear-gradient(145deg,#3C6354,#24402F)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,.22), 0 1px 3px rgba(20,20,20,.35)' }}>
        <div className="w-full h-full rounded-[10px] flex items-center justify-center" style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,.07) 0 5px, transparent 5px 10px)' }}>
          <span style={{ fontFamily: "'Anton', Impact, sans-serif", color: 'rgba(245,241,232,.75)', fontSize: w * 0.42 }}>M</span>
        </div>
      </div>
    );
  }
  const col = RED(c.suit) ? '#C23A1C' : '#141414';
  return (
    <div className="rounded-[10px] relative bg-white" style={{ width: w, height: h, color: col, boxShadow: lifted ? '0 14px 28px rgba(20,20,20,.35)' : '0 1px 3px rgba(20,20,20,.3), inset 0 0 0 1px rgba(20,20,20,.08)' }}>
      <div className="absolute left-1.5 top-1 leading-none font-semibold" style={{ fontSize: w * 0.26 }}>
        {RANK(c.rank)}
        <div style={{ fontSize: w * 0.24, marginTop: 1 }}>{GLYPH[c.suit]}</div>
      </div>
      <div className="absolute right-1.5 bottom-1 leading-none" style={{ fontSize: w * 0.5 }}>{GLYPH[c.suit]}</div>
    </div>
  );
};

export const SolitaireGame: React.FC<{ draw3: boolean; active: boolean }> = ({ draw3, active }) => {
  const [g, setG] = useState<State>(deal);
  const [hist, setHist] = useState<State[]>([]);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(48);
  const [drag, setDrag] = useState<{ from: From; cards: Card[]; x: number; y: number; ox: number; oy: number } | null>(null);
  const gRef = useRef(g); gRef.current = g;
  const won = g.found.every((p) => p.length === 13);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setCw(Math.floor((el.clientWidth - 6 * 6) / 7)));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!active || !started || won) return;
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [active, started, won]);

  const commit = useCallback((next: State) => { setHist((h) => [...h.slice(-60), gRef.current]); setG(next); setStarted(true); }, []);

  const cardsOf = (s: State, from: From): Card[] => (from.kind === 'waste' ? s.waste.slice(-1) : s.tab[from.col].slice(from.idx));

  const apply = (from: From, to: { kind: 'tab'; col: number } | { kind: 'found'; f: number }) => {
    const s = clone(gRef.current);
    const moving = cardsOf(s, from);
    if (!moving.length) return false;
    if (to.kind === 'found') {
      if (moving.length !== 1 || !canFound(s.found[to.f], moving[0])) return false;
    } else if (!canTab(s.tab[to.col], moving[0])) return false;
    if (from.kind === 'waste') s.waste.pop(); else s.tab[from.col].splice(from.idx);
    let bonus = to.kind === 'found' ? 10 : 5;
    if (from.kind === 'tab' && s.tab[from.col].length && !s.tab[from.col][s.tab[from.col].length - 1].faceUp) { s.tab[from.col][s.tab[from.col].length - 1].faceUp = true; bonus += 5; }
    if (to.kind === 'found') s.found[to.f].push(...moving); else s.tab[to.col].push(...moving);
    s.moves += 1; s.score += bonus;
    commit(s); return true;
  };

  // Tap: send to a foundation if possible, else to the first tableau column that accepts it.
  const autoMove = (from: From) => {
    const s = gRef.current; const moving = cardsOf(s, from); if (!moving.length) return;
    if (moving.length === 1) for (let f = 0; f < 4; f++) if (canFound(s.found[f], moving[0]) && apply(from, { kind: 'found', f })) return;
    for (let c = 0; c < 7; c++) { if (from.kind === 'tab' && from.col === c) continue; if (canTab(s.tab[c], moving[0]) && apply(from, { kind: 'tab', col: c })) return; }
  };

  const drawStock = () => {
    const s = clone(gRef.current);
    if (s.stock.length) {
      const n = Math.min(draw3 ? 3 : 1, s.stock.length);
      const got = s.stock.splice(-n).reverse().map((c) => ({ ...c, faceUp: true }));
      s.waste.push(...got);
    } else if (s.waste.length) { s.stock = s.waste.reverse().map((c) => ({ ...c, faceUp: false })); s.waste = []; }
    else return;
    s.moves += 1; commit(s);
  };

  const startPress = (e: React.PointerEvent, from: From) => {
    const s = gRef.current; const cards = cardsOf(s, from);
    if (!cards.length || !cards[0].faceUp) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, ox = sx - rect.left, oy = sy - rect.top;
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return;
      dragging = true;
      setDrag({ from, cards, x: ev.clientX, y: ev.clientY, ox, oy });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (!dragging) { autoMove(from); return; }
      setDrag(null);
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]') as HTMLElement | null
        || document.elementFromPoint(ev.clientX - ox + cw / 2, ev.clientY - oy + cw * 0.7)?.closest('[data-drop]') as HTMLElement | null;
      const d = el?.dataset.drop; if (!d) return;
      if (d.startsWith('t')) apply(from, { kind: 'tab', col: Number(d.slice(1)) }); else apply(from, { kind: 'found', f: Number(d.slice(1)) });
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  const newDeal = () => { setG(deal()); setHist([]); setSecs(0); setStarted(false); };
  const undo = () => { setHist((h) => { if (!h.length) return h; setG(h[h.length - 1]); return h.slice(0, -1); }); };
  const fmt = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const hidden = (from: From, col: number, idx: number) => !!drag && ((drag.from.kind === 'tab' && from.kind === 'tab' && drag.from.col === col && idx >= drag.from.idx));
  const ch = cw * 1.4;
  const slot = (label?: string) => ({ width: cw, height: ch, border: '1.5px dashed rgba(20,20,20,.18)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(20,20,20,.22)', fontSize: cw * 0.5 } as React.CSSProperties);

  return (
    <div className="w-full select-none" ref={wrap}>
      <div className="flex items-center justify-between mb-3 text-[14px]">
        <div className="flex items-center gap-4 font-semibold"><span>{fmt}</span><span>{g.moves} moves</span><span>{g.score} pts</span></div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={undo} disabled={!hist.length} aria-label="Undo" className="glass w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer"><Undo2 className="w-5 h-5" /></button>
          <button type="button" onClick={newDeal} aria-label="New deal" className="glass h-11 px-4 rounded-full flex items-center gap-2 font-semibold cursor-pointer"><RotateCcw className="w-4 h-4" />New deal</button>
        </div>
      </div>

      {/* top row: stock, waste, foundations */}
      <div className="flex justify-between mb-3.5" style={{ touchAction: 'none' }}>
        <div className="flex gap-1.5">
          <button type="button" onClick={drawStock} aria-label="Draw from the deck" className="cursor-pointer" style={{ width: cw, height: ch }}>
            {g.stock.length ? <CardFace c={{ id: 's', suit: 'S', rank: 1, faceUp: false }} w={cw} /> : <div style={slot()}>↺</div>}
          </button>
          <div className="relative" style={{ width: cw + (draw3 ? cw * 0.5 : 0), height: ch }}>
            {g.waste.slice(-(draw3 ? 3 : 1)).map((c, i, arr) => {
              const top = i === arr.length - 1;
              return (
                <div key={c.id} className="absolute top-0" style={{ left: i * cw * 0.25, touchAction: 'none', visibility: drag?.from.kind === 'waste' && top ? 'hidden' : 'visible' }} onPointerDown={top ? (e) => startPress(e, { kind: 'waste' }) : undefined}>
                  <CardFace c={c} w={cw} />
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex gap-1.5">
          {g.found.map((p, f) => (
            <div key={f} data-drop={`f${f}`} style={{ width: cw, height: ch, position: 'relative' }}>
              {p.length === 0 ? <div style={slot()}>{['♠', '♥', '♦', '♣'][f]}</div> : <CardFace c={p[p.length - 1]} w={cw} />}
            </div>
          ))}
        </div>
      </div>

      {/* tableau */}
      <div className="flex justify-between" style={{ gap: 6 }}>
        {g.tab.map((col, ci) => {
          let y = 0; const offs = col.map((c) => { const o = y; y += c.faceUp ? cw * 0.42 : cw * 0.2; return o; });
          const height = Math.max(ch, (offs[offs.length - 1] ?? 0) + ch) + cw * 0.9;
          return (
            <div key={ci} data-drop={`t${ci}`} className="relative" style={{ width: cw, minHeight: height }}>
              {col.length === 0 && <div style={slot()} />}
              {col.map((c, ri) => (
                <div key={c.id} className="absolute left-0" style={{ top: offs[ri], touchAction: c.faceUp ? 'none' : 'auto', visibility: hidden({ kind: 'tab', col: ci, idx: ri }, ci, ri) ? 'hidden' : 'visible' }} onPointerDown={c.faceUp ? (e) => startPress(e, { kind: 'tab', col: ci, idx: ri }) : undefined}>
                  <CardFace c={c} w={cw} />
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {drag && (
        <div className="fixed z-[200] pointer-events-none" style={{ left: drag.x - drag.ox, top: drag.y - drag.oy, width: cw }}>
          {drag.cards.map((c, i) => (<div key={c.id} className="absolute left-0" style={{ top: i * cw * 0.42 }}><CardFace c={c} w={cw} lifted /></div>))}
        </div>
      )}

      {won && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-6" style={{ background: 'rgba(20,20,20,.45)' }}>
          <div className="glass-strong rounded-[28px] p-7 text-center max-w-xs w-full">
            <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 40 }}>YOU WON</p>
            <p className="text-[15px] mt-1" style={{ color: '#6E6E6E' }}>{g.moves} moves · {fmt} · {g.score} pts</p>
            <button type="button" onClick={newDeal} className="mt-5 w-full h-12 rounded-2xl text-white font-semibold cursor-pointer" style={{ background: '#F4511E' }}>Play again</button>
          </div>
        </div>
      )}
    </div>
  );
};
