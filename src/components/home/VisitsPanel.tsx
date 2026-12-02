import React, { useMemo, useState } from 'react';
import { ChevronDown, Heart, MapPin, Utensils } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile } from '../../utils/dinerProfile';
import { toggleDish, togglePlace, useSaved } from '../../utils/saved';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E' };
type Sub = 'visits' | 'places' | 'dishes';

/** My visits: where the diner has eaten, plus the places and dishes they saved. */
export const VisitsPanel: React.FC<{ onOpenSlug: (slug: string) => void; embedded?: boolean }> = ({ onOpenSlug, embedded }) => {
  const orders = useRestaurantStore((s) => s.orders);
  const restaurants = useRestaurantStore((s) => s.restaurants);
  const profile = getDinerProfile();
  const { places, dishes } = useSaved();
  const [sub, setSub] = useState<Sub>('visits');
  const [openKey, setOpenKey] = useState<string | null>(null);

  const visits = useMemo(() => {
    if (!profile) return [];
    const byKey = new Map<string, { restaurantId: string; day: string; items: number; total: number; lines: Map<string, { name: string; qty: number; amount: number }> }>();
    for (const o of orders as any[]) {
      if (o.diner_id !== profile.id || o.status === 'cancelled') continue;
      const day = (o.created_at || '').slice(0, 10);
      const k = `${o.restaurant_id}|${day}`;
      const e = byKey.get(k) || { restaurantId: o.restaurant_id, day, items: 0, total: 0, lines: new Map() };
      e.items += (o.items || []).reduce((n: number, i: any) => n + (i.quantity || 0), 0);
      e.total += o.total_amount || 0;
      for (const i of o.items || []) {
        const l = e.lines.get(i.item_name_snapshot) || { name: i.item_name_snapshot, qty: 0, amount: 0 };
        l.qty += i.quantity || 0;
        l.amount += i.line_total_amount || 0;
        e.lines.set(i.item_name_snapshot, l);
      }
      byKey.set(k, e);
    }
    return [...byKey.values()].sort((a, b) => b.day.localeCompare(a.day));
  }, [orders, profile?.id]);

  const nameOf = (id: string) => restaurants.find((r: any) => r.id === id);

  const tabs: Array<[Sub, string, number]> = [['visits', 'Visits', visits.length], ['places', 'Saved places', places.length], ['dishes', 'Saved dishes', dishes.length]];
  const empty = (t: string) => <p className="text-center text-[15px] py-12 px-6" style={{ color: C.grey }}>{t}</p>;

  return (
    <div className={embedded ? '' : 'mz-scroll-root absolute inset-0 overflow-y-auto overscroll-contain pb-36'} data-testid="visits">
      <div className={embedded ? '' : 'max-w-[560px] mx-auto px-4 pt-3'}>
        {!embedded && (
          <div className="flex items-center gap-2 mb-3">
            <Utensils className="w-5 h-5" style={{ color: C.orange }} aria-hidden />
            <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>MY VISITS</h2>
          </div>
        )}
        <div className="glass rounded-[20px] p-1 grid grid-cols-3 gap-1 mb-3" role="tablist">
          {tabs.map(([id, label, n]) => (
            <button key={id} type="button" role="tab" aria-selected={sub === id} onClick={() => setSub(id)}
              className="h-11 rounded-2xl text-[13px] font-semibold cursor-pointer"
              style={sub === id ? { background: 'rgba(20,20,20,0.88)', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25)' } : { color: '#3A3A3A' }}>
              {label} {n > 0 && <span style={{ opacity: 0.7 }}>({n})</span>}
            </button>
          ))}
        </div>

        {sub === 'visits' && (!profile ? empty('Sign in from Profile to keep a record of every restaurant you visit.') : visits.length === 0 ? empty('No visits yet. Order at any Menuz restaurant and it shows up here.') : (
          <div className="space-y-2.5">
            {visits.map((v) => {
              const r: any = nameOf(v.restaurantId);
              const key = `${v.restaurantId}${v.day}`;
              const open = openKey === key;
              return (
                <div key={key} className="glass-strong rounded-[22px] overflow-hidden">
                  <button type="button" onClick={() => setOpenKey(open ? null : key)} aria-expanded={open} className="w-full text-left p-4 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{r?.name || 'Restaurant'}</p>
                      <p className="text-[13px]" style={{ color: C.grey }}>{new Date(v.day + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {v.items} item{v.items === 1 ? '' : 's'}</p>
                    </div>
                    <span className="shrink-0 flex items-center gap-2 text-[14px] font-semibold">₹{Math.round(v.total)}<ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: C.grey }} aria-hidden /></span>
                  </button>
                  {open && (
                    <div className="px-4 pb-4">
                      <ul className="border-t pt-3 space-y-1.5" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
                        {[...v.lines.values()].map((l) => (
                          <li key={l.name} className="flex justify-between gap-3 text-[15px]"><span className="min-w-0">{l.qty} × {l.name}</span><span className="shrink-0" style={{ color: C.grey }}>₹{Math.round(l.amount)}</span></li>
                        ))}
                      </ul>
                      {r?.slug && <button type="button" onClick={() => onOpenSlug(r.slug)} className="mt-3 text-[14px] font-semibold cursor-pointer" style={{ color: C.orange }}>Open {r.name} menu</button>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {sub === 'places' && (places.length === 0 ? empty('Tap the heart on a restaurant to save it here.') : (
          <div className="space-y-2.5">
            {places.map((p) => (
              <div key={p.id} className="glass-strong rounded-[22px] p-4 flex items-center gap-3">
                <button type="button" onClick={() => onOpenSlug(p.slug)} className="min-w-0 flex-1 text-left cursor-pointer">
                  <p className="truncate" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 19, letterSpacing: 0.3 }}>{p.name.toUpperCase()}</p>
                  <p className="text-[13px] flex items-center gap-1" style={{ color: C.grey }}><MapPin className="w-3.5 h-3.5" />{p.cuisine} · {p.location}</p>
                </button>
                <button type="button" onClick={() => togglePlace(p)} aria-label={`Remove ${p.name} from saved`} className="glass w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"><Heart className="w-5 h-5" fill={C.orange} style={{ color: C.orange }} /></button>
              </div>
            ))}
          </div>
        ))}

        {sub === 'dishes' && (dishes.length === 0 ? empty('Tap the heart on a dish in any menu to save it here.') : (
          <div className="grid grid-cols-2 gap-3">
            {dishes.map((d) => (
              <div key={d.id} className="glass-strong rounded-[22px] overflow-hidden">
                <button type="button" onClick={() => onOpenSlug(d.slug)} className="block w-full text-left cursor-pointer">
                  <div className="aspect-[4/3] bg-[#E8DCC8]">{d.image && <img src={d.image} alt="" className="w-full h-full object-cover" loading="lazy" />}</div>
                  <div className="p-3 pb-1">
                    <p className="font-semibold text-[14px] leading-tight line-clamp-2">{d.name}</p>
                    <p className="text-[12px] truncate mt-0.5" style={{ color: C.grey }}>{d.restaurantName}</p>
                  </div>
                </button>
                <div className="px-3 pb-3 flex items-center justify-between">
                  <span className="text-[13px] font-semibold">{d.price ? `₹${d.price}` : ''}</span>
                  <button type="button" onClick={() => toggleDish(d)} aria-label={`Remove ${d.name} from saved`} className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"><Heart className="w-5 h-5" fill={C.orange} style={{ color: C.orange }} /></button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
