import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cake, Check, Gift, MapPin, Pencil, Utensils, Grid3x3, Lock, Star, Trophy } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile, publicDinerName, signOutDiner, DinerProfile } from '../../utils/dinerProfile';
import { DinerPhoto, listPhotos } from '../../utils/photoStore';
import type { Prize } from '../../utils/prizeState';
import { useMyPrizes } from '../../lib/guest';
import { TIERS, getActivity, nextTier, tierFor } from '../../utils/tiers';
import { TierBadge } from '../TierBadge';
import { AuthCard } from './AuthCard';
import { VisitsPanel } from './VisitsPanel';
import { EditProfileSheet } from './EditProfileSheet';
import { OneMoreStep } from './OneMoreStep';
import { ProfileExtras, getExtras, saveExtras } from '../../utils/profileExtras';
import { PhotoGrid } from './PhotoGrid';
import { buildDinerBoard } from './LeaderboardPanel';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E' };
type Section = 'photos' | 'visits' | 'prizes' | 'badges' | 'activity';

export const ProfilePanel: React.FC = () => {
  const orders = useRestaurantStore((s) => s.orders);
  const [profile, setProfile] = useState<DinerProfile | null>(() => getDinerProfile());
  const [photos, setPhotos] = useState<DinerPhoto[]>([]);
  const [section, setSection] = useState<Section>('photos');
  const [prizeTab, setPrizeTab] = useState<'upcoming' | 'expired'>('upcoming');
  const [extras, setExtras] = useState<ProfileExtras>({});
  const [editing, setEditing] = useState(false);
  useEffect(() => { setExtras(profile ? getExtras(profile.id) : {}); }, [profile?.id]);
  const reload = useCallback(() => { listPhotos(profile?.id || 'guest').then(setPhotos); }, [profile?.id]);
  useEffect(reload, [reload]);

  const { prizes: serverPrizes } = useMyPrizes();
  const prizes: Prize[] = useMemo(() => serverPrizes.map((p) => ({ id: p.id, restaurantId: p.slug, restaurantName: p.restaurant, title: p.title, code: '', kind: p.kind === 'wheel' ? 'wheel' : 'scratch', wonAt: p.won_at, expiresAt: p.expires_at, used: p.status === 'used' })), [serverPrizes]);
  const activity = useMemo(() => getActivity(), [section, profile]);
  const now = Date.now();
  const upcoming = prizes.filter((p) => !p.used && new Date(p.expiresAt).getTime() > now);
  const expired = prizes.filter((p) => p.used || new Date(p.expiresAt).getTime() <= now);

  const me = useMemo(() => (profile ? buildDinerBoard(orders as any).find((d) => d.id === profile.id) : undefined), [orders, profile]);
  const visits = me?.visits || 0;
  const reviews = activity.length;
  const tier = tierFor(visits, reviews);
  const next = nextTier(tier);

  const bar = (have: number, need: number, label: string) => (
    <div className="mt-2.5">
      <div className="flex justify-between text-[13px]"><span>{label}</span><span style={{ color: C.grey }}>{Math.min(have, need)} of {need}</span></div>
      <div className="h-2 rounded-full mt-1 overflow-hidden" style={{ background: 'rgba(20,20,20,0.08)' }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, (have / need) * 100)}%`, background: C.orange }} /></div>
    </div>
  );

  const sections: Array<[Section, string, React.ElementType]> = [['photos', 'Photos', Grid3x3], ['visits', 'Visits', Utensils], ['prizes', 'Prizes', Gift], ['badges', 'Badges', Trophy], ['activity', 'Activity', Star]];

  return (
    <div className="mz-scroll-root absolute inset-0 overflow-y-auto overscroll-contain pb-32" data-testid="profile">
      <div className="max-w-[560px] mx-auto px-4 pt-3">
        <OneMoreStep signedIn={!!profile} />
        {profile ? (
          <div className="glass-strong rounded-[28px] p-5">
            <div className="flex items-center gap-4">
              <div className="w-[72px] h-[72px] rounded-full overflow-hidden flex items-center justify-center text-white shrink-0" style={{ background: C.green, fontFamily: "'Anton', Impact, sans-serif", fontSize: 30 }} aria-hidden>
                {extras.avatar ? <img src={extras.avatar} alt="" className="w-full h-full object-cover" /> : profile.name.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[20px] font-semibold"><span className="truncate">{publicDinerName(profile.name)}</span>{tier && <TierBadge tier={tier} size={24} />}</p>
                <p className="text-[14px]" style={{ color: C.grey }}>{tier ? `${tier.name} level` : 'New diner'}</p>
                <div className="mt-1 flex items-center gap-4">
                  <button type="button" onClick={() => setEditing(true)} className="text-[14px] font-semibold flex items-center gap-1 cursor-pointer" style={{ color: C.orange }}><Pencil className="w-3.5 h-3.5" /> Edit profile</button>
                  <button type="button" onClick={() => { signOutDiner(); setProfile(null); }} className="text-[14px] font-semibold cursor-pointer" style={{ color: C.grey }}>Sign out</button>
                </div>
              </div>
            </div>
            {(extras.bio || extras.city || extras.birthday || extras.diet || (extras.cuisines || []).length > 0) && (
              <div className="mt-3 space-y-2">
                {extras.bio && <p className="text-[15px]">{extras.bio}</p>}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" style={{ color: C.grey }}>
                  {extras.city && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{extras.city}</span>}
                  {extras.birthday && <span className="flex items-center gap-1"><Cake className="w-3.5 h-3.5" />{new Date(extras.birthday + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</span>}
                  {extras.diet && <span>{extras.diet}</span>}
                </div>
                {(extras.cuisines || []).length > 0 && <div className="flex flex-wrap gap-1.5">{(extras.cuisines || []).map((c) => <span key={c} className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: '#F5F1E8' }}>{c}</span>)}</div>}
              </div>
            )}
            <div className="flex mt-4 pt-4 border-t text-center" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
              {[[visits, 'Visits'], [reviews, 'Reviews'], [me?.places || 0, 'Restaurants'], [photos.length, 'Photos']].map(([n, l]) => (
                <div key={String(l)} className="flex-1"><p className="text-[22px] font-semibold leading-none">{n}</p><p className="text-[12px] mt-1" style={{ color: C.grey }}>{l}</p></div>
              ))}
            </div>
            {next && (
              <div className="mt-4 pt-4 border-t" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
                <p className="text-[14px] font-semibold flex items-center gap-2">Next: <TierBadge tier={next} size={20} /> {next.name}</p>
                {bar(visits, next.visits, 'Visits')}
                {bar(reviews, next.reviews, 'Reviews')}
              </div>
            )}
          </div>
        ) : (
          <AuthCard title="Create your profile" onChange={(p) => setProfile(p)} />
        )}

        <div className="glass rounded-[22px] p-1 mt-5 mb-3 grid grid-cols-5 gap-0.5" role="tablist" aria-label="Profile sections">
          {sections.map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)}
              className="h-[58px] rounded-[18px] text-[11px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer"
              style={section === id ? { background: 'rgba(20,20,20,0.88)', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25)' } : { color: '#3A3A3A' }}>
              <Icon className="w-5 h-5" /> {label}
            </button>
          ))}
        </div>

        {section === 'photos' && (
          <>
            <PhotoGrid photos={photos} editable onChanged={reload} emptyText="No photos yet. Tap the green Share button on any menu, take a photo of your dish, and it lands here." />
            {photos.length > 0 && <p className="text-[12px] text-center mt-3" style={{ color: C.grey }}>Photos are private. Tap one to make it public so others can see it on the leaderboard.</p>}
            {!profile && photos.length > 0 && <p className="text-[12px] text-center mt-1" style={{ color: C.grey }}>Sign up to keep these with your account.</p>}
          </>
        )}

        {section === 'visits' && <VisitsPanel embedded onOpenSlug={(slug) => { try { sessionStorage.setItem('menuz_return_tab', 'profile'); } catch { /* ignore */ } window.location.hash = `#/r/${slug}/menu?browse=1`; }} />}

        {section === 'prizes' && (
          <div>
            <div className="flex gap-2 mb-3" role="tablist" aria-label="Prize status">
              {([['upcoming', `Upcoming (${upcoming.length})`], ['expired', `Used & expired (${expired.length})`]] as const).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={prizeTab === id} onClick={() => setPrizeTab(id)}
                  className={`${prizeTab === id ? 'glass-dark' : 'glass'} h-10 px-4 rounded-full text-[14px] font-semibold cursor-pointer`}
                  style={prizeTab === id ? undefined : { color: '#3A3A3A' }}>{label}</button>
              ))}
            </div>
            {(prizeTab === 'upcoming' ? upcoming : expired).length === 0 ? (
              <p className="text-center text-[15px] py-12 px-6" style={{ color: C.grey }}>
                {prizeTab === 'upcoming' ? 'No prizes yet. Spin the wheel or scratch a card from the Win button on any menu. Show a prize to your server to enjoy it.' : 'Nothing here yet. Prizes last 10 days.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {(prizeTab === 'upcoming' ? upcoming : expired).map((p: Prize) => {
                  const days = Math.max(0, Math.ceil((new Date(p.expiresAt).getTime() - now) / 86400000));
                  const dead = prizeTab === 'expired';
                  return (
                    <div key={p.id} className="glass-strong rounded-[22px] p-4 flex items-center gap-3" style={dead ? { opacity: 0.6 } : undefined}>
                      <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={{ background: dead ? '#ECE8DF' : '#FDE5DD' }}><Gift className="w-6 h-6" style={{ color: dead ? C.grey : C.orange }} /></div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{p.title}</p>
                        <p className="text-[13px] truncate" style={{ color: C.grey }}>{p.restaurantName}</p>
                        <p className="text-[12px] mt-0.5" style={{ color: dead ? C.grey : C.green }}>
                          {p.used ? 'Used' : dead ? `Expired ${new Date(p.expiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : `${days} day${days === 1 ? '' : 's'} left`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {section === 'badges' && (
          <div className="space-y-2.5">
            <p className="text-[14px] px-1" style={{ color: C.grey }}>Level up by visiting restaurants and leaving reviews. Each level earns a badge that shows next to your name.</p>
            {TIERS.map((t) => {
              const earned = !!tier && TIERS.findIndex((x) => x.id === tier.id) >= TIERS.findIndex((x) => x.id === t.id);
              return (
                <div key={t.id} className="glass-strong rounded-[22px] p-4 flex items-center gap-4" style={earned ? undefined : { opacity: 0.85 }}>
                  <div className="relative w-[76px] h-[76px] flex items-center justify-center shrink-0">
                    {earned && <span className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${t.glow} 0%, transparent 68%)`, opacity: 0.55 }} aria-hidden />}
                    <TierBadge tier={t} size={64} locked={!earned} title={false} />
                    {!earned && <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-white flex items-center justify-center shadow" aria-hidden><Lock className="w-3.5 h-3.5" style={{ color: C.grey }} /></span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[17px]">{t.name}</p>
                    <p className="text-[13px]" style={{ color: C.grey }}>{earned ? 'Earned' : `Unlock with ${t.visits} visits and ${t.reviews} review${t.reviews === 1 ? "" : "s"}`}</p>
                    <p className="text-[12px] mt-0.5" style={{ color: C.grey }}>{t.blurb}</p>
                  </div>
                  {earned && <Check className="w-6 h-6 shrink-0" style={{ color: '#2F7A4F' }} aria-label="Earned" />}
                </div>
              );
            })}
          </div>
        )}

        {section === 'activity' && (
          <div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {[[visits, 'Visits'], [activity.filter((a) => a.type === 'google').length, 'Google reviews'], [activity.filter((a) => a.type === 'rating').length, 'Menuz ratings']].map(([n, l]) => (
                <div key={String(l)} className="glass-strong rounded-[20px] py-3 text-center"><p className="text-[24px] font-semibold leading-none">{n}</p><p className="text-[12px] mt-1.5" style={{ color: C.grey }}>{l}</p></div>
              ))}
            </div>
            {activity.length === 0 ? (
              <p className="text-center text-[15px] py-10 px-6" style={{ color: C.grey }}>Your reviews and ratings will appear here.</p>
            ) : (
              <div className="space-y-2">
                {activity.map((a, i) => (
                  <div key={i} className="glass-strong rounded-[20px] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{a.restaurantName}</p>
                      <p className="text-[12px]" style={{ color: C.grey }}>{a.type === 'google' ? 'Google review' : 'Menuz rating'} · {new Date(a.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p>
                    </div>
                    {a.type === 'rating' && a.stars ? <span className="shrink-0 text-[14px] font-semibold" style={{ color: C.orange }}>{'★'.repeat(a.stars)}<span style={{ color: '#D9D3C6' }}>{'★'.repeat(5 - a.stars)}</span></span> : <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ background: '#F5F1E8' }}>Posted</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {editing && profile && <EditProfileSheet initial={extras} name={profile.name} onClose={() => setEditing(false)} onSave={(e) => { saveExtras(profile.id, e); setExtras(e); setEditing(false); }} />}
    </div>
  );
};
