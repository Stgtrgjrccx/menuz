import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Plus, Printer, QrCode, Copy, Check, ExternalLink, RefreshCw, Trash2, X, Minus, Nfc } from 'lucide-react';
import type { DiningTable, TableShape } from './server';
import { SHAPES, SIZES, autoSize } from './tableLook';
import { SeatIcon } from './TableGrid';

export const CUSTOMER_URL: string = ((import.meta as any).env?.VITE_CUSTOMER_URL as string) || 'https://menuz-8bha.onrender.com';
const linkFor = (slug: string, t: DiningTable) => `${CUSTOMER_URL}/#/r/${slug}/menu?t=${t.token}`;

function useQr(text: string, size = 480) {
  const [src, setSrc] = useState('');
  useEffect(() => { let on = true; QRCode.toDataURL(text, { margin: 1, width: size, color: { dark: '#141414', light: '#ffffff' } }).then((u) => on && setSrc(u)).catch(() => {}); return () => { on = false; }; }, [text, size]);
  return src;
}

export type Draft = { label: string; section: string; capacity: number; shape?: TableShape; size?: 'auto' | 'Small' | 'Medium' | 'Large' };

export function EditSheet({ title, initial, zones, onSave, onClose }: { title: string; initial: Draft; zones: string[]; onSave: (d: Draft) => Promise<boolean>; onClose: () => void }) {
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const ok = d.label.trim().length > 0 && d.section.trim().length > 0;
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="rs-sheet glass-sheet relative w-full md:w-[440px] rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-center justify-between"><h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
        <label className="block mt-4 text-[13px] font-semibold" htmlFor="tb-label">Table name</label>
        <input id="tb-label" value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder="Table 7" className="mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />
        <label className="block mt-4 text-[13px] font-semibold" htmlFor="tb-zone">Zone</label>
        <input id="tb-zone" list="tb-zones" value={d.section} onChange={(e) => setD({ ...d, section: e.target.value })} placeholder="Indoor Dining" className="mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />
        <datalist id="tb-zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13px] font-semibold">Seats</span>
          <div className="flex items-center gap-3">
            <button aria-label="Fewer seats" onClick={() => setD({ ...d, capacity: Math.max(1, d.capacity - 1) })} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Minus className="w-4 h-4" /></button>
            <span className="rs-num text-[20px] font-bold w-8 text-center">{d.capacity}</span>
            <button aria-label="More seats" onClick={() => setD({ ...d, capacity: Math.min(12, d.capacity + 1) })} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Plus className="w-4 h-4" /></button>
          </div>
        </div>
        <StylePickers d={d} setD={setD} />
        <button disabled={!ok || busy} onClick={async () => { setBusy(true); const r = await onSave({ ...d, label: d.label.trim(), section: d.section.trim() }); setBusy(false); if (r) onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">Save table</button>
      </div>
    </div>
  );
}


/** Size and shape pickers, with a live picture of the table. */
function StylePickers({ d, setD }: { d: { capacity: number; shape?: TableShape; size?: Draft['size'] }; setD: (x: any) => void }) {
  const shape = d.shape || 'square';
  const size = d.size || 'auto';
  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <div className="w-[76px] h-[76px] rounded-2xl bg-white/80 border border-black/10 flex items-center justify-center shrink-0"><SeatIcon seats={d.capacity} shape={shape} table="#CBE8D5" chair="#9FD0B1" size={64} /></div>
        <p className="text-[13px] text-[#555]">This is how the table looks on the Tables screen. One chair for each seat.</p>
      </div>
      <p className="mt-4 text-[13px] font-semibold" id="tb-size-l">Size <span className="font-normal text-[#666]">· Auto: {autoSize(d.capacity)} for {d.capacity} seats</span></p>
      <div role="radiogroup" aria-labelledby="tb-size-l" className="mt-1.5 grid grid-cols-4 gap-2">
        {SIZES.map((o) => <button key={o.key} role="radio" aria-checked={size === o.key} onClick={() => setD({ ...d, size: o.key })} className={`min-h-[44px] rounded-2xl text-[14px] font-semibold ${size === o.key ? 'glass-brand' : 'glass'}`}>{o.label}</button>)}
      </div>
      <p className="mt-4 text-[13px] font-semibold" id="tb-shape-l">Shape</p>
      <div role="radiogroup" aria-labelledby="tb-shape-l" className="mt-1.5 grid grid-cols-4 gap-2">
        {SHAPES.map((o) => <button key={o.key} role="radio" aria-checked={shape === o.key} onClick={() => setD({ ...d, shape: o.key })} className={`min-h-[44px] rounded-2xl text-[14px] font-semibold ${shape === o.key ? 'glass-brand' : 'glass'}`}>{o.label}</button>)}
      </div>
    </>
  );
}

/** Add one table or several at once. They are named Table 7, Table 8 and so on. */
export function AddTablesSheet({ zones, startAt, onSave, onClose }: { zones: string[]; startAt: number; onSave: (count: number, d: Draft) => Promise<boolean>; onClose: () => void }) {
  const [count, setCount] = useState(1);
  const [d, setD] = useState<Draft>({ label: '', section: zones[0] || 'Indoor Dining', capacity: 4, shape: 'square', size: 'auto' });
  const [busy, setBusy] = useState(false);
  const ok = d.section.trim().length > 0;
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Add tables" className="rs-sheet glass-sheet relative w-full md:w-[440px] max-h-[92dvh] overflow-y-auto rs-scroll rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-center justify-between"><h2 className="text-[22px] font-bold tracking-tight">Add tables</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13px] font-semibold">How many tables <span className="font-normal text-[#666]">· Table {startAt}{count > 1 ? ` to Table ${startAt + count - 1}` : ''}</span></span>
          <div className="flex items-center gap-3">
            <button aria-label="Fewer tables" onClick={() => setCount(Math.max(1, count - 1))} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Minus className="w-4 h-4" /></button>
            <span className="rs-num text-[20px] font-bold w-8 text-center">{count}</span>
            <button aria-label="More tables" onClick={() => setCount(Math.min(30, count + 1))} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Plus className="w-4 h-4" /></button>
          </div>
        </div>
        <label className="block mt-4 text-[13px] font-semibold" htmlFor="tb-zone2">Area</label>
        <input id="tb-zone2" list="tb-zones2" value={d.section} onChange={(e) => setD({ ...d, section: e.target.value })} placeholder="Indoor Dining" className="mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />
        <datalist id="tb-zones2">{zones.map((z) => <option key={z} value={z} />)}</datalist>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[13px] font-semibold">Seats at each table</span>
          <div className="flex items-center gap-3">
            <button aria-label="Fewer seats" onClick={() => setD({ ...d, capacity: Math.max(1, d.capacity - 1) })} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Minus className="w-4 h-4" /></button>
            <span className="rs-num text-[20px] font-bold w-8 text-center">{d.capacity}</span>
            <button aria-label="More seats" onClick={() => setD({ ...d, capacity: Math.min(12, d.capacity + 1) })} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Plus className="w-4 h-4" /></button>
          </div>
        </div>
        <StylePickers d={d} setD={setD} />
        <button disabled={!ok || busy} onClick={async () => { setBusy(true); const r = await onSave(count, { ...d, section: d.section.trim() }); setBusy(false); if (r) onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">{count > 1 ? `Add ${count} tables` : 'Add table'}</button>
      </div>
    </div>
  );
}

/** Print every table's QR card. */
export function PrintSheet({ slug, name, tables, onClose }: { slug: string; name: string; tables: DiningTable[]; onClose: () => void }) {
  return (
    <div data-mz-overlay className="rs-print fixed inset-0 z-[70] bg-white overflow-y-auto p-6">
      <div className="rs-noprint flex items-center justify-between max-w-[900px] mx-auto mb-4">
        <h2 className="text-[20px] font-bold">Print QR cards ({tables.length})</h2>
        <div className="flex gap-2"><button onClick={() => window.print()} className="rs-btn glass-brand px-5 text-[15px] flex items-center gap-2"><Printer className="w-4 h-4" /> Print</button>
          <button onClick={onClose} className="rs-btn glass-strong px-5 text-[15px]">Close</button></div>
      </div>
      <div className="max-w-[900px] mx-auto grid grid-cols-2 gap-4">{tables.map((t) => <PrintCard key={t.id} slug={slug} name={name} t={t} />)}</div>
    </div>
  );
}

export function CodeSheet({ slug, name, t, onClose, onRotate, onDelete, onEdit }: { slug: string; name: string; t: DiningTable; onClose: () => void; onRotate: () => Promise<string | null>; onDelete: () => Promise<boolean>; onEdit: () => void }) {
  const link = linkFor(slug, t);
  const qr = useQr(link);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<'rotate' | 'delete' | null>(null);
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={`${t.label} code`} className="rs-sheet glass-sheet relative w-full md:w-[460px] max-h-[92dvh] overflow-y-auto rs-scroll rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-start justify-between">
          <div><h2 className="text-[24px] font-bold tracking-tight leading-none">{t.label}</h2><p className="mt-1.5 text-[14px] text-[#555]">{t.section} · {t.capacity} seats</p></div>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 -mt-1 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
        <div className="mt-5 mx-auto w-[220px] h-[220px] rounded-[24px] bg-white p-2 shadow-[0_10px_30px_rgba(20,20,20,.12)]">{qr ? <img src={qr} alt={`QR code for ${t.label}`} className="w-full h-full" /> : null}</div>
        <p className="mt-3 text-center text-[13px] text-[#555]">Guests scan this at the table. Never share it online: anyone with it can order as this table.</p>
        <div className="mt-4 glass rounded-2xl p-3 flex items-center gap-2">
          <span className="text-[12px] text-[#444] break-all flex-1 select-all">{link}</span>
          <button onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); }} aria-label="Copy link" className="w-11 h-11 rounded-full glass-strong flex items-center justify-center shrink-0">{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}</button>
        </div>
        <p className="mt-2 text-[12px] text-[#555] flex items-center gap-1.5"><Nfc className="w-3.5 h-3.5" /> For an NFC tag, write this same link onto the tag.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <a href={link} target="_blank" rel="noreferrer" className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2"><ExternalLink className="w-4 h-4" /> Open as guest</a>
          <button onClick={onEdit} className="rs-btn glass-strong text-[15px]">Edit table</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {confirm === 'rotate'
            ? <button onClick={async () => { await onRotate(); setConfirm(null); }} className="rs-btn glass-brand text-[14px]">Yes, replace code</button>
            : <button onClick={() => setConfirm('rotate')} className="rs-btn glass text-[14px] flex items-center justify-center gap-2"><RefreshCw className="w-4 h-4" /> Replace code</button>}
          {confirm === 'delete'
            ? <button onClick={async () => { if (await onDelete()) onClose(); }} className="rs-btn glass-brand text-[14px]">Yes, delete table</button>
            : <button onClick={() => setConfirm('delete')} className="rs-btn glass text-[14px] flex items-center justify-center gap-2 text-[#B3261E]"><Trash2 className="w-4 h-4" /> Delete</button>}
        </div>
        {confirm === 'rotate' && <p role="alert" className="mt-2 text-[12.5px] text-[#8C1D18]">The current QR card and NFC tag for {t.label} will stop working. Print the new one after.</p>}
        {confirm === 'delete' && <p role="alert" className="mt-2 text-[12.5px] text-[#8C1D18]">{t.label} and its code will be removed. Its past orders stay in your history.</p>}
        <p className="sr-only">{name}</p>
      </div>
    </div>
  );
}

function PrintCard({ slug, name, t }: { slug: string; name: string; t: DiningTable }) {
  const qr = useQr(linkFor(slug, t), 640);
  return (
    <div style={{ breakInside: 'avoid', border: '1.5px solid #141414', borderRadius: 18, padding: 18, textAlign: 'center' }}>
      <div style={{ fontSize: 15, fontWeight: 700 }}>{name}</div>
      {qr && <img src={qr} alt="" style={{ width: 210, height: 210, margin: '10px auto' }} />}
      <div style={{ fontSize: 22, fontWeight: 800 }}>{t.label}</div>
      <div style={{ fontSize: 13, marginTop: 4 }}>Scan to see the menu and order</div>
    </div>
  );
}

export function TablesScreen({ slug, name, tables, actions, onZone }: {
  onZone?: (zone: string) => void;
  slug: string; name: string; tables: DiningTable[];
  actions: { addTable: (d: Draft) => Promise<boolean>; saveTable: (id: string, d: Draft) => Promise<boolean>; deleteTable: (id: string) => Promise<boolean>; rotateCode: (id: string) => Promise<string | null> };
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<DiningTable | null>(null);
  const [codeId, setCodeId] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const zones = useMemo(() => [...new Set(tables.map((t) => t.section))], [tables]);
  const grouped = useMemo(() => zones.map((z) => [z, tables.filter((t) => t.section === z)] as const), [zones, tables]);
  const codeTable = tables.find((t) => t.id === codeId) || null;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mt-2">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight">Tables & codes</h2>
          <p className="text-[14px] text-[#555] mt-1">Each table has its own secret QR and NFC code. Print them and place them on the tables.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button onClick={() => setPrinting(true)} disabled={!tables.length} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-2"><Printer className="w-4 h-4" /><span className="hidden sm:inline">Print QR cards</span></button>
          <button onClick={() => setAdding(true)} className="rs-btn glass-brand px-4 text-[14px] flex items-center gap-2"><Plus className="w-4 h-4" /> Add table</button>
        </div>
      </div>

      {!tables.length && <div className="glass rounded-[26px] p-8 text-center mt-6"><h3 className="text-[18px] font-bold">No tables yet</h3><p className="mt-2 text-[15px] text-[#555]">Add your first table to get its QR code.</p></div>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {grouped.map(([zone, list]) => (
          <section key={zone} aria-label={zone} className="glass rounded-[28px] p-4">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              <h3 className="text-[16px] font-bold">{zone}</h3>
              {onZone && <button onClick={() => onZone(zone)} aria-label={`Rename or remove ${zone}`} className="min-h-[36px] px-3 rounded-full glass-strong text-[12px] font-semibold">Edit zone</button>}
            </div>
            <ul className="divide-y divide-black/5">
              {list.map((t) => (
                <li key={t.id}>
                  <button onClick={() => setCodeId(t.id)} className="w-full flex items-center gap-3 py-3 px-1 text-left min-h-[56px] rounded-xl hover:bg-white/40">
                    <span className="w-11 h-11 rounded-2xl glass-strong flex items-center justify-center shrink-0"><QrCode className="w-5 h-5" /></span>
                    <span className="flex-1 min-w-0"><span className="block text-[16px] font-semibold truncate">{t.label}</span><span className="block text-[13px] text-[#666]">{t.capacity} seats</span></span>
                    <span className="text-[13px] font-semibold text-[#B33A12]">QR & link</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {adding && <EditSheet title="Add a table" initial={{ label: `Table ${tables.length + 1}`, section: zones[0] || 'Indoor Dining', capacity: 4 }} zones={zones} onSave={actions.addTable} onClose={() => setAdding(false)} />}
      {editing && <EditSheet title={`Edit ${editing.label}`} initial={{ label: editing.label, section: editing.section, capacity: editing.capacity }} zones={zones} onSave={(d) => actions.saveTable(editing.id, d)} onClose={() => setEditing(null)} />}
      {codeTable && !editing && <CodeSheet slug={slug} name={name} t={codeTable} onClose={() => setCodeId(null)} onRotate={() => actions.rotateCode(codeTable.id)} onDelete={() => actions.deleteTable(codeTable.id)} onEdit={() => setEditing(codeTable)} />}

      {printing && (
        <div data-mz-overlay className="rs-print fixed inset-0 z-[70] bg-white overflow-y-auto p-6">
          <div className="rs-noprint flex items-center justify-between max-w-[900px] mx-auto mb-4">
            <h2 className="text-[20px] font-bold">Print QR cards ({tables.length})</h2>
            <div className="flex gap-2"><button onClick={() => window.print()} className="rs-btn glass-brand px-5 text-[15px] flex items-center gap-2"><Printer className="w-4 h-4" /> Print</button>
              <button onClick={() => setPrinting(false)} className="rs-btn glass-strong px-5 text-[15px]">Close</button></div>
          </div>
          <div className="max-w-[900px] mx-auto grid grid-cols-2 gap-4">{tables.map((t) => <PrintCard key={t.id} slug={slug} name={name} t={t} />)}</div>
        </div>
      )}
    </div>
  );
}
