import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Gift, Grid3x3 } from 'lucide-react';
import { getPrizes, Prize } from '../../utils/prizeState';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile, publicDinerName, signOutDiner, DinerProfile } from '../../utils/dinerProfile';
import { DinerPhoto, listPhotos } from '../../utils/photoStore';
import { AuthCard } from './AuthCard';
import { PhotoGrid } from './PhotoGrid';
import { buildDinerBoard } from './LeaderboardPanel';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E' };

export const ProfilePanel: React.FC = () => {
  const orders = useRestaurantStore((s) => s.orders);
  const [profile, setProfile] = useState<DinerProfile | null>(() => getDinerProfile());
  const [photos, setPhotos] = useState<DinerPhoto[]>([]);
  const [section, setSection] = useState<'photos' | 'prizes'>('photos');
  const [prizeTab, setPrizeTab] = useState<'upcoming' | 'expired'>('upcoming');
  const prizes = useMemo(() => getPrizes(), [section]);
  const now = Date.now();
  const upcoming = prizes.filter((p) => !p.used && new Date(p.expiresAt).getTime() > now);
  const expired = prizes.filter((p) => p.used || new Date(p.expiresAt).getTime() <= now);
  const reload = useCallback(() => { listPhotos(profile?.id || 'guest').then(setPhotos); }, [profile?.id]);
  useEffect(reload, [reload]);

  const me = useMemo(() => (profile ? buildDinerBoard(orders as any).find((d) => d.id === profile.id) : undefined), [orders, profile]);

  const stat = (n: number, label: string) => (
    <div className="text-center flex-1"><p className="text-[22px] font-semibold leading-none">{n}</p><p className="text-[12px] mt-1" style={{ color: C.grey }}>{label}</p></div>
  );

  return (
    <div className="absolute inset-0 overflow-y-auto pb-32" data-testid="profile">
      <div className="max-w-[560px] mx-auto px-4 pt-3">
        {profile ? (
          <div className="glass-strong rounded-[28px] p-5">
            <div className="flex items-center gap-4">
              <div className="w-[72px] h-[72px] rounded-full flex items-center justify-center text-white shrink-0" style={{ background: C.green, fontFamily: "'Anton', Impact, sans-serif", fontSize: 32 }} aria-hidden>
                {profile.name.trim().charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[20px] font-semibold truncate">{publicDinerName(profile.name)}</p>
                <button type="button" onClick={() => { signOutDiner(); setProfile(null); }} className="mt-1 text-[14px] font-semibold" style={{ color: C.orange }}>Sign out</button>
              </div>
            </div>
            <div className="flex mt-5 pt-4 border-t" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
              {stat(photos.length, 'Photos')}{stat(me?.visits || 0, 'Visits')}{stat(me?.places || 0, 'Restaurants')}
            </div>
          </div>
        ) : (
          <AuthCard title="Create your profile" onChange={(p) => setProfile(p)} />
        )}

        <div className="glass rounded-full p-1 mt-5 mb-3 flex gap-1" role="tablist" aria-label="Profile sections">
          {([['photos', 'Photos', Grid3x3], ['prizes', 'My prizes', Gift]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => setSection(id)}
              className="flex-1 h-11 rounded-full text-[15px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              style={section === id ? { background: 'rgba(20,20,20,0.88)', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25)' } : { color: '#3A3A3A' }}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        {section === 'photos' ? (
          <>
            <PhotoGrid photos={photos} editable onChanged={reload} emptyText="No photos yet. Tap the green Share button on any menu, take a photo of your dish, and it lands here." />
            {photos.length > 0 && <p className="text-[12px] text-center mt-3" style={{ color: C.grey }}>Photos are private. Tap one to make it public so others can see it on the leaderboard.</p>}
            {!profile && photos.length > 0 && <p className="text-[12px] text-center mt-1" style={{ color: C.grey }}>Sign up to keep these with your account.</p>}
          </>
        ) : (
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
      </div>
    </div>
  );
};
