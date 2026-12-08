import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, MapPin } from 'lucide-react';
import { RESTAURANT_STORIES } from '../../data/restaurantStories';
import { useProfile } from './useProfile';
import { PageTitle, Card, Saved, inputCls, areaCls } from './ui';

function Photo({ url, label, round, onPick, busy }: { url?: string; label: string; round?: boolean; onPick: (f: File) => void; busy: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-4">
      <div className={`w-20 h-20 ${round ? 'rounded-full' : 'rounded-2xl'} bg-white/70 border border-black/10 overflow-hidden flex items-center justify-center shrink-0`}>{url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <Camera className="w-5 h-5 text-[#999]" />}</div>
      <div>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={label} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); }} />
        <button onClick={() => ref.current?.click()} className="rs-btn glass-strong px-4 text-[14px] flex items-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}{url ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}</button>
      </div>
    </div>
  );
}

export function PageScreen({ slug, back }: { slug: string; back?: () => void }) {
  const { p, state, save, saveLocation, upload } = useProfile(slug);
  const [locMsg, setLocMsg] = useState('');
  const [f, setF] = useState<any>(null);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (!p || f) return;
    const s = p.data.story || RESTAURANT_STORIES[slug] || {};
    const people: any[] = s.people || [];
    const owner = people.find((x) => /owner|founder|family/i.test(x.role)) || {};
    const chef = people.find((x) => /chef|baker|brewer/i.test(x.role)) || {};
    setF({ about: s.about || '', story: (s.story || []).join('\n\n'), ownerName: owner.name || p.data.owner_name || '', ownerPhoto: owner.photo || '', chefName: chef.name || '', chefPhoto: chef.photo || '', cuisine: p.data.cuisine || '', address: p.data.address || '', phone: p.data.contact_phone || '', google: p.data.google_place_url || '', logo: p.data.brand_logo_url || p.data.logo_url || '', cover: p.data.cover_image_url || '' });
  }, [p, f]);
  if (!p || !f) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;

  const set = (k: string, v: string) => setF((o: any) => ({ ...o, [k]: v }));
  const pick = async (k: string, folder: string, file: File) => { setBusy(k); const u = await upload(file, folder); setBusy(''); if (u) set(k, u); };
  const submit = () => {
    const old = p.data.story || RESTAURANT_STORIES[slug] || {};
    const people = [
      { role: 'Owner', name: f.ownerName, photo: f.ownerPhoto || undefined },
      { role: 'Head chef', name: f.chefName, photo: f.chefPhoto || undefined },
    ].filter((x) => x.name || x.photo);
    save({ data: {
      cuisine: f.cuisine, address: f.address, contact_phone: f.phone, google_place_url: f.google, owner_name: f.ownerName,
      brand_logo_url: f.logo, logo_url: f.logo, cover_image_url: f.cover,
      story: { ...old, about: f.about, story: f.story.split(/\n\s*\n/).map((x: string) => x.trim()).filter(Boolean), people, facts: old.facts || [] },
    } });
  };

  return (
    <div>
      <PageTitle title="My restaurant page" intro="What diners read about you at the top and bottom of your menu." back={back} />
      <Card title="Logo and cover photo">
        <div className="space-y-4">
          <Photo url={f.logo} label="Logo" onPick={(x) => pick('logo', 'brand', x)} busy={busy === 'logo'} />
          <Photo url={f.cover} label="Cover photo" onPick={(x) => pick('cover', 'brand', x)} busy={busy === 'cover'} />
        </div>
      </Card>
      <Card title="About you" hint="The first thing diners see. Two or three lines.">
        <label htmlFor="pg-about" className="text-[13px] font-semibold">About</label>
        <textarea id="pg-about" rows={3} value={f.about} onChange={(e) => set('about', e.target.value)} className={areaCls} />
        <label htmlFor="pg-story" className="block mt-4 text-[13px] font-semibold">Your story</label>
        <textarea id="pg-story" rows={7} value={f.story} onChange={(e) => set('story', e.target.value)} placeholder="Leave an empty line between paragraphs." className={areaCls} />
      </Card>
      <Card title="The people">
        <div className="space-y-5">
          <div><Photo url={f.ownerPhoto} label="Owner photo" round onPick={(x) => pick('ownerPhoto', 'people', x)} busy={busy === 'ownerPhoto'} />
            <label htmlFor="pg-owner" className="block mt-3 text-[13px] font-semibold">Owner name</label><input id="pg-owner" value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} className={inputCls} /></div>
          <div><Photo url={f.chefPhoto} label="Head chef photo" round onPick={(x) => pick('chefPhoto', 'people', x)} busy={busy === 'chefPhoto'} />
            <label htmlFor="pg-chef" className="block mt-3 text-[13px] font-semibold">Head chef name</label><input id="pg-chef" value={f.chefName} onChange={(e) => set('chefName', e.target.value)} className={inputCls} /></div>
        </div>
      </Card>
      <Card title="Details">
        {([['cuisine', 'Cuisine', 'Italian, Bakery'], ['address', 'Address', ''], ['phone', 'Phone', '+91'], ['google', 'Google review link', 'https://g.page/…']] as const).map(([k, l, ph], i) => (
          <div key={k} className={i ? 'mt-4' : ''}><label htmlFor={`pg-${k}`} className="text-[13px] font-semibold">{l}</label><input id={`pg-${k}`} value={f[k]} placeholder={ph} onChange={(e) => set(k, e.target.value)} className={inputCls} /></div>
        ))}
      </Card>
      <Card title="Where you are" hint="So guests nearby can see when a table wins a prize here. Stand inside your restaurant and tap the button.">
        <p className="text-[15px]">{p.lat != null && p.lng != null ? `Saved: ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` : 'No location saved yet.'}</p>
        <button type="button" onClick={() => {
          setLocMsg('');
          if (!navigator.geolocation) { setLocMsg('This device cannot share its location.'); return; }
          navigator.geolocation.getCurrentPosition(
            async (pos) => { const ok = await saveLocation(pos.coords.latitude, pos.coords.longitude); setLocMsg(ok ? 'Location saved.' : 'Could not save. Try again.'); },
            () => setLocMsg('Allow location access in your browser, then try again.'),
            { enableHighAccuracy: true, timeout: 15000 });
        }} className="rs-btn glass-strong w-full mt-3 text-[15px] flex items-center justify-center gap-2"><MapPin className="w-5 h-5" /> Use my current location</button>
        {locMsg && <p className="mt-2 text-[14px] text-[#254638]" role="status">{locMsg}</p>}
      </Card>
      <button onClick={submit} disabled={state === 'saving'} className="rs-btn glass-brand w-full mt-5 text-[16px]">Save my page</button>
      <Saved state={state} />
    </div>
  );
}
