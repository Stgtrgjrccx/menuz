import { useMemo, useState } from 'react';
import { Plus, Pencil, Printer, Info, X, Check, CheckCircle2, Armchair, SlidersHorizontal, Users } from 'lucide-react';
import type { DiningTable, FloorOrder, TableShape, TeamMember } from './server';
import { memberName } from './server';
import { floorStates, STATE_COLOR, URGENT, TState, minutesSince, ago, stateSince, slowApprovals } from './floorLogic';
import { STATE_ICON } from './Tile';
import { sizeOf, shapeOf, firstName } from './tableLook';
import type { GuestCard } from './useGuests';

export interface FloorPick { mode: 'move' | 'join'; from: DiningTable }

type Group = 'avail' | 'occ' | 'res' | 'clean';
const groupOf = (s: TState): Group => (s === 'free' ? 'avail' : s === 'reserved' ? 'res' : s === 'cleaning' ? 'clean' : 'occ');
const PILL: Record<Group, { word: string; fg: string; bg: string; table: string; chair: string }> = {
  avail: { word: 'Available', fg: '#1F7A45', bg: '#E4F4EA', table: '#CBE8D5', chair: '#9FD0B1' },
  occ:   { word: 'Occupied',  fg: '#C23A0B', bg: '#FDE9E1', table: '#F9C9B6', chair: '#F2A184' },
  res:   { word: 'Reserved',  fg: '#5B3C99', bg: '#EDE6F8', table: '#D9CCF0', chair: '#B9A3DD' },
  clean: { word: 'Cleaning',  fg: '#1E6F6F', bg: '#DDF1F0', table: '#BFE3E1', chair: '#8CC9C6' },
};
/** What the step line says on an occupied table. */
const STEP: Partial<Record<TState, string>> = {
  pending: 'Order to approve', calling: 'Calling you', ready: 'Food ready', bill: 'Bill asked',
  cooking: 'Order in kitchen', served: 'Food served', seated: 'Seated',
};

/** A little top-down picture of the table with one chair per seat. */
export function SeatIcon({ seats, shape, table, chair, size = 64 }: { seats: number; shape: TableShape; table: string; chair: string; size?: number }) {
  const n = Math.max(1, Math.min(12, seats));
  const chairs: { x: number; y: number; w: number; h: number; r?: number }[] = [];
  let body: JSX.Element;
  if (shape === 'round') {
    body = <circle cx="32" cy="32" r="14" fill={table} />;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      chairs.push({ x: 32 + Math.cos(a) * 22 - 4.5, y: 32 + Math.sin(a) * 22 - 2.75, w: 9, h: 5.5, r: (a * 180) / Math.PI + 90 });
    }
  } else {
    const long = shape === 'rect' || shape === 'booth';
    const bx = long ? 10 : 18, by = long ? 23 : 18, bw = long ? 44 : 28, bh = long ? 18 : 28;
    body = <>
      <rect x={bx} y={by} width={bw} height={bh} rx="6" fill={table} />
      {shape === 'booth' && <rect x={bx} y={by - 6} width={bw} height="6" rx="3" fill={chair} />}
    </>;
    let left = 0, right = 0, top = 0, bottom = 0;
    const maxRow = long ? 5 : 3;
    if (shape === 'booth') { bottom = Math.min(n, 5); right = Math.min(1, n - bottom); left = Math.min(1, n - bottom - right); }
    else {
      if (n >= 4) { left = 1; right = 1; }
      if (n >= 9 && !long) { left = 2; right = 2; }
      const rest = n - left - right;
      top = Math.ceil(rest / 2); bottom = rest - top;
      while (top > maxRow || bottom > maxRow) { left++; right++; const r2 = n - left - right; top = Math.ceil(r2 / 2); bottom = r2 - top; }
    }
    const row = (k: number, y: number) => { for (let i = 0; i < k; i++) chairs.push({ x: bx + ((i + 0.5) * bw) / k - 4.5, y, w: 9, h: 5.5 }); };
    const col = (k: number, x: number) => { for (let i = 0; i < k; i++) chairs.push({ x, y: by + ((i + 0.5) * bh) / k - 4.5, w: 5.5, h: 9 }); };
    row(top, by - 8.5); row(bottom, by + bh + 3); col(left, bx - 8.5); col(right, bx + bw + 3);
  }
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      {chairs.map((c, i) => <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} rx="2" fill={chair} transform={c.r !== undefined ? `rotate(${c.r} ${c.x + c.w / 2} ${c.y + c.h / 2})` : undefined} />)}
      {body}
    </svg>
  );
}

type Filter = 'all' | 'occ' | 'res' | 'avail' | 'attn';

export function TableGrid({ tables, orders, now, loading, team, guests, alertMin, canEdit, onOpen, onAck, onServeReady, onApprove, onAddTables, onEditTable, onPrint, onZone, pick, onPicked, onCancelPick }: {
  tables: DiningTable[]; orders: FloorOrder[]; now: number; loading: boolean; team: TeamMember[]; guests: GuestCard[]; alertMin: number; canEdit: boolean;
  onOpen: (t: DiningTable) => void; onAck: (t: DiningTable) => void; onServeReady: (t: DiningTable) => void; onApprove: (t: DiningTable) => void;
  onAddTables: () => void; onEditTable: (t: DiningTable) => void; onPrint: () => void; onZone?: (zone: string) => void;
  pick?: FloorPick | null; onPicked: (to: DiningTable) => void; onCancelPick: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState(false);
  const states = useMemo(() => floorStates(tables, orders), [tables, orders]);
  const lead = useMemo(() => tables.filter((t) => !t.joined_to), [tables]);
  const slowIds = useMemo(() => new Set(slowApprovals(tables, orders, now, alertMin).map((s) => s.t.id)), [tables, orders, now, alertMin]);
  const isAttn = (s: TState) => URGENT.includes(s) || s === 'cleaning';

  const counts = useMemo(() => ({
    occ: lead.filter((t) => groupOf(states[t.id]) === 'occ').length,
    res: lead.filter((t) => states[t.id] === 'reserved').length,
    avail: lead.filter((t) => states[t.id] === 'free').length,
    attn: lead.filter((t) => isAttn(states[t.id])).length,
  }), [lead, states]);

  const pickable = useMemo(() => {
    if (!pick) return null;
    return new Set(tables.filter((t) => t.id !== pick.from.id && !t.joined_to && (t.status === 'free' || t.status === 'reserved') && !tables.some((x) => x.joined_to === t.id)).map((t) => t.id));
  }, [pick, tables]);

  const shown = lead.filter((t) => {
    const s = states[t.id];
    return filter === 'all' || (filter === 'attn' ? isAttn(s) : filter === 'occ' ? groupOf(s) === 'occ' : filter === 'res' ? s === 'reserved' : s === 'free');
  });
  // one sub-section per area, in the order the tables are set up
  const areas = [...new Set(lead.map((t) => t.section))].filter((a) => shown.some((t) => t.section === a));

  if (loading) return <div className="py-20 text-center text-[#666]" role="status">Loading your tables…</div>;
  if (!tables.length) return (
    <div className="glass rounded-[26px] p-8 text-center mt-6">
      <h2 className="text-[20px] font-bold">No tables yet</h2>
      <p className="mt-2 text-[15px] text-[#555]">Add your tables once. Each gets a name, an area, seats, a size and a shape.</p>
      {canEdit && <button onClick={onAddTables} className="rs-btn glass-brand px-6 mt-5 text-[16px] inline-flex items-center gap-2"><Plus className="w-5 h-5" /> Add tables</button>}
    </div>
  );

  const tiles: { key: Filter; label: string; n: number; color: string }[] = [
    { key: 'occ', label: 'Occupied', n: counts.occ, color: '#F4511E' },
    { key: 'res', label: 'Reserved', n: counts.res, color: '#5B3C99' },
    { key: 'avail', label: 'Available', n: counts.avail, color: '#1F7A45' },
    { key: 'attn', label: 'Needs attention', n: counts.attn, color: '#B3261E' },
  ];
  const initials = (m?: TeamMember) => (m ? memberName(m).split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() : '');

  return (
    <div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight">Tables</h2>
          <p className="text-[14px] text-[#555] mt-0.5">{lead.length} tables · live status. Tap a table to open it.</p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            {editing && <button onClick={onPrint} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-2"><Printer className="w-4 h-4" /><span className="hidden sm:inline">Print QR cards</span></button>}
            <button onClick={() => setEditing((v) => !v)} aria-pressed={editing} className={`rs-btn px-4 text-[14px] flex items-center gap-2 ${editing ? 'glass-brand' : 'glass-strong'}`}>
              {editing ? <><Check className="w-4 h-4" /> Done</> : <><SlidersHorizontal className="w-4 h-4" /> Edit tables</>}
            </button>
          </div>
        )}
      </div>

      {/* the four numbers: tap one to see only those tables */}
      <ul className="mt-3 grid grid-cols-4 gap-2 md:gap-3" aria-label="Table summary">
        {tiles.map((x) => { const on = filter === x.key; return (
          <li key={x.key}>
            <button onClick={() => setFilter(on ? 'all' : x.key)} aria-pressed={on}
              className="w-full text-left rounded-[16px] px-2.5 md:px-4 py-2 min-h-[58px] transition-colors"
              style={on ? { background: x.color, color: '#fff', boxShadow: `0 8px 22px ${x.color}55` } : { background: '#fff', boxShadow: '0 1px 0 rgba(0,0,0,.04), 0 6px 18px rgba(20,20,20,.06)' }}>
              <span className="block text-[11px] md:text-[13px] font-semibold leading-tight" style={{ color: on ? '#fff' : '#555' }}>{x.label}</span>
              <span className="rs-num block text-[22px] md:text-[28px] leading-[1.1] font-bold" style={{ color: on ? '#fff' : x.color }}>{x.n}</span>
            </button>
          </li>); })}
      </ul>

      {pick && (
        <div role="status" className="mt-3 rounded-[18px] px-4 py-3 flex items-center gap-3 text-white" style={{ background: '#141414' }}>
          <Info className="w-5 h-5 shrink-0" />
          <p className="flex-1 text-[15px] font-medium">{pick.mode === 'move' ? `Tap the free table to move ${pick.from.label}'s party to.` : `Tap a free table to join to ${pick.from.label}.`}</p>
          <button onClick={onCancelPick} aria-label="Cancel" className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
      )}
      {editing && (
        <div role="status" className="mt-3 rounded-[16px] bg-[#FFF3E0] text-[#7A4B00] text-[14px] px-4 py-3">
          <p>Editing: tap a table to change its name, area, seats, size or shape, get its QR code, or delete it.</p>
          {onZone && (
            <p className="mt-2 flex flex-wrap items-center gap-2"><span className="font-semibold">Areas:</span>
              {[...new Set(tables.map((x) => x.section))].map((z) => <button key={z} onClick={() => onZone(z)} className="min-h-[36px] px-3 rounded-full bg-white text-[13px] font-semibold">{z} · rename or remove</button>)}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 space-y-4">
      {areas.map((area) => { const inArea = shown.filter((x) => x.section === area); return (
      <section key={area} aria-label={area}>
        <h3 className="text-[17px] font-bold tracking-tight">{area} <span className="rs-num text-[14px] font-semibold text-[#777]">· {inArea.length}</span></h3>
      <ul className="mt-2 grid gap-2 md:gap-3 grid-cols-3 md:grid-cols-5 xl:grid-cols-7" aria-label={`${area} tables`}>
        {inArea.map((t) => {
          const s = states[t.id];
          const g = groupOf(s);
          const P = PILL[g];
          const mins = minutesSince(stateSince(t, s, orders), now);
          const attn = URGENT.includes(s);
          const slow = slowIds.has(t.id);
          const waiter = t.served_by ? team.find((m) => m.user_id === t.served_by) : undefined;
          const here = guests.filter((x) => x.table_id === t.id);
          const joinedWith = tables.filter((x) => x.joined_to === t.id).map((x) => x.label);
          const who = g === 'occ' ? (here.length ? firstName(here[0].name) + (here.length > 1 ? ` +${here.length - 1}` : '') : 'Guest')
            : s === 'reserved' ? (firstName(t.reserved_name) || 'Reserved') : '';
          const dim = !!pick && !pickable?.has(t.id);
          const ring = slow ? '#B3261E' : attn ? STATE_COLOR[s] : '';
          const Icon = STATE_ICON[s];
          const click = () => (pick ? (pickable?.has(t.id) && onPicked(t)) : editing ? onEditTable(t) : onOpen(t));
          return (
            <li key={t.id} className={dim ? 'opacity-40' : ''}>
              <div className={`relative h-full rounded-[18px] bg-white ${s === 'calling' || s === 'pending' ? 'rs-calling' : ''}`}
                style={{ boxShadow: ring ? `0 0 0 2px ${ring}, 0 8px 22px ${ring}33` : '0 1px 0 rgba(0,0,0,.04), 0 6px 18px rgba(20,20,20,.06)', outline: editing ? '2px dashed #F4511E66' : undefined }}>
                <button onClick={click} aria-label={`${t.label}, ${P.word}${STEP[s] && g === 'occ' ? ', ' + STEP[s] : ''}, ${sizeOf(t)}, ${t.capacity} seats${who ? ', ' + who : ''}${waiter ? ', served by ' + memberName(waiter) : ''}`}
                  className="block w-full text-left p-2 md:p-3 rounded-[18px] min-h-[104px]">
                  <span className="flex items-start justify-between gap-2">
                    <SeatIcon seats={t.capacity} shape={shapeOf(t)} table={P.table} chair={P.chair} size={38} />
                    <span className="rounded-full px-1.5 py-0.5 text-[10.5px] md:text-[11.5px] font-semibold shrink-0" style={{ color: P.fg, background: P.bg }}>{P.word}</span>
                  </span>
                  <span className="block mt-1.5 text-[14.5px] font-bold leading-tight truncate">{t.label}</span>
                  {joinedWith.length > 0 && <span className="block text-[12.5px] text-[#666] truncate">Joined {joinedWith.join(', ')}</span>}
                  {who && <span className="block text-[12px] font-semibold text-[#222] truncate">{who}</span>}
                  {g === 'occ' && STEP[s] && (
                    <span className="flex items-start gap-1 text-[11px] font-semibold" style={{ color: slow ? '#B3261E' : attn ? STATE_COLOR[s] : '#666' }}>
                      <Icon className="w-3 h-3 shrink-0 mt-px" /><span className="leading-tight">{STEP[s]}{mins >= 1 ? ` · ${ago(mins)}` : ''}</span>
                    </span>
                  )}
                  {s === 'cleaning' && <span className="block text-[11px] text-[#666]">Needs cleaning</span>}
                  <span className="flex items-center justify-between mt-1 text-[11px] text-[#555]">
                    <span className="rs-num flex items-center gap-1"><Users className="w-3 h-3" aria-hidden />{t.capacity}</span>
                    {editing
                      ? <span className="w-6 h-6 rounded-full bg-[#F4511E] text-white flex items-center justify-center"><Pencil className="w-3 h-3" /></span>
                      : waiter ? <span title={memberName(waiter)} className="w-6 h-6 rounded-full bg-[#141414] text-white text-[10px] font-bold flex items-center justify-center">{initials(waiter)}</span> : null}
                  </span>
                </button>
                {!editing && !pick && (s === 'pending' || s === 'calling' || s === 'ready') && (
                  <div className="px-2 pb-2 md:px-3 md:pb-3">
                    {s === 'pending' && <button onClick={() => onApprove(t)} className="rs-btn w-full text-[12.5px] flex items-center justify-center gap-1 text-white" style={{ background: slow ? '#B3261E' : STATE_COLOR.pending, minHeight: 38 }}><Check className="w-4 h-4" /> Approve</button>}
                    {s === 'calling' && <button onClick={() => onAck(t)} className="rs-btn glass-brand w-full text-[12.5px]" style={{ minHeight: 38 }}>On my way</button>}
                    {s === 'ready' && <button onClick={() => onServeReady(t)} className="rs-btn glass-green w-full text-[12.5px] flex items-center justify-center gap-1" style={{ minHeight: 38 }}><CheckCircle2 className="w-4 h-4" /> Served</button>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      </section>); })}
      {editing && (
        <button onClick={onAddTables} className="w-full min-h-[96px] rounded-[22px] border-2 border-dashed border-[#F4511E]/50 text-[#B33A12] flex items-center justify-center gap-3 font-semibold bg-white/60">
          <span className="w-10 h-10 rounded-full bg-[#F4511E] text-white flex items-center justify-center"><Plus className="w-5 h-5" /></span>Add tables
        </button>
      )}
      </div>
      {shown.length === 0 && <p className="mt-6 text-center text-[15px] text-[#555] flex items-center justify-center gap-2"><Armchair className="w-4 h-4" />No tables match. <button className="underline font-semibold" onClick={() => setFilter('all')}>Show all</button></p>}
    </div>
  );
}
