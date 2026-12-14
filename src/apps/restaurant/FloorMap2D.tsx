import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import type { DiningTable, FloorOrder, TableLayout, TeamMember } from './server';
import { memberName } from './server';
import type { FloorPlan, Fixture } from './floorPlan';
import { chairSpots } from './floorPlan';
import { TState, STATE_COLOR, STATE_WORD, ago, minutesSince, stateSince, shortLabel } from './floorLogic';

/** Everything in the drawing is in centimetres, so 1 metre = 100 units. */
const U = 100;

export interface MapProps {
  plan: FloorPlan;
  positions: Record<string, TableLayout>;
  tables: DiningTable[];
  states: Record<string, TState>;
  orders: FloorOrder[];
  now: number;
  team: TeamMember[];
  slow: Set<string>;
  selectedId?: string | null;
  /** While picking a table to move to or join: only these can be tapped. */
  pickable?: Set<string> | null;
  arrange?: boolean;
  onOpen: (t: DiningTable) => void;
  onMove?: (id: string, x: number, y: number) => void;
}

type VB = { x: number; y: number; w: number; h: number };
const initials = (m?: TeamMember) => memberName(m).split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const OCCUPIED: TState[] = ['pending', 'seated', 'cooking', 'ready', 'served', 'bill', 'calling'];

// colours of the room itself: a warm floor, a light-wood table, dark-wood chair backs
const WOOD = '#EBDCC5', WOOD_RIM = '#C8AE88', SEAT_FREE = '#D9CDBB', BACK_FREE = '#B9A88F';

function FixtureShape({ f }: { f: Fixture }) {
  const w = f.w * U, h = f.h * U;
  if (f.kind === 'door') {
    // a door: a gap in the wall, the swing drawn as a thin arc
    return (
      <g transform={`translate(${f.x * U} ${f.y * U}) rotate(${f.rot || 0})`}>
        <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke="#FFFDF9" strokeWidth={10} />
        <path d={`M ${-w / 2} 0 L ${-w / 2} ${-w * 0.9} A ${w * 0.9} ${w * 0.9} 0 0 1 ${w * 0.4} 0`} fill="rgba(20,20,20,.03)" stroke="#9a948a" strokeWidth={2.5} />
        <text y={-w * 0.9 - 14} x={-w / 2} fontSize={24} fontWeight={600} fill="#8a847b">{f.label || 'Door'}</text>
      </g>
    );
  }
  if (f.kind === 'plant') {
    const r = Math.max(w, h) / 2;
    return (
      <g transform={`translate(${f.x * U} ${f.y * U})`}>
        <circle r={r * 0.62} fill="#C98F68" />
        {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} rx={r * 0.55} ry={r * 0.24} fill={i % 2 ? '#7FA57F' : '#6B956C'} transform={`rotate(${i * 60}) translate(${r * 0.42} 0)`} />)}
      </g>
    );
  }
  if (f.kind === 'pillar') return <rect x={f.x * U - w / 2} y={f.y * U - h / 2} width={w} height={h} rx={4} fill="#4a4540" />;
  const fill = f.kind === 'kitchen' ? '#ECE7E0' : f.kind === 'bar' ? '#C9A57E' : '#EDE4D6';
  const rim = f.kind === 'bar' ? '#9C7752' : '#C8BCAB';
  return (
    <g transform={`translate(${f.x * U} ${f.y * U}) rotate(${f.rot || 0})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={8} fill={fill} stroke={rim} strokeWidth={2.5} />
      {f.kind === 'bar' && <rect x={-w / 2 + 10} y={-h / 2 + 10} width={w - 20} height={h - 20} rx={5} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth={2} />}
      {f.kind === 'kitchen' && <g opacity={0.5}>{[-1, 1].map((s) => <g key={s}>{[0, 1].map((k) => <circle key={k} cx={s * w * 0.22 + (k ? 28 : -28)} cy={-h * 0.12} r={16} fill="none" stroke="#9f978b" strokeWidth={3} />)}</g>)}</g>}
      <text textAnchor="middle" dominantBaseline="central" y={f.kind === 'kitchen' ? h * 0.2 : 0} fontSize={Math.min(26, Math.max(16, Math.min(w, h) * 0.32))} fontWeight={700} fill="#6b5a45" letterSpacing={1.5}
        transform={f.kind === 'bar' && h > w ? 'rotate(-90)' : undefined}>
        {(f.label || f.kind).toUpperCase()}
      </text>
    </g>
  );
}

/** One chair: a seat and, on the side away from the table, a backrest. */
function Chair({ x, y, a, seat, back }: { x: number; y: number; a: number; seat: string; back: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${(a * 180) / Math.PI + 90})`}>
      <rect x={-20} y={-17} width={40} height={36} rx={9} fill={seat} />
      <rect x={-21} y={13} width={42} height={10} rx={5} fill={back} />
    </g>
  );
}

function TableShape({ t, l, s, sel, detail }: { t: DiningTable; l: TableLayout; s: TState; sel: boolean; detail: boolean }) {
  const w = l.w * U, h = l.h * U;
  const free = s === 'free';
  const color = STATE_COLOR[s];
  const top = free ? WOOD : color;
  const rim = free ? WOOD_RIM : sel ? '#141414' : 'rgba(0,0,0,.18)';
  const seat = free ? SEAT_FREE : color;
  const back = free ? BACK_FREE : color;
  // place settings appear once you zoom in, so the whole-floor view stays calm
  const occupied = detail && OCCUPIED.includes(s);
  const chairs = chairSpots(l, t.capacity);

  // a booth: two upholstered benches along the long sides
  if (l.shape === 'booth') {
    const bw = w + 16, bd = 46;
    return (
      <g>
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(0 ${side * (h / 2 + bd / 2 + 6)})`}>
            <rect x={-bw / 2} y={-bd / 2} width={bw} height={bd} rx={14} fill={seat} fillOpacity={free ? 1 : 0.55} />
            <rect x={-bw / 2} y={side < 0 ? -bd / 2 : bd / 2 - 12} width={bw} height={12} rx={6} fill={back} fillOpacity={free ? 1 : 0.85} />
            <line x1={0} y1={-bd / 2 + 6} x2={0} y2={bd / 2 - 6} stroke="rgba(0,0,0,.12)" strokeWidth={2} />
          </g>
        ))}
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={12} fill={top} stroke={rim} strokeWidth={sel ? 7 : 3} filter="url(#mz-shadow)" />
        <rect x={-w / 2 + 7} y={-h / 2 + 7} width={w - 14} height={h - 14} rx={8} fill="none" stroke={free ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.28)'} strokeWidth={2} />
        {occupied && chairs.map((c, i) => <circle key={i} cx={c.x * U} cy={Math.sign(c.y) * (h / 2 - 17)} r={11} fill="#fff" stroke="rgba(0,0,0,.12)" strokeWidth={2} />)}
      </g>
    );
  }

  return (
    <g>
      {chairs.map((c, i) => <Chair key={i} x={c.x * U} y={c.y * U} a={c.a} seat={seat} back={back} />)}
      {l.shape === 'round' ? <>
        <ellipse rx={w / 2} ry={h / 2} fill={top} stroke={rim} strokeWidth={sel ? 7 : 3} filter="url(#mz-shadow)" />
        <ellipse rx={w / 2 - 7} ry={h / 2 - 7} fill="none" stroke={free ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.28)'} strokeWidth={2} />
      </> : <>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill={top} stroke={rim} strokeWidth={sel ? 7 : 3} filter="url(#mz-shadow)" />
        <rect x={-w / 2 + 7} y={-h / 2 + 7} width={w - 14} height={h - 14} rx={6} fill="none" stroke={free ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.28)'} strokeWidth={2} />
      </>}
      {/* a place setting at every seat while guests are there */}
      {occupied && chairs.map((c, i) => {
        const k = l.shape === 'round' ? (Math.max(w, h) / 2 - 17) / (Math.hypot(c.x, c.y) * U) : 1;
        const px = l.shape === 'round' ? c.x * U * k : Math.max(-w / 2 + 13, Math.min(w / 2 - 13, c.x * U));
        const py = l.shape === 'round' ? c.y * U * k : Math.max(-h / 2 + 13, Math.min(h / 2 - 13, c.y * U));
        return <circle key={i} cx={px} cy={py} r={Math.min(9, Math.min(w, h) / 9)} fill="#fff" stroke="rgba(0,0,0,.12)" strokeWidth={2} />;
      })}
    </g>
  );
}

export function FloorMap2D({ plan, positions, tables, states, orders, now, team, slow, selectedId, pickable, arrange, onOpen, onMove }: MapProps) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const [dragPos, setDragPos] = useState<{ id: string; x: number; y: number } | null>(null);
  const byId = Object.fromEntries(tables.map((t) => [t.id, t]));

  // ---------- view: pinch, drag and the zoom buttons move the viewBox ----------
  const pad = 50;
  const fit = useCallback((): VB => ({ x: -pad, y: -pad, w: plan.width * U + pad * 2, h: plan.height * U + pad * 2 }), [plan.width, plan.height]);
  const [vb, setVb] = useState<VB>(fit);
  useEffect(() => { setVb(fit()); }, [fit]);
  const vbRef = useRef(vb); vbRef.current = vb;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: boolean; start?: { x: number; y: number; vb: VB }; pinch?: { d: number; vb: VB; mid: { x: number; y: number } } } | null>(null);
  const suppressClick = useRef(false);

  const toPlan = (clientX: number, clientY: number) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(clientX, clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  };
  const unitsPerPx = () => { const r = svg.current!.getBoundingClientRect(); return Math.max(vbRef.current.w / r.width, vbRef.current.h / r.height); };
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    setVb((v) => {
      const full = fit();
      const w = Math.min(full.w * 1.05, Math.max(full.w / 6, v.w / factor));
      const k = w / v.w; const h = v.h * k;
      const ox = cx ?? v.x + v.w / 2, oy = cy ?? v.y + v.h / 2;
      return { x: ox - (ox - v.x) * k, y: oy - (oy - v.y) * k, w, h };
    });
  };

  useEffect(() => {
    const el = svg.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // plain scrolling keeps scrolling the page; trackpad pinch and ctrl+wheel zoom
      e.preventDefault();
      const p = toPlan(e.clientX, e.clientY);
      zoomAt(Math.exp(-e.deltaY * 0.01), p.x, p.y);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const onPointerDown = (e: React.PointerEvent) => {
    if (drag.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 1) gesture.current = { moved: false, start: { x: e.clientX, y: e.clientY, vb: vbRef.current } };
    if (pts.length === 2) {
      const [a, b] = pts;
      gesture.current = { moved: true, pinch: { d: Math.hypot(a.x - b.x, a.y - b.y), vb: vbRef.current, mid: toPlan((a.x + b.x) / 2, (a.y + b.y) / 2) } };
    }
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (d) {
        const p = toPlan(e.clientX, e.clientY); d.moved = true;
        const snap = (n: number) => Math.round(n * 10) / 10;
        setDragPos({ id: d.id, x: Math.min(plan.width, Math.max(0, snap(p.x / U - d.dx))), y: Math.min(plan.height, Math.max(0, snap(p.y / U - d.dy))) });
        return;
      }
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture.current; if (!g) return;
      const pts = [...pointers.current.values()];
      if (g.pinch && pts.length >= 2) {
        const [a, b] = pts; const d2 = Math.hypot(a.x - b.x, a.y - b.y);
        const full = fit();
        const w = Math.min(full.w * 1.05, Math.max(full.w / 6, g.pinch.vb.w * (g.pinch.d / Math.max(1, d2))));
        const k = w / g.pinch.vb.w; const m = g.pinch.mid;
        setVb({ x: m.x - (m.x - g.pinch.vb.x) * k, y: m.y - (m.y - g.pinch.vb.y) * k, w, h: g.pinch.vb.h * k });
      } else if (g.start) {
        const dx = e.clientX - g.start.x, dy = e.clientY - g.start.y;
        if (!g.moved && Math.hypot(dx, dy) < 7) return;
        g.moved = true;
        const upp = unitsPerPx();
        setVb({ ...g.start.vb, x: g.start.vb.x - dx * upp, y: g.start.vb.y - dy * upp });
      }
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (d) {
        drag.current = null;
        setDragPos((pos) => { if (d.moved && pos && onMove) onMove(pos.id, pos.x, pos.y); return null; });
        if (d.moved) { suppressClick.current = true; window.setTimeout(() => { suppressClick.current = false; }, 0); }
        return;
      }
      pointers.current.delete(e.pointerId);
      const g = gesture.current;
      if (pointers.current.size === 0) {
        if (g?.moved) { suppressClick.current = true; window.setTimeout(() => { suppressClick.current = false; }, 0); }
        gesture.current = null;
      } else if (pointers.current.size === 1 && g?.pinch) {
        const [p] = [...pointers.current.values()];
        gesture.current = { moved: true, start: { x: p.x, y: p.y, vb: vbRef.current } };
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }); // eslint-disable-line react-hooks/exhaustive-deps


  const zoomed = vb.w < fit().w * 0.98;
  const detail = vb.w < fit().w / 1.5;
  return (
    <div className="h-full flex flex-col">
      <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" className="w-full flex-1 min-h-0 block select-none" role="group" aria-label="Floor plan"
        style={{ touchAction: 'none' }} onPointerDown={onPointerDown}>
        <defs>
          <pattern id="mz-grid" width={U} height={U} patternUnits="userSpaceOnUse">
            <path d={`M ${U} 0 L 0 0 0 ${U}`} fill="none" stroke="rgba(20,20,20,.05)" strokeWidth={1.5} />
          </pattern>
          <filter id="mz-shadow" x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#3a2a14" floodOpacity="0.22" />
          </filter>
        </defs>
        <rect x={0} y={0} width={plan.width * U} height={plan.height * U} fill="#FBF7F0" />
        <rect x={0} y={0} width={plan.width * U} height={plan.height * U} fill="url(#mz-grid)" />

        {plan.zones.map((z) => (
          <g key={z.id}>
            <rect x={z.x * U} y={z.y * U} width={z.w * U} height={z.h * U} rx={22} fill={z.color} fillOpacity={0.05} stroke={z.color} strokeOpacity={0.3} strokeWidth={2} strokeDasharray="10 8" />
            <text x={z.x * U + 18} y={z.y * U + 32} fontSize={24} fontWeight={700} fill={z.color} opacity={0.85}>{z.name}</text>
          </g>
        ))}

        {/* walls: thin architectural lines; glass shown as a light double line */}
        {plan.walls.map((w, i) => w.kind === 'glass'
          ? <g key={i}>
              <line x1={w.x1 * U} y1={w.y1 * U} x2={w.x2 * U} y2={w.y2 * U} stroke="#8EC3D8" strokeWidth={6} strokeLinecap="butt" />
              <line x1={w.x1 * U} y1={w.y1 * U} x2={w.x2 * U} y2={w.y2 * U} stroke="#FBF7F0" strokeWidth={2} strokeLinecap="butt" />
            </g>
          : <line key={i} x1={w.x1 * U} y1={w.y1 * U} x2={w.x2 * U} y2={w.y2 * U} stroke="#3B3631" strokeWidth={6} strokeLinecap="square" />)}

        {plan.fixtures.map((f) => <FixtureShape key={f.id} f={f} />)}

        {/* joined tables: a soft band to their lead table */}
        {tables.filter((t) => t.joined_to && positions[t.id] && positions[t.joined_to]).map((t) => {
          const a = positions[t.id], b = positions[t.joined_to!];
          return <line key={`j-${t.id}`} x1={a.x * U} y1={a.y * U} x2={b.x * U} y2={b.y * U} stroke={STATE_COLOR[states[t.id]]} strokeOpacity={0.4} strokeWidth={16} strokeLinecap="round" strokeDasharray="1 24" />;
        })}

        {tables.map((t) => {
          const base = positions[t.id]; if (!base) return null;
          const l = dragPos?.id === t.id ? { ...base, x: dragPos.x, y: dragPos.y } : base;
          const s = states[t.id] || 'free';
          const color = STATE_COLOR[s];
          const free = s === 'free';
          const w = l.w * U, h = l.h * U;
          const since = stateSince(t, s, orders);
          const mins = since ? minutesSince(since, now) : null;
          const waiter = t.served_by ? team.find((m) => m.user_id === t.served_by) : undefined;
          const lead = t.joined_to ? byId[t.joined_to] : null;
          const isSlow = slow.has(t.id);
          const dim = pickable ? !pickable.has(t.id) : false;
          const sel = selectedId === t.id;
          const sub = lead ? `with ${shortLabel(lead.label)}`
            : s === 'reserved' ? (t.reserved_name || 'Reserved')
            : s === 'cleaning' ? 'Cleaning'
            : free ? `${t.capacity} seats`
            : mins !== null ? ago(mins) : STATE_WORD[s];
          const label = shortLabel(t.label);
          const big = Math.min(w, h);
          const small = big < 95;
          const num = small ? Math.max(22, big * 0.46) : Math.max(26, Math.min(42, big * 0.38));
          const subSize = small ? 18 : Math.max(16, Math.min(22, big * 0.2));
          const text = sub.length > 14 ? sub.slice(0, 13) + '…' : sub;
          const shown = small && label.length > 3 ? label.replace(/^[A-Za-z]+\s*/, '') || label : label;
          const ink = free ? '#4a3f33' : '#fff';
          const outer = Math.max(w, h) / 2 + (l.shape === 'booth' ? 58 : 48);
          return (
            <g key={t.id} transform={`translate(${l.x * U} ${l.y * U})`} opacity={dim ? 0.25 : 1}
              className={arrange ? 'cursor-grab' : 'cursor-pointer'} role="button" tabIndex={dim ? -1 : 0}
              aria-label={`${t.label}, ${STATE_WORD[s]}${mins ? ', ' + ago(mins) : ''}, ${t.capacity} seats${waiter ? ', served by ' + memberName(waiter) : ''}`}
              onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !dim) { e.preventDefault(); onOpen(t); } }}
              onPointerDown={(e) => {
                if (!arrange || !onMove) return;
                e.stopPropagation();
                const p = toPlan(e.clientX, e.clientY); drag.current = { id: t.id, dx: p.x / U - base.x, dy: p.y / U - base.y, moved: false };
              }}
              onClick={() => { if (suppressClick.current) return; if (!dim) onOpen(t); }}>
              {/* a generous invisible hit area, so a finger finds small tables */}
              <circle r={outer} fill="transparent" />
              {(s === 'pending' || s === 'calling') && <circle r={outer + 10} fill={color} className="mz-ping" />}
              <g transform={`rotate(${l.rot || 0})`}><TableShape t={t} l={l} s={s} sel={sel} detail={detail} /></g>
              <text textAnchor="middle" dominantBaseline="central" y={small ? 0 : -num * 0.28} fontSize={num} fontWeight={800} fill={ink} style={{ fontVariantNumeric: 'tabular-nums' }}
                paintOrder="stroke" stroke={free ? WOOD : color} strokeWidth={free ? 0 : 3}>{shown}</text>
              {small
                ? (!free && s !== 'cleaning') && <text textAnchor="middle" y={outer + 18} fontSize={subSize} fontWeight={700} fill={color} paintOrder="stroke" stroke="#FBF7F0" strokeWidth={6}>{label !== shown ? `${label} · ${text}` : text}</text>
                : <text textAnchor="middle" dominantBaseline="central" y={num * 0.48} fontSize={subSize} fontWeight={600} fill={ink} opacity={free ? 0.7 : 0.95}>{text}</text>}
              {waiter && !free && (
                <g transform={`translate(${w / 2 + 2} ${-h / 2 - 2})`}>
                  <circle r={19} fill="#141414" stroke="#fff" strokeWidth={3} />
                  <text textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={800} fill="#fff">{initials(waiter)}</text>
                </g>
              )}
              {isSlow && (
                <g transform={`translate(${-w / 2 - 2} ${-h / 2 - 2})`}>
                  <circle r={19} fill="#B3261E" stroke="#fff" strokeWidth={3} />
                  <text textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={900} fill="#fff">!</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* zoom: pinch with two fingers, drag to look around; these buttons do the same. Kept under the plan so they never cover a table. */}
      <div className="flex items-center gap-2 pt-1.5 px-1">
        <p className="flex-1 min-w-0 text-[12.5px] text-[#666] leading-tight">{zoomed ? 'Drag to look around.' : 'Pinch or tap + to zoom in.'}</p>
        <div className="flex gap-1 glass rounded-full p-1 shrink-0">
          <button onClick={() => zoomAt(1 / 1.4)} disabled={!zoomed} aria-label="Zoom out" className="w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-35 active:bg-black/5"><Minus className="w-5 h-5" /></button>
          <button onClick={() => zoomAt(1.4)} aria-label="Zoom in" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-black/5"><Plus className="w-5 h-5" /></button>
          <button onClick={() => setVb(fit())} disabled={!zoomed} aria-label="Show the whole floor" className="w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-35 active:bg-black/5"><Maximize2 className="w-[18px] h-[18px]" /></button>
        </div>
      </div>
    </div>
  );
}
