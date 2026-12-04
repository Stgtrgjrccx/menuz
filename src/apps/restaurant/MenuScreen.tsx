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
const inputCls = 'mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10';

function DishSheet({ dish, cats, defaultCat, m, onClose }: { dish: Dish | null; cats: Cat[]; defaultCat: string; m: ReturnType<typeof useMenu>; onClose: () => void }) {
  const [f, setF] = useState<DishForm>({ name: dish?.data.name || '', short_description: dish?.data.short_description || '', price: dish?.price ?? 0, category_id: dish?.category_id || defaultCat, diet: dietOf(dish?.data), spice_level: dish?.data.spice_level ?? 0, image_url: dish?.data.image_url || '' });
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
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
      <label htmlFor="d-desc" className="block mt-4 text-[13px] font-semibold">Short description</label>
      <textarea id="d-desc" value={f.short_description} onChange={(e) => setF({ ...f, short_description: e.target.value })} rows={3} className="mt-1.5 w-full rounded-2xl px-4 py-3 text-[16px] bg-white/80 border border-black/10" />
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="d-price" className="block mt-4 text-[13px] font-semibold">Price (₹)</label>
          <input id="d-price" type="number" inputMode="decimal" min={0} value={f.price} onChange={(e) => setF({ ...f, price: Math.max(0, Number(e.target.value)) })} className={inputCls} /></div>
        <div><label htmlFor="d-cat" className="block mt-4 text-[13px] font-semibold">Category</label>
          <select id="d-cat" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })} className={inputCls}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      </div>
      <fieldset className="mt-4"><legend className="text-[13px] font-semibold">Type</legend>
        <div className="mt-1.5 flex gap-2">{(['veg', 'egg', 'non-veg'] as const).map((d) => (
          <button key={d} type="button" aria-pressed={f.diet === d} onClick={() => setF({ ...f, diet: d })} className={`flex-1 min-h-[48px] rounded-2xl border text-[14px] font-semibold flex items-center justify-center ${f.diet === d ? 'glass-lens border-[#F4511E]' : 'bg-white/60 border-black/10'}`}><Diet d={d} /></button>))}</div></fieldset>
      <fieldset className="mt-4"><legend className="text-[13px] font-semibold">Spice level</legend>
        <div className="mt-1.5 flex gap-2">{[0, 1, 2, 3].map((n) => (
          <button key={n} type="button" aria-pressed={f.spice_level === n} onClick={() => setF({ ...f, spice_level: n })} className={`flex-1 min-h-[48px] rounded-2xl border text-[14px] font-semibold ${f.spice_level === n ? 'glass-lens border-[#F4511E] text-[#B33A12]' : 'bg-white/60 border-black/10'}`}>{['None', 'Mild', 'Medium', 'Hot'][n]}</button>))}</div></fieldset>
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

export function MenuScreen({ slug }: { slug: string }) {
  const m = useMenu(slug);
  const [catId, setCatId] = useState<string | null>(null);
  const [dishSheet, setDishSheet] = useState<Dish | 'new' | null>(null);
  const [catSheet, setCatSheet] = useState<Cat | 'new' | null>(null);
  const cats = m.cats;
  const cat = cats.find((c) => c.id === catId) || cats[0] || null;
  const list = useMemo(() => (cat ? m.dishes.filter((d) => d.category_id === cat.id) : []), [m.dishes, cat]);
  const ci = cat ? cats.findIndex((c) => c.id === cat.id) : -1;

  if (m.loading) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  return (
    <div>
      <div className="mt-2">
        <h2 className="text-[22px] font-bold tracking-tight">Menu</h2>
        <p className="text-[14px] text-[#555] mt-1">Changes go live for diners straight away. Use <b>Sold out</b> or <b>Hide</b> if you only want to pause a dish.</p>
      </div>
      {m.error && <p role="alert" className="mt-3 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">{m.error}</p>}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 md:mx-0 md:px-0" role="tablist" aria-label="Categories">
        {cats.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat?.id === c.id} onClick={() => setCatId(c.id)} className={`shrink-0 min-h-[44px] px-4 rounded-full text-[14px] font-semibold ${cat?.id === c.id ? 'glass-brand' : 'glass'} ${c.is_active ? '' : 'opacity-60'}`}>{c.name}{!c.is_active && ' (hidden)'}</button>
        ))}
        <button onClick={() => setCatSheet('new')} className="shrink-0 min-h-[44px] px-4 rounded-full glass-strong text-[14px] font-semibold flex items-center gap-1.5"><Plus className="w-4 h-4" /> Category</button>
      </div>

      {!cat && <div className="glass rounded-[26px] p-8 text-center mt-4"><h3 className="text-[18px] font-bold">No menu yet</h3><p className="mt-2 text-[15px] text-[#555]">Add your first category, like Starters or Mains.</p></div>}

      {cat && (
        <div className="mt-2">
          <div className="flex items-center gap-2">
            <button onClick={() => setCatSheet(cat)} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-2"><Pencil className="w-4 h-4" /> Edit {cat.name.length > 14 ? 'category' : cat.name}</button>
            <button onClick={() => setDishSheet('new')} className="rs-btn glass-brand px-4 text-[14px] flex items-center gap-2 ml-auto"><Plus className="w-4 h-4" /> Add dish</button>
          </div>

          {!list.length && <div className="glass rounded-[26px] p-8 text-center mt-4"><h3 className="text-[18px] font-bold">No dishes in {cat.name}</h3><p className="mt-2 text-[15px] text-[#555]">Tap “Add dish” to create the first one.</p></div>}

          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {list.map((d, i) => {
              const hidden = !!d.data.hidden; const out = !d.is_available;
              return (
                <li key={d.id} className={`glass rounded-[24px] p-3 flex gap-3 ${hidden ? 'opacity-60' : ''}`}>
                  <button onClick={() => setDishSheet(d)} aria-label={`Edit ${d.data.name}`} className="w-20 h-20 rounded-2xl bg-white/70 overflow-hidden shrink-0 flex items-center justify-center">{d.data.image_url ? <img src={d.data.image_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <Camera className="w-5 h-5 text-[#aaa]" />}</button>
                  <div className="min-w-0 flex-1">
                    <button onClick={() => setDishSheet(d)} className="text-left w-full"><span className="block text-[16px] font-semibold leading-snug truncate">{d.data.name}</span>
                      <span className="flex items-center gap-2 mt-0.5"><span className="rs-num text-[15px] font-bold">{money(d.price)}</span><Diet d={dietOf(d.data)} /></span></button>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button aria-pressed={out} onClick={() => m.setSoldOut(d, !out)} className={`min-h-[40px] px-3 rounded-full text-[13px] font-semibold ${out ? 'bg-[#141414] text-white' : 'glass-strong'}`}>{out ? 'Sold out' : 'Available'}</button>
                      <button aria-pressed={hidden} onClick={() => m.setHidden(d, !hidden)} className={`min-h-[40px] px-3 rounded-full text-[13px] font-semibold ${hidden ? 'bg-[#141414] text-white' : 'glass-strong'}`}>{hidden ? 'Hidden' : 'Shown'}</button>
                      <span className="ml-auto flex">
                        <button disabled={i === 0} onClick={() => m.swapDish(d, list[i - 1])} aria-label={`Move ${d.data.name} up`} className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-30"><ChevronUp className="w-5 h-5" /></button>
                        <button disabled={i === list.length - 1} onClick={() => m.swapDish(d, list[i + 1])} aria-label={`Move ${d.data.name} down`} className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-30"><ChevronDown className="w-5 h-5" /></button>
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {dishSheet && cat && <DishSheet dish={dishSheet === 'new' ? null : dishSheet} cats={cats} defaultCat={cat.id} m={m} onClose={() => setDishSheet(null)} />}
      {catSheet && <CatSheet cat={catSheet === 'new' ? null : catSheet} m={m} onClose={() => setCatSheet(null)} onDeleted={() => setCatId(null)} />}
    </div>
  );
}
