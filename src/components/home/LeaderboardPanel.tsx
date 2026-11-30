import React, { useMemo, useState } from 'react';
import { Trophy, Percent, Star, Users } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile, publicDinerName, signInDiner, signOutDiner, signUpDiner, DinerProfile } from '../../utils/dinerProfile';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', cream: '#F5F1E8', sand: '#E8DCC8', line: 'rgba(20,20,20,0.10)' };

export interface BoardVenue {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  location: string;
  rating?: number;
  offerPct?: number;
}

type Tab = 'offers' | 'rated' | 'diners';

/**
 * SAMPLE diners shown so the board does not look empty while Menuz is new. They are not real
 * people. Delete this list (or set it to []) and only real diners will appear.
 */
const SAMPLE_DINERS: Array<{ name: string; visits: number; places: number }> = [
  { name: 'Aarav Sharma', visits: 14, places: 6 },
  { name: 'Priya Kulkarni', visits: 13, places: 5 },
  { name: 'Rohan Mehta', visits: 12, places: 6 },
  { name: 'Ananya Deshpande', visits: 11, places: 4 },
  { name: 'Vikram Patil', visits: 11, places: 5 },
  { name: 'Sneha Joshi', visits: 10, places: 4 },
  { name: 'Aditya Rao', visits: 9, places: 5 },
  { name: 'Kavya Nair', visits: 9, places: 3 },
  { name: 'Arjun Bhosale', visits: 8, places: 4 },
  { name: 'Ishita Gupta', visits: 8, places: 3 },
  { name: 'Rahul Tiwari', visits: 7, places: 4 },
  { name: 'Meera Chavan', visits: 7, places: 3 },
  { name: 'Siddharth Landge', visits: 6, places: 3 },
  { name: 'Neha Verma', visits: 6, places: 2 },
  { name: 'Karan Ahuja', visits: 5, places: 3 },
  { name: 'Pooja Hegde', visits: 5, places: 2 },
  { name: 'Yash Wagh', visits: 4, places: 2 },
  { name: 'Divya Fernandes', visits: 4, places: 3 },
  { name: 'Aman Khan', visits: 3, places: 2 },
  { name: 'Riya Pawar', visits: 3, places: 1 }
];

const rankStyle = (i: number): React.CSSProperties =>
  i === 0
    ? { background: C.orange, color: '#fff' }
    : i === 1
      ? { background: C.green, color: '#fff' }
      : i === 2
        ? { background: C.sand, color: C.ink }
        : { background: C.cream, color: C.grey };

const Rank: React.FC<{ i: number }> = ({ i }) => (
  <span className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[14px]" style={{ ...rankStyle(i), fontFamily: "'Anton', Impact, sans-serif" }}>
    {i + 1}
  </span>
);

/** Visits = distinct (restaurant, day) pairs, so one big table with many orders counts once. */
export function buildDinerBoard(orders: Array<{ diner_id?: string; diner_name?: string; restaurant_id: string; created_at: string; status: string }>) {
  const map = new Map<string, { id: string; name: string; visits: Set<string>; places: Set<string> }>();
  for (const o of orders) {
    if (!o.diner_id || o.status === 'cancelled') continue;
    const e = map.get(o.diner_id) || { id: o.diner_id, name: o.diner_name || 'Diner', visits: new Set<string>(), places: new Set<string>() };
    e.visits.add(`${o.restaurant_id}|${(o.created_at || '').slice(0, 10)}`);
    e.places.add(o.restaurant_id);
    if (o.diner_name) e.name = o.diner_name;
    map.set(o.diner_id, e);
  }
  return [...map.values()]
    .map((e) => ({ id: e.id, name: e.name, visits: e.visits.size, places: e.places.size }))
    .sort((a, b) => b.visits - a.visits || b.places - a.places || a.name.localeCompare(b.name));
}

export const LeaderboardPanel: React.FC<{ venues: BoardVenue[]; onOpenVenue: (v: BoardVenue) => void }> = ({ venues, onOpenVenue }) => {
  const orders = useRestaurantStore((s) => s.orders);
  const [tab, setTab] = useState<Tab>('offers');
  const [profile, setProfile] = useState<DinerProfile | null>(() => getDinerProfile());
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const byOffers = useMemo(
    () => venues.filter((v) => (v.offerPct || 0) > 0).sort((a, b) => (b.offerPct || 0) - (a.offerPct || 0) || (b.rating || 0) - (a.rating || 0) || a.name.localeCompare(b.name)),
    [venues]
  );
  const byRating = useMemo(
    () => venues.filter((v) => typeof v.rating === 'number').sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.offerPct || 0) - (a.offerPct || 0) || a.name.localeCompare(b.name)),
    [venues]
  );
  const diners = useMemo(() => {
    const real = buildDinerBoard(orders as any);
    const sample = SAMPLE_DINERS.map((d, i) => ({ id: `sample-${i}`, name: d.name, visits: d.visits, places: d.places }));
    return [...real, ...sample].sort((a, b) => b.visits - a.visits || b.places - a.places || a.name.localeCompare(b.name));
  }, [orders]);
  const myIndex = profile ? diners.findIndex((d) => d.id === profile.id) : -1;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const res = mode === 'signup' ? await signUpDiner(name, email, password) : await signInDiner(email, password);
    setBusy(false);
    if ('error' in res) {
      setFormError(res.error);
      return;
    }
    setProfile(res.profile);
    setPassword('');
  };

  const signOut = () => {
    signOutDiner();
    setProfile(null);
    setName('');
    setEmail('');
    setPassword('');
  };

  const tabs: Array<[Tab, string, React.ReactNode]> = [
    ['offers', 'Top offers', <Percent key="o" className="w-3.5 h-3.5" />],
    ['rated', 'Top rated', <Star key="r" className="w-3.5 h-3.5" />],
    ['diners', 'Top diners', <Users key="d" className="w-3.5 h-3.5" />]
  ];

  const venueRow = (v: BoardVenue, i: number, kind: 'offer' | 'rating') => (
    <button
      key={v.id}
      type="button"
      onClick={() => onOpenVenue(v)}
      className="w-full text-left bg-white rounded-2xl p-3.5 flex items-center gap-3 shadow-sm border"
      style={{ borderColor: C.line }}
    >
      <Rank i={i} />
      <div className="min-w-0 flex-1">
        <p className="truncate" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 18, letterSpacing: 0.3 }}>
          {v.name.toUpperCase()}
        </p>
        <p className="text-[11px] truncate" style={{ color: C.grey }}>
          {v.cuisine} · {v.location}
        </p>
      </div>
      {kind === 'offer' ? (
        <span className="shrink-0 text-[13px] font-semibold px-2.5 py-1 rounded-full" style={{ background: '#FDE5DD', color: '#C23A1C' }}>
          {v.offerPct}% off
        </span>
      ) : (
        <span className="shrink-0 text-[13px] font-semibold px-2.5 py-1 rounded-full" style={{ background: C.green, color: '#fff' }}>
          ★ {v.rating!.toFixed(1)}
        </span>
      )}
    </button>
  );

  return (
    <div className="absolute inset-0 overflow-y-auto px-4 pt-3 pb-32 [&>*]:max-w-[560px] [&>*]:mx-auto" style={{ background: '#FBF9F5' }} data-testid="leaderboard">
      <div className="flex items-center gap-2 mb-1">
        <Trophy className="w-5 h-5" style={{ color: C.orange }} aria-hidden />
        <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>LEADERBOARD</h2>
      </div>

      <div className="rounded-xl p-1 flex gap-1 my-3" style={{ background: '#F1EEE8' }} role="tablist">
        {tabs.map(([id, label, icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            type="button"
            onClick={() => setTab(id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[12.5px] font-medium"
            style={tab === id ? { background: C.ink, color: '#fff' } : { color: C.grey }}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {tab === 'offers' && (
        <div className="space-y-2.5">
          <p className="text-[12px]" style={{ color: C.grey }}>
            Restaurants ranked by the biggest discount they are giving right now.
          </p>
          {byOffers.length === 0 ? <p className="text-center text-sm pt-8" style={{ color: C.grey }}>No offers right now.</p> : byOffers.map((v, i) => venueRow(v, i, 'offer'))}
          <p className="text-[11px] pt-1" style={{ color: C.grey }}>
            Offers shown are sample offers until each restaurant sets its own.
          </p>
        </div>
      )}

      {tab === 'rated' && (
        <div className="space-y-2.5">
          <p className="text-[12px]" style={{ color: C.grey }}>
            Restaurants ranked by their highest rating.
          </p>
          {byRating.length === 0 ? <p className="text-center text-sm pt-8" style={{ color: C.grey }}>No ratings yet.</p> : byRating.map((v, i) => venueRow(v, i, 'rating'))}
          <p className="text-[11px] pt-1" style={{ color: C.grey }}>
            Ratings are approximate Google ratings for now. Menuz ratings from paid orders will replace them.
          </p>
        </div>
      )}

      {tab === 'diners' && (
        <div className="space-y-2.5">
          <p className="text-[12px]" style={{ color: C.grey }}>
            The diners who have eaten out the most using Menuz. A visit counts each time you order at a restaurant, once per restaurant per day.
          </p>

          <div className="rounded-2xl p-4" style={{ background: C.cream }}>
            {profile ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wide" style={{ color: C.grey }}>SIGNED IN</p>
                  <p className="truncate font-semibold" style={{ fontSize: 16 }}>{profile.name}</p>
                  <p className="text-[12px]" style={{ color: C.grey }}>
                    {myIndex >= 0 ? `Rank #${myIndex + 1} · ${diners[myIndex].visits} visit${diners[myIndex].visits === 1 ? '' : 's'}` : 'No visits yet. Order at any Menuz restaurant to get on the board.'}
                  </p>
                </div>
                <button type="button" onClick={signOut} className="shrink-0 whitespace-nowrap text-[12px] font-semibold px-3 py-1.5 rounded-full border bg-white" style={{ borderColor: C.line }}>
                  Sign out
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-2.5">
                <p className="text-[13px] font-semibold">Join the leaderboard</p>
                <div className="rounded-xl p-1 flex gap-1" style={{ background: '#fff' }} role="tablist">
                  {([['signup', 'Sign up'], ['signin', 'Sign in']] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={mode === id}
                      onClick={() => { setMode(id); setFormError(''); }}
                      className="flex-1 py-2 rounded-lg text-[13px] font-medium"
                      style={mode === id ? { background: C.ink, color: '#fff' } : { color: C.grey }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {mode === 'signup' && (
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className="w-full rounded-xl px-3 py-2.5 text-[14px] border bg-white" style={{ borderColor: C.line }} />
                )}
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" inputMode="email" autoComplete="email" className="w-full rounded-xl px-3 py-2.5 text-[14px] border bg-white" style={{ borderColor: C.line }} />
                <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className="w-full rounded-xl px-3 py-2.5 text-[14px] border bg-white" style={{ borderColor: C.line }} />
                {formError && <p className="text-[12px]" style={{ color: '#C23A1C' }} role="alert">{formError}</p>}
                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-[14px] font-semibold disabled:opacity-60" style={{ background: C.orange, color: '#fff' }}>
                  {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
                </button>
                <p className="text-[11px]" style={{ color: C.grey }}>
                  Only your first name and last initial are shown. Your email stays private. Accounts are saved on this phone for now; signing in on other phones will work once Menuz accounts go online.
                </p>
              </form>
            )}
          </div>

          {diners.length > 0 && SAMPLE_DINERS.length > 0 && (
            <p className="text-[11px]" style={{ color: C.grey }}>Names marked as sample are placeholders until real diners join.</p>
          )}
          {diners.length === 0 ? (
            <p className="text-center text-sm pt-6" style={{ color: C.grey }}>
              No diners on the board yet. Be the first: order at a Menuz restaurant.
            </p>
          ) : (
            diners.slice(0, 20).map((d, i) => {
              const me = profile && d.id === profile.id;
              return (
                <div key={d.id} className="bg-white rounded-2xl p-3.5 flex items-center gap-3 shadow-sm border" style={{ borderColor: me ? C.orange : C.line }}>
                  <Rank i={i} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold" style={{ fontSize: 15 }}>
                      {publicDinerName(d.name)} {d.id.startsWith('sample-') && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full align-middle" style={{ background: C.cream, color: C.grey }}>sample</span>} {me && <span className="text-[11px] font-semibold" style={{ color: C.orange }}>· You</span>}
                    </p>
                    <p className="text-[11px]" style={{ color: C.grey }}>
                      {d.places} restaurant{d.places === 1 ? '' : 's'} tried
                    </p>
                  </div>
                  <span className="shrink-0 text-[13px] font-semibold px-2.5 py-1 rounded-full" style={{ background: C.cream }}>
                    {d.visits} visit{d.visits === 1 ? '' : 's'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

