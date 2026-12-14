import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, Box, Map as MapIcon, Move, X, Check, AlertTriangle, Info } from 'lucide-react';
import type { DiningTable, FloorOrder, TableLayout, TeamMember } from './server';
import { money, memberName } from './server';
import { URGENT, URGENT_RANK, STATE_WORD, STATE_COLOR, LEGEND, TState, minutesSince, ago, floorStates, stateSince, awaitingOrders, slowApprovals } from './floorLogic';
import { resolveFloor, FloorPlan, SHAPES, defaultShape } from './floorPlan';
import { STATE_ICON } from './Tile';
import { FloorMap2D } from './FloorMap2D';

const Floor3D = lazy(() => import('./Floor3D'));

export interface FloorPick { mode: 'move' | 'join'; from: DiningTable }

export function FloorView({ tables, orders, now, team, savedPlan, canArrange, onOpen, onAck, onServeReady, onApprove, onDecline, onAddTable, onSaveFloor, pick, onPicked, onCancelPick, loading }: {
  tables: DiningTable[]; orders: FloorOrder[]; now: number; loading: boolean; team: TeamMember[]; savedPlan: unknown; canArrange: boolean;
  onOpen: (t: DiningTable) => void; onAck: (t: DiningTable) => void; onServeReady: (t: DiningTable) => void;
  onApprove: (t: DiningTable) => void; onDecline: (t: DiningTable) => void;
  onAddTable: (zone?: string) => void;
  onSaveFloor: (p: FloorPlan, positions: Record<string, TableLayout>) => Promise<boolean>;
  pick?: FloorPick | null; onPicked: (to: DiningTable) => void; onCancelPick: () => void;
}) {
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [arrange, setArrange] = useState(false);
  const [draft, setDraft] = useState<Record<string, TableLayout> | null>(null);
  const [saving, setSaving] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width: 1024px)'); const on = () => setWide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);

  const states = useMemo(() => floorStates(tables, orders), [tables, orders]);
  const floor = useMemo(() => resolveFloor(savedPlan, tables), [savedPlan, tables]);
  const positions = draft || floor.positions;
  const slow = useMemo(() => slowApprovals(tables, orders, now, floor.plan.settings.alertMin), [tables, orders, now, floor.plan.settings.alertMin]);
  const slowIds = useMemo(() => new Set(slow.map((s) => s.t.id)), [slow]);
  useEffect(() => { if (!arrange) { setDraft(null); setSelId(null); } }, [arrange]);

  const pickable = useMemo(() => {
    if (!pick) return null;
    return new Set(tables.filter((t) => t.id !== pick.from.id && !t.joined_to && (t.status === 'free' || t.status === 'reserved') && !tables.some((x) => x.joined_to === t.id)).map((t) => t.id));
  }, [pick, tables]);

  const lead = tables.filter((t) => !t.joined_to);
  const urgent = lead
    .map((t) => ({ t, s: states[t.id] }))
    .filter((r) => URGENT.includes(r.s))
    .sort((a, b) => URGENT_RANK[a.s] - URGENT_RANK[b.s] || minutesSince(stateSince(b.t, b.s, orders), now) - minutesSince(stateSince(a.t, a.s, orders), now));

  const busy = lead.filter((t) => !['free', 'reserved', 'cleaning'].includes(states[t.id])).length;
  const todayOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'awaiting');
  const sales = todayOrders.reduce((s, o) => s + o.subtotal, 0);
  const counts = LEGEND.map((k) => ({ k, n: lead.filter((t) => states[t.id] === k).length }));

  if (loading) return <div className="py-20 text-center text-[#666]" role="status">Loading your floor…</div>;
  if (!tables.length) return (
    <div className="glass rounded-[26px] p-8 text-center mt-6">
      <h2 className="text-[20px] font-bold">No tables yet</h2>
      <p className="mt-2 text-[15px] text-[#555]">Add your first table. You can give it a name, a zone and the number of seats.</p>
      <button onClick={() => onAddTable()} className="rs-btn glass-brand px-6 mt-5 text-[16px] inline-flex items-center gap-2"><Plus className="w-5 h-5" /> Add a table</button>
    </div>
  );

  const saveArrange = async () => {
    if (!draft) { setArrange(false); return; }
    setSaving(true);
    const ok = await onSaveFloor({ ...floor.plan, height: floor.plan.height, source: floor.isAuto ? 'manual' : floor.plan.source }, draft);
    setSaving(false);
    if (ok) setArrange(false);
  };

  const SHOW = 3;
  const shownUrgent = showAll || wide ? urgent : urgent.slice(0, SHOW);
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px] lg:gap-5 lg:items-start">
      {/* ---------- needs you now: on top on phones and iPads held upright, a side column on wide screens ---------- */}
      <section aria-label="Needs you now" className="mt-2 lg:order-2 lg:sticky lg:top-[96px] lg:max-h-[calc(100dvh-120px)] lg:overflow-y-auto rs-scroll lg:pr-1">
        <h2 className="text-[20px] font-bold tracking-tight">
          {urgent.length ? <>Needs you now <span className="rs-num text-[#F4511E]">{urgent.length}</span></> : 'Nobody needs you right now'}
        </h2>
        {urgent.length === 0 && <p className="text-[15px] text-[#555] mt-1">When a guest sends a first order, calls, wants the bill or has food ready, it shows up here.</p>}
        <ul className="mt-3 grid gap-3">
          {shownUrgent.map(({ t, s }) => {
            const Icon = STATE_ICON[s];
            const mins = minutesSince(stateSince(t, s, orders), now);
            const isSlow = slowIds.has(t.id);
            const first = s === 'pending' ? awaitingOrders(t, orders) : [];
            const firstTotal = first.reduce((n, o) => n + o.subtotal, 0);
            const cls = s === 'calling' ? 'glass-brand rs-calling' : s === 'ready' ? 'glass-green' : '';
            const style: React.CSSProperties | undefined =
              s === 'bill' ? { background: 'linear-gradient(180deg, #FFD36E, #F2B84B)', border: '0.5px solid rgba(255,255,255,.6)', color: '#3d2a00' }
              : s === 'pending' ? { background: isSlow ? '#B3261E' : STATE_COLOR.pending, color: '#fff', boxShadow: '0 8px 24px rgba(194,24,91,.35)' } : undefined;
            return (
              <li key={t.id} className={`rounded-[22px] p-3 md:p-4 ${cls} ${s === 'pending' ? 'rs-calling' : ''}`} style={style}>
                <div className="flex items-center gap-3">
                  <button onClick={() => onOpen(t)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[48px]">
                    <span className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/25 flex items-center justify-center shrink-0">{isSlow ? <AlertTriangle className="w-5 h-5" /> : <Icon className="w-5 h-5" />}</span>
                    <span className="min-w-0">
                      <span className="block text-[17px] md:text-[18px] font-bold leading-tight">{t.label}</span>
                      <span className="block text-[12px] md:text-[14px] opacity-90 rs-num">
                        {s === 'pending' ? <>{isSlow ? `Waiting ${ago(mins)}: nobody has approved yet` : `First order to approve · ${ago(mins)}`}</> : <>{STATE_WORD[s]} · {ago(mins)}</>}
                      </span>
                    </span>
                  </button>
                  {s === 'calling' && <button onClick={() => onAck(t)} className="rs-btn bg-white text-[#B33A12] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0">On my way</button>}
                  {s === 'ready' && <button onClick={() => onServeReady(t)} className="rs-btn bg-white text-[#254638] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />Served</button>}
                  {s === 'bill' && <button onClick={() => onOpen(t)} className="rs-btn bg-white text-[#3d2a00] px-3 md:px-5 text-[13px] md:text-[15px] shrink-0">Open bill</button>}
                </div>
                {s === 'pending' && (
                  <div className="mt-2 pl-1">
                    <p className="text-[13px] opacity-95 break-words">{first.flatMap((o) => o.items.map((l) => `${l.qty}× ${l.name}`)).join(', ')} · <span className="rs-num font-semibold">{money(firstTotal)}</span></p>
                    <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
                      <button onClick={() => onApprove(t)} className="rs-btn bg-white text-[#8E1046] text-[15px] flex items-center justify-center gap-1.5"><Check className="w-4 h-4" /> Approve, I'm serving</button>
                      <button onClick={() => onDecline(t)} className="rs-btn bg-white/20 text-white px-4 text-[14px]">Not genuine</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {urgent.length > SHOW && (
          <button onClick={() => setShowAll((v) => !v)} className="lg:hidden rs-btn glass-strong w-full mt-3 text-[15px]">{showAll ? 'Show fewer' : `Show all ${urgent.length}`}</button>
        )}
      </section>

      {/* ---------- the floor ---------- */}
      <div className="lg:order-1 min-w-0">
      <div className="mt-6 lg:mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight">Floor</h2>
          <p className="rs-num text-[13px] md:text-[14px] text-[#555]">{busy} of {lead.length} tables in use · {money(sales)} today · {todayOrders.length} orders</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div role="tablist" aria-label="View" className="glass rounded-full p-1 flex">
            <button role="tab" aria-selected={view === '2d'} onClick={() => setView('2d')} className={`min-h-[42px] px-4 rounded-full text-[14px] font-semibold flex items-center gap-1.5 ${view === '2d' ? 'glass-brand' : 'text-[#333]'}`}><MapIcon className="w-4 h-4" />Plan</button>
            <button role="tab" aria-selected={view === '3d'} onClick={() => { setView('3d'); setArrange(false); }} className={`min-h-[42px] px-4 rounded-full text-[14px] font-semibold flex items-center gap-1.5 ${view === '3d' ? 'glass-brand' : 'text-[#333]'}`}><Box className="w-4 h-4" />3D</button>
          </div>
          {canArrange && view === '2d' && !pick && (arrange
            ? <>
              <button onClick={() => setArrange(false)} className="rs-btn glass-strong px-4 text-[14px]" style={{ minHeight: 40 }}>Cancel</button>
              <button onClick={saveArrange} disabled={saving} className="rs-btn glass-brand px-4 text-[14px] flex items-center gap-1.5" style={{ minHeight: 40 }}><Check className="w-4 h-4" />{saving ? 'Saving…' : 'Save layout'}</button>
            </>
            : <button onClick={() => { setDraft({ ...floor.positions }); setArrange(true); }} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-1.5" style={{ minHeight: 44 }}><Move className="w-4 h-4" />Arrange</button>)}
          <button onClick={() => onAddTable()} aria-label="Add table" className="rs-btn glass-brand px-3 sm:px-4 text-[14px] inline-flex items-center gap-1.5" style={{ minHeight: 44 }}><Plus className="w-4 h-4" /><span className="hidden sm:inline">Add table</span></button>
        </div>
      </div>

      {pick && (
        <div role="status" className="mt-3 rounded-[18px] px-4 py-3 flex items-center gap-3 text-white" style={{ background: '#141414' }}>
          <Info className="w-5 h-5 shrink-0" />
          <p className="flex-1 text-[15px] font-medium">{pick.mode === 'move' ? `Tap the free table to move ${pick.from.label}'s party to.` : `Tap a free table to join to ${pick.from.label}.`}</p>
          <button onClick={onCancelPick} aria-label="Cancel" className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
      )}
      {arrange && <p className="mt-3 rounded-[18px] px-4 py-3 text-[14px] bg-white/70">Drag tables to where they really are. Tap a table to turn it or change its shape. Then tap <b>Save layout</b>.</p>}
      {floor.isAuto && !arrange && view === '2d' && canArrange && (
        <p className="mt-3 rounded-[18px] px-4 py-3 text-[14px] bg-[#FFF3D6] text-[#5c4200]">This floor was laid out automatically from your zones. Tap <b>Arrange</b> to put tables where they really are. Uploading a blueprint or scanning the room with an iPhone is coming next.</p>
      )}
      {floor.unplaced.length > 0 && !arrange && <p className="mt-3 rounded-[18px] px-4 py-3 text-[14px] bg-white/70">{floor.unplaced.length} new table{floor.unplaced.length > 1 ? 's are' : ' is'} waiting below the room. Tap <b>Arrange</b> and drag {floor.unplaced.length > 1 ? 'them' : 'it'} into place.</p>}

      {/* phone: as tall as the room's shape needs; iPad and wider: a steady, large stage */}
      <div className="mt-3 glass rounded-[26px] p-1.5 sm:p-2.5 overflow-hidden mz-stage" style={{ ['--sw' as string]: String(floor.plan.width + 1), ['--sh' as string]: String(floor.plan.height + (view === '2d' ? 2 : 1)) }}>
        {view === '2d' ? (
          <FloorMap2D plan={floor.plan} positions={positions} tables={tables} states={states} orders={orders} now={now} team={team}
            slow={slowIds} pickable={pickable} arrange={arrange} selectedId={arrange ? selId : null}
            onOpen={(t) => (arrange ? setSelId(t.id) : pick ? (pickable?.has(t.id) && onPicked(t)) : onOpen(t))}
            onMove={(id, x, y) => setDraft((d) => ({ ...(d || floor.positions), [id]: { ...(d || floor.positions)[id], x, y } }))} />
        ) : (
          <Suspense fallback={<div className="h-full flex items-center justify-center text-[#666]" role="status">Building the 3D room…</div>}>
            <Floor3D plan={floor.plan} positions={positions} tables={tables} states={states} onOpen={onOpen} />
          </Suspense>
        )}
      </div>
      {view === '3d' && <p className="mt-2 px-1 text-[12.5px] text-[#666]">Drag to turn the room. Pinch to zoom. Tap a table to open it.</p>}

      {arrange && selId && draft?.[selId] && (() => {
        const t = tables.find((x) => x.id === selId)!; const l = draft[selId];
        const set = (patch: Partial<TableLayout>) => setDraft((d) => ({ ...(d as Record<string, TableLayout>), [selId]: { ...l, ...patch } }));
        return (
          <div className="mt-3 glass-strong rounded-[20px] p-3 flex flex-wrap items-center gap-2" aria-label={`Arrange ${t.label}`}>
            <b className="text-[15px] mr-1">{t.label}</b>
            <button onClick={() => set({ rot: ((l.rot || 0) + 45) % 360 })} className="rs-btn glass px-4 text-[14px]" style={{ minHeight: 40 }}>Turn 45°</button>
            {SHAPES.map((sh) => (
              <button key={sh} aria-pressed={l.shape === sh} onClick={() => { const d = defaultShape(t.capacity); set(sh === 'round' ? { shape: sh, w: Math.max(d.w, d.h), h: Math.max(d.w, d.h) } : { shape: sh, w: sh === 'square' ? Math.max(d.w, d.h) : d.shape === 'rect' ? d.w : 1.6, h: sh === 'square' ? Math.max(d.w, d.h) : d.h }); }}
                className={`rs-btn px-3 text-[14px] capitalize ${l.shape === sh ? 'glass-brand' : 'glass'}`} style={{ minHeight: 40 }}>{sh === 'rect' ? 'Long' : sh}</button>
            ))}
            <button onClick={() => setSelId(null)} className="rs-btn glass px-3 text-[14px] ml-auto" style={{ minHeight: 40 }}>Done</button>
          </div>
        );
      })()}

      <ul className="mt-2 flex gap-2 overflow-x-auto rs-scroll -mx-4 px-4 pb-1 md:mx-0 md:px-1 md:flex-wrap md:overflow-visible" aria-label="What the colours mean">
        {counts.map(({ k, n }) => { const Icon = STATE_ICON[k as TState]; return (
          <li key={k} className={`shrink-0 flex items-center gap-1.5 text-[13px] text-[#333] glass rounded-full pl-2 pr-3 h-9 ${n ? '' : 'opacity-50'}`}>
            <span className="w-3 h-3 rounded-full border border-black/10" style={{ background: k === 'free' ? '#fff' : STATE_COLOR[k as TState] }} />
            <Icon className="w-3.5 h-3.5 text-[#666]" />{STATE_WORD[k as TState]}<span className="rs-num font-semibold">{n}</span>
          </li>); })}
      </ul>

      {team.length > 0 && (
        <p className="mt-2 px-1 text-[12.5px] text-[#555]">Black circles show who is serving: {team.map((m) => `${memberName(m).split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()} = ${memberName(m)}`).join(' · ')}</p>
      )}
      </div>
    </div>
  );
}
