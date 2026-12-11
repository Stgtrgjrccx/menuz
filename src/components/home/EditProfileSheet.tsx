import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { ProfileExtras, fileToAvatar } from '../../utils/profileExtras';
import { usePullDownClose } from '../../hooks/usePullDownClose';
import { loadMyContact, saveMyContact } from '../../utils/dinerProfile';
import { ContactFields, ContactValue, emptyContact, toExtra } from './ContactFields';

const C = { grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', line: 'rgba(20,20,20,0.12)' };
const DIETS = ['Vegetarian', 'Eggetarian', 'Non-veg', 'Vegan', 'Jain'];
const CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Italian', 'Japanese', 'Thai', 'Continental', 'Street food', 'Cafe & bakery', 'Desserts'];

export const EditProfileSheet: React.FC<{ initial: ProfileExtras; name: string; onClose: () => void; onSave: (e: ProfileExtras) => void }> = ({ initial, name, onClose, onSave }) => {
  const [e, setE] = useState<ProfileExtras>(initial);
  const file = useRef<HTMLInputElement>(null);
  const [contact, setContact] = useState<ContactValue>(emptyContact);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { loadMyContact().then((c) => { if (c) setContact({ phone: c.phone ? c.phone.replace(/^91/, '') : '', day: c.birth_day ? String(c.birth_day) : '', month: c.birth_month ? String(c.birth_month) : '' }); }); }, []);
  const save = async () => {
    setSaving(true); setErr('');
    const bad = await saveMyContact(toExtra(contact));
    setSaving(false);
    if (bad) { setErr(bad); return; }
    onSave(e);
  };
  const pull = usePullDownClose(onClose);
  const set = (patch: Partial<ProfileExtras>) => setE((p) => ({ ...p, ...patch }));
  const toggleCuisine = (c: string) => set({ cuisines: (e.cuisines || []).includes(c) ? (e.cuisines || []).filter((x) => x !== c) : [...(e.cuisines || []), c] });

  const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button type="button" onClick={onClick} aria-pressed={on} className={`${on ? 'glass-dark' : 'glass'} h-10 px-3.5 rounded-full text-[14px] font-semibold flex items-center gap-1.5 cursor-pointer`} style={on ? undefined : { color: '#2A2A2A' }}>
      {on && <Check className="w-4 h-4" strokeWidth={3} />}{children}
    </button>
  );
  const field = 'w-full rounded-xl px-3.5 py-3 text-[16px] border bg-white outline-none focus:border-[#2D4A3E]';

  return (
    <div className="fixed inset-0 z-[75] glass-scrim flex items-end justify-center" onClick={onClose} role="dialog" aria-label="Edit profile">
      <div className="glass-sheet w-full max-w-xl rounded-t-[28px] flex flex-col" style={{ maxHeight: '92dvh', ...pull.sheetStyle }} onClick={(ev) => ev.stopPropagation()}>
        <div className="pt-2.5 flex flex-col items-center" aria-hidden>
          <span className="w-10 h-1.5 rounded-full" style={{ background: 'rgba(20,20,20,0.22)' }} />
          <span className="text-[11px] mt-1" style={{ color: C.grey }}>Pull down to close</span>
        </div>
        <div className="flex items-center justify-between px-5 pt-2 pb-3">
          <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>EDIT PROFILE</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="glass w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div {...pull.scrollProps} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 space-y-5 pb-4" style={{ WebkitOverflowScrolling: 'touch' }}>
          <div className="flex flex-col items-center gap-2">
            <button type="button" onClick={() => file.current?.click()} aria-label="Change profile picture" className="relative w-28 h-28 rounded-full overflow-hidden flex items-center justify-center text-white cursor-pointer" style={{ background: C.green, fontFamily: "'Anton', Impact, sans-serif", fontSize: 48 }}>
              {e.avatar ? <img src={e.avatar} alt="" className="w-full h-full object-cover" /> : name.trim().charAt(0).toUpperCase()}
              <span className="absolute bottom-0 inset-x-0 h-9 flex items-center justify-center" style={{ background: 'rgba(20,20,20,0.55)' }}><Camera className="w-5 h-5" /></span>
            </button>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) { const a = await fileToAvatar(f); if (a) set({ avatar: a }); } }} data-testid="avatar-input" />
            <div className="flex gap-4 text-[14px] font-semibold">
              <button type="button" onClick={() => file.current?.click()} style={{ color: C.orange }}>Change photo</button>
              {e.avatar && <button type="button" onClick={() => set({ avatar: undefined })} style={{ color: C.grey }}>Remove</button>}
            </div>
          </div>

          <label className="block"><span className="text-[15px] font-semibold">About you</span>
            <textarea value={e.bio || ''} onChange={(ev) => set({ bio: ev.target.value.slice(0, 80) })} rows={2} placeholder="A line about your food taste" className={`${field} mt-1.5`} style={{ borderColor: C.line }} />
            <span className="block text-right text-[12px]" style={{ color: C.grey }}>{(e.bio || '').length}/80</span>
          </label>

          <div className="space-y-2"><p className="text-[15px] font-semibold">Mobile and birthday</p><ContactFields value={contact} onChange={setContact} />{err && <p className="text-[13px]" style={{ color: '#C23A1C' }} role="alert">{err}</p>}</div>

          <label className="block"><span className="text-[15px] font-semibold">City</span>
            <input value={e.city || ''} onChange={(ev) => set({ city: ev.target.value.slice(0, 40) })} placeholder="Pune" autoComplete="address-level2" className={`${field} mt-1.5`} style={{ borderColor: C.line }} />
          </label>

          <div><p className="text-[15px] font-semibold mb-2">How do you eat?</p>
            <div className="flex flex-wrap gap-2">{DIETS.map((d) => <Chip key={d} on={e.diet === d} onClick={() => set({ diet: e.diet === d ? undefined : d })}>{d}</Chip>)}</div>
          </div>

          <div><p className="text-[15px] font-semibold mb-2">Favourite food</p>
            <div className="flex flex-wrap gap-2">{CUISINES.map((c) => <Chip key={c} on={(e.cuisines || []).includes(c)} onClick={() => toggleCuisine(c)}>{c}</Chip>)}</div>
          </div>
        </div>

        <div className="px-5 pt-3 border-t" style={{ borderColor: 'rgba(20,20,20,0.08)', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
          <button type="button" onClick={save} disabled={saving} className="w-full h-14 disabled:opacity-60 rounded-2xl text-white text-[17px] font-semibold cursor-pointer" style={{ background: C.orange }}>Save</button>
        </div>
      </div>
    </div>
  );
};
