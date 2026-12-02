import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Grid3x3 } from 'lucide-react';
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

        <div className="flex items-center justify-center gap-2 mt-5 mb-2 pb-2 border-b-2 w-fit mx-auto px-6" style={{ borderColor: C.ink }}>
          <Grid3x3 className="w-4 h-4" /><span className="text-[13px] font-semibold tracking-wide">PHOTOS</span>
        </div>
        <PhotoGrid photos={photos} editable onChanged={reload} emptyText="No photos yet. Tap the green Share button on any menu, take a photo of your dish, and it lands here." />
        {photos.length > 0 && <p className="text-[12px] text-center mt-3" style={{ color: C.grey }}>Photos are private. Tap one to make it public so others can see it on the leaderboard.</p>}
        {!profile && photos.length > 0 && <p className="text-[12px] text-center mt-1" style={{ color: C.grey }}>Sign up to keep these with your account.</p>}
      </div>
    </div>
  );
};
