import { Logo } from '../components/Logo';
import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, List as ListIcon, LocateFixed, Map as MapIcon, Heart, QrCode, Star, Trophy, User, Utensils } from 'lucide-react';
import { useRestaurantStore, isDishNameAsRestaurant } from '../store/restaurantStore';
import { isWorkingWithMenuz } from '../types';
import { lazyModal } from '../utils/lazyModal';
const QrScannerModal = lazyModal(() => import('../components/QrScannerModal'), 'QrScannerModal');
import { getDinerProfile } from '../utils/dinerProfile';
import { getExtras } from '../utils/profileExtras';
import { geoFor } from '../data/partnerGeo';
import { togglePlace, useSaved } from '../utils/saved';
import { VisitsPanel } from '../components/home/VisitsPanel';
import { ProfilePanel } from '../components/home/ProfilePanel';
import { LeaderboardPanel } from '../components/home/LeaderboardPanel';
import type { MapPartner } from '../components/home/PartnerMap';
import { NearbyWins } from '../components/home/NearbyWins';

// The map library is large; load it only when the home screen is opened.
const PartnerMap = React.lazy(() => import('../components/home/PartnerMap'));

const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined) || '';

const C = {
  ink: '#141414',
  orange: '#F4511E',
  green: '#2D4A3E',
  sand: '#E8DCC8',
  paper: '#F5F1E8',
  line: '#E3E0DA',
  grey: '#6E6E6E'
};

const FILTERS: { id: string; label: string; match: (cuisine: string) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'indian', label: 'Indian', match: (c) => /indian|mughlai|awadhi|kolhapuri|maharashtrian|thali|parsi|misal/i.test(c) },
  { id: 'cafe', label: 'Cafés & Bakery', match: (c) => /bakery|coffee|café|cafe|patisserie|sweets|bistro/i.test(c) },
  { id: 'dessert', label: 'Desserts', match: (c) => /dessert|patisserie|bakery|sweets|mithai|gelato|ice cream|viennoiserie|biscuit|cake/i.test(c) },
  { id: 'asian', label: 'Asian', match: (c) => /asian|japanese|thai|sushi|chinese/i.test(c) },
  { id: 'brewery', label: 'Brewery', match: (c) => /brew|beer|microbrew/i.test(c) },
  { id: 'italian', label: 'Italian', match: (c) => /italian|pizza|pasta/i.test(c) }
];

interface Venue {
  id: string;
  name: string;
  slug: string;
  cuisine: string;
  location: string;
  token: string;
  rating?: number;
  ratingCount?: number;
  offerPct?: number;
  lat?: number;
  lng?: number;
  /** Not signed up yet: shown so the map is not empty. */
  preview?: boolean;
}

export const CustomerHomePage: React.FC = () => {
  const navigate = useNavigate();
  const rawRestaurants = useRestaurantStore((s) => s.restaurants);
  const tables = useRestaurantStore((s) => s.tables);

  const [view, setView] = useState<'map' | 'list'>('map');
  const [tab, setTab] = useState<'map' | 'leaderboard' | 'profile' | 'visits'>(() => {
    // Coming back from a restaurant's menu: land on the screen the diner left (once).
    try { const t = sessionStorage.getItem('menuz_return_tab'); sessionStorage.removeItem('menuz_return_tab'); if (t === 'leaderboard' || t === 'profile' || t === 'visits') return t; } catch { /* ignore */ }
    return 'map';
  });
  const [recenterKey, setRecenterKey] = useState(0);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const AURORA = 'radial-gradient(120% 60% at 15% 0%, rgba(244,81,30,0.16), transparent 60%), radial-gradient(110% 60% at 100% 25%, rgba(45,74,62,0.22), transparent 62%), radial-gradient(100% 50% at 0% 100%, rgba(244,81,30,0.10), transparent 60%), #F5F1E8';
  const [cityOpen, setCityOpen] = useState(false);
  const [sheetH, setSheetH] = useState(0);
  const topRef = React.useRef<HTMLDivElement | null>(null);
  const [topH, setTopH] = useState(190);
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTopH(Math.round(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const sheetRef = React.useRef<HTMLElement | null>(null);
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const savedNow = useSaved();
  // Top-right picture: the signed-in diner's photo (opens Profile).
  const me = useMemo(() => { const p = getDinerProfile(); return { name: p?.name || '', avatar: p ? getExtras(p.id).avatar : undefined }; }, [tab]);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(SPLASH_DONE.v);
  const [showSplash, setShowSplash] = useState(!SPLASH_DONE.v);

  // The home screen is exactly one screen tall. The global stylesheet adds extra padding and
  // height to the page, which on iPhone let the page scroll and pushed the bottom bar
  // off-screen, so lock page scrolling while this screen is open.
  useEffect(() => {
    const html = document.documentElement;
    const prev = { o: html.style.overflow, p: html.style.paddingBottom, h: html.style.height, b: document.body.style.overflow };
    html.style.overflow = 'hidden';
    html.style.paddingBottom = '0px';
    html.style.height = '100%';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev.o;
      html.style.paddingBottom = prev.p;
      html.style.height = prev.h;
      document.body.style.overflow = prev.b;
    };
  }, []);

  // Where the diner is (the blue dot). The phone asks permission once; if it is refused, nothing breaks.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setUserLoc({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  // Global events: other parts of the app can ask for the scanner or the AI concierge.
  useEffect(() => {
    const openScanner = () => setIsScannerOpen(true);
    window.addEventListener('open-qr-scanner', openScanner);
    return () => {
      window.removeEventListener('open-qr-scanner', openScanner);
    };
  }, []);

  // Customers only ever see restaurants that have signed up with Menuz.
  const venues = useMemo<Venue[]>(
    () =>
      rawRestaurants
        .filter((r) => r && r.id && !isDishNameAsRestaurant(r) && isWorkingWithMenuz(r))
        .map((r) => {
          const first = tables.find((t) => t.restaurant_id === r.id);
          const geo = geoFor(r.slug);
          return {
            id: r.id,
            name: r.name,
            slug: r.slug,
            cuisine: r.cuisine,
            location: (r.location || 'Pune').replace(/,?\s*Pune.*$/i, '') || 'Pune',
            token: first?.public_token || `table-token-01-${r.slug}`,
            rating: geo?.google?.rating,
            ratingCount: geo?.google?.count,
            offerPct: geo?.offerPct,
            lat: geo?.lat,
            lng: geo?.lng
          };
        }),
    [rawRestaurants, tables]
  );

  const allVenues = venues;

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    return allVenues.filter((v) => f.match(v.cuisine));
  }, [allVenues, filter]);

  const mapPartners = useMemo<MapPartner[]>(
    () =>
      visible
        .filter((v) => typeof v.lat === 'number' && typeof v.lng === 'number')
        .map((v) => ({ id: v.id, name: v.name, lat: v.lat!, lng: v.lng!, rating: v.rating, offer: v.offerPct ? `${v.offerPct}%` : undefined })),
    [visible]
  );

  // Nothing is selected when the app opens: a restaurant card appears only after a pin is tapped.
  const selected = visible.find((v) => v.id === selectedId) || null;
  const onSelect = useCallback((id: string) => setSelectedId(id), []);
  const onDeselect = useCallback(() => setSelectedId(null), []);

  const openMenu = (v: Venue) => {
    try { sessionStorage.setItem('menuz_return_tab', tab); } catch { /* ignore */ }
    // From the home screen a menu is for browsing only. Ordering needs a scanned table.
    navigate(`/r/${v.slug}/menu?browse=1`);
  };

  const soon = (what: string) => {
    setNotice(`${what} is coming soon`);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const onMap = tab === 'map';
  const showMap = onMap && view === 'map' && !!MAPBOX_TOKEN;

  // Keep the recentre button just above the restaurant card, whatever its height.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el || !showMap || !selected) { setSheetH(0); return; }
    const ro = new ResizeObserver(() => setSheetH(el.getBoundingClientRect().height));
    ro.observe(el);
    setSheetH(el.getBoundingClientRect().height);
    return () => ro.disconnect();
  }, [showMap, selected?.id]);

  // Loading screen: stays until the map has drawn (or 9s at most, or straight away with no map).
  useEffect(() => {
    if (!MAPBOX_TOKEN) setMapReady(true);
    const fail = window.setTimeout(() => setMapReady(true), 9000);
    return () => window.clearTimeout(fail);
  }, []);
  useEffect(() => {
    if (!mapReady) return;
    const t = window.setTimeout(() => { setShowSplash(false); SPLASH_DONE.v = true; }, SPLASH_DONE.v ? 0 : 450);
    return () => window.clearTimeout(t);
  }, [mapReady]);
  const onMapReady = useCallback(() => setMapReady(true), []);

  return (
    <div
      className="fixed inset-0 flex flex-col w-full bg-white text-[#141414] overflow-hidden"
      style={{ fontFamily: "'Rubik', system-ui, sans-serif" }}
    >
      {showSplash && (
        <div
          role="status"
          aria-label="Loading Menuz"
          className="absolute inset-0 z-[70] flex flex-col items-center justify-center"
          style={{ background: C.green, opacity: mapReady ? 0 : 1, transition: 'opacity 400ms ease', pointerEvents: mapReady ? 'none' : 'auto' }}
        >
          <Logo variant="tagline" tone="cream" height={96} />
          <div className="mt-8 h-[3px] w-28 rounded overflow-hidden" style={{ background: 'rgba(242,230,202,0.25)' }}>
            <div className="h-full rounded animate-pulse" style={{ width: '60%', background: C.orange }} />
          </div>
          <p className="mt-3 text-[12px]" style={{ color: 'rgba(242,230,202,0.8)' }}>Finding restaurants near you…</p>
        </div>
      )}
      {/* Header */}
      <div ref={topRef} className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
      <header className="home-header flex items-center justify-between px-4 pb-2 max-w-[560px] mx-auto w-full pointer-events-none">
        <button type="button" aria-label="Menuz home" onClick={() => { setTab('map'); setView('map'); setCityOpen(false); onDeselect(); setRecenterKey((k) => k + 1); }} className="pointer-events-auto cursor-pointer active:scale-95 transition-transform"><Logo variant="icon" height={44} /></button>
        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => setCityOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={cityOpen}
            aria-label="Choose city"
            className="glass rounded-full px-4 py-1.5 flex items-center gap-1.5"
            style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 24, letterSpacing: 0.4 }}
          >
            PUNE <ChevronDown className={`w-4 h-4 transition-transform ${cityOpen ? 'rotate-180' : ''}`} style={{ color: C.grey }} aria-hidden />
          </button>
          {cityOpen && (
            <>
              <button type="button" aria-label="Close city list" className="fixed inset-0 z-10 cursor-default" onClick={() => setCityOpen(false)} />
              <div role="listbox" aria-label="Cities" className="glass-strong absolute z-20 left-1/2 -translate-x-1/2 top-[calc(100%+8px)] w-56 rounded-[22px] p-2">
                <button
                  type="button"
                  role="option"
                  aria-selected
                  onClick={() => setCityOpen(false)}
                  className="w-full flex items-center justify-between rounded-2xl px-4 py-3 glass-lens"
                >
                  <span style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 20, letterSpacing: 0.4 }}>PUNE</span>
                  <Check className="w-5 h-5" style={{ color: C.green }} />
                </button>
                <p className="px-4 pt-2 pb-1 text-[12px]" style={{ color: C.grey }}>More cities coming soon</p>
              </div>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setTab('profile')}
          aria-label="My profile"
          className="glass pointer-events-auto w-11 h-11 rounded-full overflow-hidden flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          {me.avatar ? <img src={me.avatar} alt="" className="w-full h-full object-cover" /> : me.name ? <span style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 20, color: C.green }}>{me.name.trim().charAt(0).toUpperCase()}</span> : <User className="w-5 h-5" style={{ color: C.ink }} />}
        </button>
      </header>
      <NearbyWins loc={userLoc} />

      {/* Map / List toggle */}
      {onMap && (
      <div className="glass pointer-events-auto mx-4 rounded-2xl p-1 flex gap-1 z-20 self-center max-w-[560px] mx-auto w-full" style={{ width: 'calc(100% - 2rem)' }} role="tablist">
        {(
          [
            ['map', 'Map', MapIcon],
            ['list', 'List', ListIcon]
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={view === id}
            type="button"
            onClick={() => setView(id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[13px] font-semibold"
            style={view === id ? { background: 'rgba(20,20,20,0.88)', color: '#fff', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)' } : { color: '#3A3A3A' }}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>
      )}

      {/* Filters */}
      {onMap && (
      <div className="flex gap-2 px-4 py-3 overflow-x-auto z-20 max-w-[560px] mx-auto w-full pointer-events-auto" style={{ scrollbarWidth: 'none' }}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`whitespace-nowrap text-[13px] font-semibold px-3.5 py-2 rounded-full ${filter === f.id ? 'glass-dark' : 'glass'}`}
            style={filter === f.id ? undefined : { color: '#3A3A3A' }}
          >
            {f.label}
          </button>
        ))}
      </div>
      )}
      </div>

      {/* Body */}
      <div className="absolute inset-0" style={{ background: AURORA, paddingTop: 0 }}>
        {!onMap ? (
          <div className="absolute left-0 right-0 bottom-0" style={{ top: topH }}>{tab === 'profile' ? <ProfilePanel /> : tab === 'visits' ? <VisitsPanel onOpenSlug={(slug) => { const v = allVenues.find((x) => x.slug === slug); if (v) openMenu(v as any); }} /> : <LeaderboardPanel venues={allVenues} onOpenVenue={openMenu} />}</div>
        ) : showMap ? (
          <Suspense fallback={null}>
            <PartnerMap token={MAPBOX_TOKEN} partners={mapPartners} selectedId={selected?.id ?? null} onSelect={onSelect} onDeselect={onDeselect} recenterKey={recenterKey} userLocation={userLoc} onReady={onMapReady} />
          </Suspense>
        ) : (
          <div className="mz-scroll-root absolute inset-0 overflow-y-auto p-4 pb-28 space-y-3 [&>*]:max-w-[560px] [&>*]:mx-auto [&>*]:block" style={{ paddingTop: topH + 8 }}>
            {visible.length === 0 && (
              <p className="text-center text-sm pt-10" style={{ color: C.grey }}>
                No partner restaurants match this filter yet.
              </p>
            )}
            {visible.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => openMenu(v)}
                className="glass-strong w-full text-left rounded-[22px] p-4 flex items-center justify-between"
              >
                <div>
                  <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 20, letterSpacing: 0.3 }}>{v.name.toUpperCase()}</p>
                  <p className="text-xs mt-1" style={{ color: C.grey }}>
                    {v.cuisine} · {v.location}
                  </p>
                </div>
                {typeof v.rating === 'number' && (
                  <span className="text-xs font-semibold px-2 py-1 rounded-md" style={{ background: C.green, color: '#fff' }}>
                    ★ {v.rating.toFixed(1)}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Selected restaurant sheet */}
      {showMap && selected && (
        <section
          ref={sheetRef}
          className="glass-sheet absolute z-30 rounded-t-[28px] px-4 pt-2.5 pb-3 w-full max-w-[560px]"
          style={{ bottom: 'calc(76px + max(env(safe-area-inset-bottom, 0px), 16px))', left: '50%', transform: 'translateX(-50%)' }}
          aria-label={`${selected.name} details`}
        >
          <div className="w-10 h-1 rounded mx-auto mb-3" style={{ background: '#DEDAD2' }} />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 21, letterSpacing: 0.3 }}>
                {selected.name.toUpperCase()}
              </p>
              <p className="text-[12px] mt-0.5" style={{ color: C.grey }}>
                {selected.cuisine} · {selected.location}
              </p>
            </div>
            <button
              type="button"
              onClick={() => togglePlace({ id: selected.id, slug: selected.slug, name: selected.name, cuisine: selected.cuisine, location: selected.location })}
              aria-label={savedNow.places.some((p) => p.id === selected.id) ? 'Remove from saved' : 'Save this restaurant'}
              aria-pressed={savedNow.places.some((p) => p.id === selected.id)}
              className="glass shrink-0 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
            >
              <Heart className="w-5 h-5" style={{ color: C.orange }} fill={savedNow.places.some((p) => p.id === selected.id) ? C.orange : 'none'} />
            </button>
            {typeof selected.rating === 'number' ? (
              <div className="shrink-0 rounded-xl px-3 py-1.5 text-center border" style={{ borderColor: C.line }}>
                <p className="flex items-center gap-1 text-[17px] font-semibold" style={{ color: C.green }}>
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden /> {selected.rating.toFixed(1)}
                </p>
                <p className="text-[9px] tracking-[0.12em] font-semibold" style={{ color: C.grey }}>
                  GOOGLE{selected.ratingCount ? ` · ${selected.ratingCount}` : ' · APPROX.'}
                </p>
              </div>
            ) : (
              <p className="shrink-0 text-[10px] tracking-[0.1em] font-semibold pt-1" style={{ color: '#A39D8E' }}>
                NO RATING YET
              </p>
            )}
          </div>
          {selected.offerPct ? (
            <p className="mt-2.5 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold" style={{ background: '#FDE5DD', color: '#B83A12' }}>
              {selected.offerPct}% off
              <span className="text-[9px] tracking-[0.12em] font-semibold" style={{ color: '#9A6A58' }}>SAMPLE OFFER</span>
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => openMenu(selected)}
            className="w-full mt-3 py-3.5 rounded-xl text-[14px] font-medium"
            style={{ background: C.ink, color: '#fff' }}
          >
            View menu
          </button>
        </section>
      )}

      {/* Recentre button */}
      {showMap && (
        <button
          type="button"
          onClick={() => {
            if (!userLoc && typeof navigator !== 'undefined' && navigator.geolocation) {
              navigator.geolocation.getCurrentPosition((p) => setUserLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {});
            }
            setRecenterKey((k) => k + 1);
          }}
          aria-label="Recentre map"
          title="Recentre map"
          className="glass absolute z-30 w-11 h-11 rounded-full flex items-center justify-center"
          style={{
            right: 'max(12px, calc(50% - 280px + 12px))',
            bottom: `calc(76px + max(env(safe-area-inset-bottom, 0px), 16px) + ${selected ? sheetH + 10 : 12}px)`,
          }}
        >
          <LocateFixed className="w-[18px] h-[18px]" style={{ color: C.ink }} aria-hidden />
        </button>
      )}

      {/* "Coming soon" toast */}
      {notice && (
        <div
          role="status"
          className="absolute left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-[13px]"
          style={{ bottom: 190, background: C.ink, color: '#fff' }}
        >
          {notice}
        </div>
      )}

      {/* Bottom bar */}
      <nav className="glass-dock absolute z-40 left-3 right-3 mx-auto max-w-[544px] py-1.5" style={{ bottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' }} aria-label="Main">
        <div className="grid items-end max-w-[560px] mx-auto w-full" style={{ gridTemplateColumns: 'minmax(0,1fr) 88px minmax(0,1fr)' }}>
        <div className="grid grid-cols-2 items-end">
        <NavItem label="Map" icon={<MapIcon className="w-5 h-5" />} active={tab === 'map'} onClick={() => { setTab('map'); setView('map'); }} />
        <NavItem label="My visits" icon={<Utensils className="w-5 h-5" />} active={tab === 'visits'} onClick={() => setTab('visits')} />
        </div>
        <div className="flex flex-col items-center" style={{ width: 88 }}>
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            aria-label="Scan table QR code"
            className="relative flex items-center justify-center rounded-full"
            style={{
              color: '#fff',
              // Big and floating normally; the same size as the other buttons while a restaurant card is open.
              width: selected ? 44 : 68,
              height: selected ? 44 : 68,
              marginTop: selected ? 2 : -26,
              background: 'rgba(244,81,30,0.92)',
              boxShadow: selected
                ? 'inset 0 1px 0 rgba(255,255,255,.5), 0 3px 8px rgba(244,81,30,.3), 0 0 0 0px rgba(255,255,255,.7)'
                : 'inset 0 1px 0 rgba(255,255,255,.55), 0 8px 22px rgba(244,81,30,.45), 0 0 0 4px rgba(255,255,255,.7)',
              transition: 'width .38s cubic-bezier(.16,1,.3,1), height .38s cubic-bezier(.16,1,.3,1), margin-top .38s cubic-bezier(.16,1,.3,1), box-shadow .38s ease'
            }}
          >
            {!selected && <span className="absolute inset-0 rounded-full animate-ping" style={{ background: C.orange, opacity: 0.18 }} aria-hidden />}
            <QrCode className="relative" style={{ width: selected ? 22 : 30, height: selected ? 22 : 30, transition: 'width .38s cubic-bezier(.16,1,.3,1), height .38s cubic-bezier(.16,1,.3,1)' }} />
          </button>
          <span className="text-[10px] font-semibold mt-1" style={{ color: C.orange }}>
            Scan
          </span>
        </div>
        <div className="grid grid-cols-2 items-end">
        <NavItem label="Leaderboard" icon={<Trophy className="w-5 h-5" />} active={tab === 'leaderboard'} onClick={() => setTab('leaderboard')} />
        <NavItem label="Profile" icon={<User className="w-5 h-5" />} active={tab === 'profile'} onClick={() => setTab('profile')} />
        </div>
        </div>
      </nav>

      {isScannerOpen && <QrScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} />}

    </div>
  );
};

/** The loading screen is only for opening the app. Once it has been shown (or the app opened straight on a menu), it never returns. */
const SPLASH_DONE = { v: !/^#?\/?$/.test(typeof window !== 'undefined' ? window.location.hash : '') };

const NavItem: React.FC<{ label: string; icon: React.ReactNode; active?: boolean; onClick: () => void }> = ({
  label,
  icon,
  active,
  onClick
}) => (
  <button
    type="button"
    onClick={onClick}
    className="min-w-0 flex items-center justify-center py-0.5"
    style={{ color: active ? C.orange : '#4A4A4A', fontWeight: active ? 600 : 500 }}
  >
    <span className={`flex flex-col items-center gap-1 text-[10px] px-3.5 py-1.5 ${active ? 'glass-lens' : ''}`}>
      {icon}
      {label}
    </span>
  </button>
);
