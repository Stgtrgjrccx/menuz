import { useMemo, useRef, useState } from 'react';
import { Plus, ChevronUp, ChevronDown, Pencil, X, Camera, Loader2, Eye, EyeOff, Trash2 } from 'lucide-react';
import { useMenu, Cat, Dish, DishForm, dietOf } from './useMenu';
import { money } from './server';

const DIET_DOT: Record<string, string> = { veg: '#2E9B57', 'non-veg': '#B3261E', egg: '#E0A21B' };
const DIET_WORD: Record<string, string> = { veg: 'Veg', 'non-veg': 'Non-veg', egg: 'Egg' };

function Diet({ d }: { d: string }) {
  return <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#444]"><span className="w-3 h-3 rounded-[3px] border-2 flex items-center justify-center" style={{ borderColor: DIET_DOT[d] }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: DIET_DOT[d] }} /></span>{DIET_WORD[d]}</span>;
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="rs-sheet glass-sheet relative w-full md:w-[480px] max-h-[92dvh] overflow-y-auto rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-center justify-between"><h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>
  );
}
import { inputCls } from './ui';

function DishSheet({ dish, cats, defaultCat, m, onClose }: { dish: Dish | null; cats: Cat[]; defaultCat: string; m: ReturnType<typeof useMenu>; onClose: () => void }) {
  const [f, setF] = useState<DishForm>({ name: dish?.data.name || '', short_description: dish?.data.short_description || '', price: dish?.price ?? 0, category_id: dish?.category_id || defaultCat, diet: dietOf(dish?.data), spice_level: dish?.data.spice_level ?? 0, image_url: dish?.data.image_url || '' });
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [more, setMore] = useState(!!dish);
  const file = useRef<HTMLInputElement>(null);
  const ok = f.name.trim() && f.price >= 0 && f.category_id;
  return (
    <Shell title={dish ? 'Edit dish' : 'Add a dish'} onClose={onClose}>
      <div className="mt-4 flex items-center gap-4">
        <div className="w-24 h-24 rounded-2xl bg-white/70 border border-black/10 overflow-hidden flex items-center justify-center shrink-0">{f.image_url ? <img src={f.image_url} alt="" className="w-full h-full object-cover" /> : <Camera className="w-6 h-6 text-[#999]" />}</div>
        <div>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Dish photo" onChange={async (e) => { const x = e.target.files?.[0]; if (!x) return; setUp(true); const u = await m.uploadPhoto(x); setUp(false); if (u) setF((p) => ({ ...p, image_url: u })); }} />
          <button onClick={() => file.current?.click()} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-2">{up ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}{f.image_url ? 'Change photo' : 'Add photo'}</button>
          <p className="text-[12px] text-[#666] mt-1.5">JPG, PNG or WebP, up to 5 MB.</p>
        </div>
      </div>
      <label htmlFor="d-name" className="block mt-4 text-[13px] font-semibold">Dish name</label>
      <input id="d-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} />
      {more && (<>
      <label htmlFor="d-desc" className="block mt-4 text-[13px] font-semibold">Short description</label>
      <textarea id="d-desc" value={f.short_description} onChange={(e) => setF({ ...f, short_description: e.target.value })} rows={3} className="mt-1.5 w-full rounded-2xl px-4 py-3 text-[16px] bg-white/80 border border-black/10" />
      </>)}
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="d-price" className="block mt-4 text-[13px] font-semibold">Price (₹)</label>
          <input id="d-price" type="number" inputMode="decimal" min={0} value={f.price} onChange={(e) => setF({ ...f, price: Math.max(0, Number(e.target.value)) })} className={inputCls} /></div>
        <div><label htmlFor="d-cat" className="block mt-4 text-[13px] font-semibold">Category</label>
          <select id="d-cat" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })} className={inputCls}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      </div>
      <fieldset className="mt-4"><legend className="text-[13px] font-semibold">Type</legend>
        <div className="mt-1.5 flex gap-2">{(['veg', 'egg', 'non-veg'] as const).map((d) => (
          <button key={d} type="button" aria-pressed={f.diet === d} onClick={() => setF({ ...f, diet: d })} className={`flex-1 min-h-[48px] rounded-2xl border text-[14px] font-semibold flex items-center justify-center ${f.diet === d ? 'glass-lens border-[#F4511E]' : 'bg-white/60 border-black/10'}`}><Diet d={d} /></button>))}</div></fieldset>
      {more ? (<>
      <fieldset className="mt-4"><legend className="text-[13px] font-semibold">Spice level</legend>
        <div className="mt-1.5 flex gap-2">{[0, 1, 2, 3].map((n) => (
          <button key={n} type="button" aria-pressed={f.spice_level === n} onClick={() => setF({ ...f, spice_level: n })} className={`flex-1 min-h-[48px] rounded-2xl border text-[14px] font-semibold ${f.spice_level === n ? 'glass-lens border-[#F4511E] text-[#B33A12]' : 'bg-white/60 border-black/10'}`}>{['None', 'Mild', 'Medium', 'Hot'][n]}</button>))}</div></fieldset>
      </>) : <button type="button" onClick={() => setMore(true)} className="mt-4 min-h-[44px] text-[14px] font-semibold text-[#B33A12]">+ Add description and spice level</button>}
      <button disabled={!ok || busy || up} onClick={async () => { setBusy(true); const r = dish ? await m.saveDish(dish, { ...f, name: f.name.trim() }) : await m.addDish(f.category_id, { ...f, name: f.name.trim() }); setBusy(false); if (r) onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">{dish ? 'Save changes' : 'Add dish'}</button>
      {dish && (confirmDel
        ? <><button onClick={async () => { if (await m.deleteDish(dish)) onClose(); }} className="rs-btn glass-brand w-full mt-3 text-[15px]">Yes, delete this dish</button><p role="alert" className="mt-2 text-[12.5px] text-[#8C1D18]">It disappears from the menu for diners straight away. To keep it but stop it being ordered, use Sold out or Hide instead.</p></>
        : <button onClick={() => setConfirmDel(true)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E] flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Delete dish</button>)}
    </Shell>
  );
}

function CatSheet({ cat, m, onClose, onDeleted }: { cat: Cat | null; m: ReturnType<typeof useMenu>; onClose: () => void; onDeleted: () => void }) {
  const [name, setName] = useState(cat?.name || '');
  const [confirmDel, setConfirmDel] = useState(false);
  const count = cat ? m.dishes.filter((d) => d.category_id === cat.id).length : 0;
  return (
    <Shell title={cat ? 'Edit category' : 'Add a category'} onClose={onClose}>
      <label htmlFor="c-name" className="block mt-4 text-[13px] font-semibold">Category name</label>
      <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Starters" className={inputCls} />
      {cat && (() => { const i = m.cats.findIndex((c) => c.id === cat.id); return (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => m.setCatActive(cat, !cat.is_active)} className="rs-btn glass-strong text-[14px] flex items-center justify-center gap-2">{cat.is_active ? <><EyeOff className="w-4 h-4" /> Hide from diners</> : <><Eye className="w-4 h-4" /> Show to diners</>}</button>
          <div className="flex gap-2">
            <button disabled={i <= 0} onClick={() => m.swapCat(cat, m.cats[i - 1])} className="rs-btn glass-strong flex-1 text-[14px] disabled:opacity-40">Move earlier</button>
            <button disabled={i >= m.cats.length - 1} onClick={() => m.swapCat(cat, m.cats[i + 1])} className="rs-btn glass-strong flex-1 text-[14px] disabled:opacity-40">Move later</button>
          </div>
        </div>); })()}
      <button disabled={!name.trim()} onClick={async () => { const r = cat ? await m.renameCat(cat, name.trim()) : await m.addCat(name.trim()); if (r) onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">Save</button>
      {cat && (confirmDel
        ? <><button onClick={async () => { if (await m.deleteCat(cat)) { onDeleted(); onClose(); } }} className="rs-btn glass-brand w-full mt-3 text-[15px]">Yes, delete category{count ? ` and ${count} dishes` : ''}</button><p role="alert" className="mt-2 text-[12.5px] text-[#8C1D18]">{count ? `The ${count} dishes in it will be deleted too. ` : ''}To keep them, use Hide on the category instead.</p></>
        : <button onClick={() => setConfirmDel(true)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E] flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Delete category</button>)}
    </Shell>
  );
}

function Picker({ cats, cat, all, total, count, onPick, onAll, onClose }: { cats: Cat[]; cat: Cat; all: boolean; total: number; count: (c: Cat) => number; onPick: (c: Cat) => void; onAll: () => void; onClose: () => void }) {
  return (
    <Shell title="Choose a category" onClose={onClose}>
      <ul className="mt-3 divide-y divide-black/5">
        <li><button onClick={() => { onAll(); onClose(); }} aria-current={all} className={`w-full min-h-[52px] flex items-center gap-3 text-left ${all ? 'text-[#B33A12] font-bold' : 'font-semibold'}`}>
          <span className="flex-1 min-w-0 text-[16px]">All</span><span className="rs-num text-[14px] text-[#777] shrink-0">{total}</span></button></li>
        {cats.map((c) => (
          <li key={c.id}><button onClick={() => { onPick(c); onClose(); }} aria-current={!all && c.id === cat.id} className={`w-full min-h-[52px] flex items-center gap-3 text-left ${!all && c.id === cat.id ? 'text-[#B33A12] font-bold' : 'font-semibold'}`}>
            <span className="flex-1 min-w-0 text-[16px] break-words">{c.name}{!c.is_active && ' (hidden)'}</span><span className="rs-num text-[14px] text-[#777] shrink-0">{count(c)}</span></button></li>
        ))}
      </ul>
    </Shell>
  );
}

function PriceEdit({ d, onSave }: { d: Dish; onSave: (n: number) => void }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(String(d.price));
  if (!edit) return <button onClick={() => { setV(String(d.price)); setEdit(true); }} aria-label={`Change price of ${d.data.name}`} className="rs-num text-[17px] font-bold min-h-[40px] pr-2 underline decoration-dotted decoration-black/30 underline-offset-4">{money(d.price)}</button>;
  const done = () => { const n = Number(v); if (Number.isFinite(n) && n >= 0 && n !== d.price) onSave(n); setEdit(false); };
  return <input autoFocus type="number" inputMode="decimal" min={0} value={v} aria-label="New price" onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && done()} className="rs-num w-24 h-10 rounded-xl px-3 text-[16px] font-bold bg-white border border-[#F4511E]" />;
}

export function MenuScreen({ slug }: { slug: string }) {
  const m = useMenu(slug);
  const [catId, setCatId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(true); // the menu opens on "All"
  const [dishSheet, setDishSheet] = useState<Dish | 'new' | null>(null);
  const [catSheet, setCatSheet] = useState<Cat | 'new' | null>(null);
  const [picker, setPicker] = useState(false);
  const cats = m.cats;
  const cat = cats.find((c) => c.id === catId) || cats[0] || null;
  const list = useMemo(() => {
    if (!cat) return [];
    if (showAll) return cats.flatMap((c) => m.dishes.filter((d) => d.category_id === c.id)); // every dish, grouped in category order
    return m.dishes.filter((d) => d.category_id === cat.id);
  }, [m.dishes, cat, cats, showAll]);
  const pickCat = (c: Cat) => { setCatId(c.id); setShowAll(false); };
  const count = (c: Cat) => m.dishes.filter((d) => d.category_id === c.id).length;

  if (m.loading) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  return (
    <div className="min-w-0">
      <div className="mt-2">
        <h2 className="text-[22px] font-bold tracking-tight">Menu</h2>
        <p className="text-[14px] text-[#555] mt-1">Changes reach diners straight away.</p>
      </div>
      {m.error && <p role="alert" className="mt-3 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">{m.error}</p>}

      {!cat && <div className="glass rounded-[26px] p-8 text-center mt-4"><h3 className="text-[18px] font-bold">No menu yet</h3><p className="mt-2 text-[15px] text-[#555]">Add your first category, like Starters or Mains.</p>
        <button onClick={() => setCatSheet('new')} className="rs-btn glass-brand px-6 mt-4 text-[16px]">Add a category</button></div>}

      {cat && (
        <>
          {/* phone: one picker. tablet/laptop: wrapped chips */}
          <button onClick={() => setPicker(true)} aria-haspopup="dialog" className="md:hidden mt-4 w-full min-h-[56px] glass-strong rounded-2xl px-4 flex items-center gap-3 text-left">
            <span className="flex-1 min-w-0"><span className="block text-[12px] font-semibold text-[#777]">Category</span><span className="block text-[17px] font-bold break-words leading-snug">{showAll ? 'All' : cat.name}</span></span>
            <span className="rs-num text-[14px] text-[#777]">{list.length}</span><ChevronDown className="w-5 h-5 shrink-0" /></button>
          <div className="hidden md:flex flex-wrap gap-2 mt-4" role="tablist" aria-label="Categories">
            <button role="tab" aria-selected={showAll} onClick={() => setShowAll(true)} className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold ${showAll ? 'glass-brand' : 'glass'}`}>All</button>
            {cats.map((c) => <button key={c.id} role="tab" aria-selected={!showAll && cat.id === c.id} onClick={() => pickCat(c)} className={`min-h-[44px] px-4 rounded-full text-[14px] font-semibold ${!showAll && cat.id === c.id ? 'glass-brand' : 'glass'} ${c.is_active ? '' : 'opacity-60'}`}>{c.name}{!c.is_active && ' (hidden)'}</button>)}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <button onClick={() => setDishSheet('new')} className="rs-btn glass-brand text-[14px] flex items-center justify-center gap-1.5 col-span-3 md:col-span-1"><Plus className="w-4 h-4" /> Add dish</button>
            {!showAll && <button onClick={() => setCatSheet(cat)} className="rs-btn glass-strong text-[14px] flex items-center justify-center gap-1.5 col-span-2 md:col-span-1"><Pencil className="w-4 h-4" /> Edit category</button>}
            <button onClick={() => setCatSheet('new')} className={`rs-btn glass-strong text-[14px] flex items-center justify-center gap-1.5 ${showAll ? 'col-span-3 md:col-span-1' : ''}`}><Plus className="w-4 h-4" /><span className="md:hidden">New</span><span className="hidden md:inline">New category</span></button>
          </div>

          {!list.length && <div className="glass rounded-[26px] p-8 text-center mt-4"><h3 className="text-[18px] font-bold">{showAll ? 'No dishes yet' : `No dishes in ${cat.name}`}</h3><p className="mt-2 text-[15px] text-[#555]">Tap “Add dish” to create the first one.</p></div>}

          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {list.map((d, i) => {
              const hidden = !!d.data.hidden; const out = !d.is_available;
              return (
                <li key={d.id} className={`glass rounded-[24px] p-3 ${hidden ? 'opacity-70' : ''}`}>
                  <div className="flex gap-3 items-start">
                    <button onClick={() => setDishSheet(d)} aria-label={`Edit ${d.data.name}`} className="w-[72px] h-[72px] rounded-2xl bg-white/70 overflow-hidden shrink-0 flex items-center justify-center">{d.data.image_url ? <img src={d.data.image_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <Camera className="w-5 h-5 text-[#aaa]" />}</button>
                    <div className="min-w-0 flex-1">
                      <button onClick={() => setDishSheet(d)} className="block w-full text-left text-[16px] font-semibold leading-snug break-words line-clamp-2">{d.data.name}</button>
                      <div className="flex items-center gap-3 mt-0.5"><PriceEdit d={d} onSave={(n) => m.saveDish(d, { name: d.data.name, short_description: d.data.short_description || '', price: n, category_id: d.category_id, diet: dietOf(d.data), spice_level: d.data.spice_level ?? 0, image_url: d.data.image_url || '' })} /><Diet d={dietOf(d.data)} /></div>
                      {showAll && <p className="text-[12.5px] text-[#777] mt-0.5 truncate">{cats.find((c) => c.id === d.category_id)?.name}</p>}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                    <button aria-pressed={out} onClick={() => m.setSoldOut(d, !out)} className={`min-h-[44px] rounded-full text-[14px] font-semibold ${out ? 'bg-[#141414] text-white' : 'glass-strong'}`}>{out ? 'Sold out' : 'Available'}</button>
                    <button aria-pressed={hidden} onClick={() => m.setHidden(d, !hidden)} className={`min-h-[44px] rounded-full text-[14px] font-semibold ${hidden ? 'bg-[#141414] text-white' : 'glass-strong'}`}>{hidden ? 'Hidden' : 'Shown'}</button>
                    {showAll ? <span className="w-2" /> : <span className="flex">
                      <button disabled={i === 0} onClick={() => m.swapDish(d, list[i - 1])} aria-label={`Move ${d.data.name} up`} className="w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-30"><ChevronUp className="w-5 h-5" /></button>
                      <button disabled={i === list.length - 1} onClick={() => m.swapDish(d, list[i + 1])} aria-label={`Move ${d.data.name} down`} className="w-11 h-11 rounded-full flex items-center justify-center disabled:opacity-30"><ChevronDown className="w-5 h-5" /></button>
                    </span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {picker && cat && <Picker cats={cats} cat={cat} all={showAll} total={m.dishes.length} count={count} onPick={pickCat} onAll={() => setShowAll(true)} onClose={() => setPicker(false)} />}
      {dishSheet && cat && <DishSheet dish={dishSheet === 'new' ? null : dishSheet} cats={cats} defaultCat={cat.id} m={m} onClose={() => setDishSheet(null)} />}
      {catSheet && <CatSheet cat={catSheet === 'new' ? null : catSheet} m={m} onClose={() => setCatSheet(null)} onDeleted={() => { setCatId(null); setShowAll(true); }} />}
    </div>
  );
}
