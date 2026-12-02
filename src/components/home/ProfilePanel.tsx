import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Apple, Check, Gift, Grid3x3, Lock, Star, Trophy } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile, publicDinerName, signOutDiner, DinerProfile } from '../../utils/dinerProfile';
import { DinerPhoto, listPhotos } from '../../utils/photoStore';
import { getPrizes, Prize } from '../../utils/prizeState';
import { TIERS, getActivity, nextTier, tierFor } from '../../utils/tiers';
import { TierBadge } from '../TierBadge';
import { AuthCard } from './AuthCard';
import { PhotoGrid } from './PhotoGrid';
import { buildDinerBoard } from './LeaderboardPanel';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E' };
type Section = 'photos' | 'prizes' | 'badges' | 'activity';

const GoogleG: React.FC = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
    <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.2 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
    <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.7 9.1 5.4 12 5.4z" />
  </svg>
);

export const ProfilePanel: React.FC = () => {
  const orders = useRestaurantStore((s) => s.orders);
  const [profile, setProfile] = useState<DinerProfile | null>(() => getDinerProfile());
  const [photos, setPhotos] = useState<DinerPhoto[]>([]);
  const [section, setSection] = useState<Section>('photos');
  const [prizeTab, setPrizeTab] = useState<'upcoming' | 'expired'>('upcoming');
  const [socialNote, setSocialNote] = useState('');
  const reload = useCallback(() => { listPhotos(profile?.id || 'guest').then(setPhotos); }, [profile?.id]);
  useEffect(reload, [reload]);

  const prizes = useMemo(() => getPrizes(), [section]);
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

  const social = (
    <div className="glass-strong rounded-[24px] p-4 mb-3 space-y-2.5">
      <p className="text-[16px] font-semibold">Create your profile</p>
      <button type="button" onClick={() => setSocialNote('Apple sign-in switches on when the Menuz server is live. For now, create your profile with email below.')} className="w-full h-12 rounded-2xl text-[16px] font-semibold flex items-center justify-center gap-2 text-white cursor-pointer" style={{ background: '#141414' }}>
        <Apple className="w-5 h-5" fill="#fff" /> Continue with Apple
      </button>
      <button type="button" onClick={() => setSocialNote('Google sign-in switches on when the Menuz server is live. For now, create your profile with email below.')} className="w-full h-12 rounded-2xl text-[16px] font-semibold flex items-center justify-center gap-2 bg-white cursor-pointer" style={{ border: '1px solid rgba(20,20,20,0.15)' }}>
        <GoogleG /> Continue with Google
      </button>
      {socialNote && <p className="text-[13px]" style={{ color: C.green }} role="status">{socialNote}</p>}
      <div className="flex items-center gap-3 text-[13px]" style={{ color: C.grey }}><span className="flex-1 h-px" style={{ background: 'rgba(20,20,20,0.12)' }} />or with email<span className="flex-1 h-px" style={{ background: 'rgba(20,20,20,0.12)' }} /></div>
    </div>
  );

  const sections: Array<[Section, string, React.ElementType]> = [['photos', 'Photos', Grid3x3], ['prizes', 'Prizes', Gift], ['badges', 'Badges', Trophy], ['activity', 'Activity', Star]];

  return (
    <div className="absolute inset-0 overflow-y-auto overscroll-contain pb-32" data-testid="profile">
      <div className="max-w-[560px] mx-auto px-4 pt-3">
        {profile ? (
          <div className="glass-strong rounded-[28px] p-5">
            <div className="flex items-center gap-4">
              <div className="w-[68px] h-[68px] rounded-full flex items-center justify-center text-white shrink-0" style={{ background: C.green, fontFamily: "'Anton', Impact, sans-serif", fontSize: 30 }} aria-hidden>
                {profile.name.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[20px] font-semibold"><span className="truncate">{publicDinerName(profile.name)}</span>{tier && <TierBadge tier={tier} size={24} />}</p>
                <p className="text-[14px]" style={{ color: C.grey }}>{tier ? `${tier.name} level` : 'New diner'}</p>
                <button type="button" onClick={() => { signOutDiner(); setProfile(null); }} className="mt-0.5 text-[14px] font-semibold cursor-pointer" style={{ color: C.orange }}>Sign out</button>
              </div>
            </div>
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
          <>
            {social}
            <AuthCard title="Email" onChange={(p) => setProfile(p)} />
          </>
        )}

        <div className="glass rounded-[22px] p-1 mt-5 mb-3 grid grid-cols-4 gap-1" role="tablist" aria-label="Profile sections">
          {sections.map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)}
              className="h-[58px] rounded-[18px] text-[12px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer"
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

        {section === 'prizes' && (
          <div>
            <div className="flex gap-2 mb-3" role="tablist" aria-label="Prize status">
              {([['upcoming', `Upcoming (${upcoming.length})`], ['expired', `Expired (${expired.length})`]] as const).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={prizeTab === id} onClick={() => setPrizeTab(id)}
                  className={`${prizeTab === id ? 'glass-dark' : 'glass'} h-10 px-4 rounded-full text-[14px] font-semibold cursor-pointer`}
                  style={prizeTab === id ? undefined : { color: '#3A3A3A' }}>{label}</button>
              ))}
            </div>
            {(prizeTab === 'upcoming' ? upcoming : expired).length === 0 ? (
              <p className="text-center text-[15px] py-12 px-6" style={{ color: C.grey }}>
                {prizeTab === 'upcoming' ? 'No prizes yet. Spin the wheel or scratch a card from the Win button on any menu.' : 'Nothing expired. Prizes last 10 days.'}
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
                        <p className="text-[13px] truncate" style={{ color: C.grey }}>{p.restaurantName} · Code {p.code}</p>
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
                  <TierBadge tier={t} size={52} locked={!earned} title={false} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[17px]">{t.name}</p>
                    <p className="text-[13px]" style={{ color: C.grey }}>{t.visits} visits and {t.reviews} reviews</p>
                    <p className="text-[12px] mt-0.5" style={{ color: C.grey }}>{t.blurb}</p>
                  </div>
                  {earned ? <Check className="w-6 h-6 shrink-0" style={{ color: '#2F7A4F' }} aria-label="Earned" /> : <Lock className="w-5 h-5 shrink-0" style={{ color: C.grey }} aria-label="Locked" />}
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
    </div>
  );
};
