import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronLeft, Copy, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { useRestaurantStore, isDishNameAsRestaurant } from '../store/restaurantStore';
import { BLANK_RESTAURANT } from '../data/seedData';
import { googleReviewUrl } from '../utils/googleReview';
import { flag } from '../utils/prizeState';
import { recordActivity } from '../utils/tiers';
import { buildReview, dishTags, GENERIC_TAGS, ReviewTag } from '../lib/simpleReview';
import { PrizeWheelModal } from '../components/menu/PrizeWheelModal';

/**
 * Google review in three easy steps: tap what you liked, check the review we wrote, copy it and post.
 * The page shows one step at a time, with one big button, so there is never a question of what to tap.
 */
const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', cream: '#F5F1E8', line: 'rgba(20,20,20,0.10)' };
const MAX_TAGS = 3;

export const GoogleReviewGeneratorPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { restaurantSlug } = useParams<{ restaurantSlug?: string }>();
  const rawRestaurants = useRestaurantStore((s) => s.restaurants);
  const currentRestaurant = useRestaurantStore((s) => s.restaurant);
  const menuItems = useRestaurantStore((s) => s.menuItems);
  const challenges = useRestaurantStore((s) => s.challenges);

  const venue = useMemo(() => {
    const list = rawRestaurants.filter((r) => r && r.id && !isDishNameAsRestaurant(r) && r.slug);
    return list.find((r) => r.slug === restaurantSlug) || list.find((r) => r.slug === currentRestaurant?.slug) || list[0] || BLANK_RESTAURANT;
  }, [rawRestaurants, restaurantSlug, currentRestaurant]);

  const [shuffle, setShuffle] = useState(0);
  const tags = useMemo<ReviewTag[]>(() => {
    const stars = menuItems.filter((m) => m.restaurant_id === venue.id && m.is_available !== false);
    const best = [...stars.filter((m: any) => m.is_signature || m.is_bestseller || m.is_chef_recommended), ...stars].map((m) => m.name);
    const names = [...new Set(best)].slice(0, 2);
    const pool = [...GENERIC_TAGS];
    // "Show different ideas" rotates the list so the diner sees fresh suggestions.
    const k = shuffle % pool.length;
    const rotated = [...pool.slice(k), ...pool.slice(0, k)];
    return [...dishTags(names), ...rotated].slice(0, 8);
  }, [menuItems, venue.id, shuffle]);

  const [custom, setCustom] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [variation, setVariation] = useState(0);
  const [copied, setCopied] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);

  const allTags = useMemo(() => [...dishTags(menuItems.filter((m) => m.restaurant_id === venue.id && m.is_available !== false).map((m) => m.name).slice(0, 2)), ...GENERIC_TAGS], [menuItems, venue.id]);
  const chosen = allTags.filter((t) => picked.includes(t.id));
  const baseDraft = useMemo(() => buildReview(venue.name, chosen, variation), [venue.name, picked, variation]);
  const draft = custom.trim() ? `${baseDraft} ${custom.trim()}` : baseDraft;
  const challenge = challenges.find((c) => c.restaurant_id === venue.id && c.is_active) || null;
  const reviewed = flag.reviewed(venue.id);
  const spun = flag.spun(venue.id);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX_TAGS ? p : [...p, id]));

  const copyAndOpen = async () => {
    try { await navigator.clipboard?.writeText(draft); } catch {}
    setCopied(true);
    window.open(googleReviewUrl(venue), '_blank', 'noopener');
    setStep(3);
  };

  const back = () => {
    if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3);
    else if ((window.history.state as any)?.idx > 0) navigate(-1);
    else navigate(`/r/${venue.slug}/menu${location.search}`);
  };

  const Big: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode; tone?: 'orange' | 'ink' }> = ({ onClick, disabled, children, tone = 'orange' }) => (
    <button type="button" onClick={onClick} disabled={disabled} className="w-full py-4 rounded-2xl text-white font-semibold text-[17px] disabled:opacity-40 flex items-center justify-center gap-2 active:scale-[0.99] transition-transform" style={{ background: tone === 'orange' ? C.orange : C.ink }}>
      {children}
    </button>
  );

  return (
    <div className="min-h-[100dvh] flex flex-col bg-white text-[#141414]" style={{ fontFamily: "'Rubik', system-ui, sans-serif" }}>
      {/* Top bar */}
      <header className="glass-strong glass-bar sticky top-0 z-30" style={{ paddingTop: 'calc(var(--mz-top) + 10px)' }}>
        <div className="max-w-md mx-auto px-4 pb-3 flex items-center gap-3">
          <button type="button" onClick={back} aria-label="Back" className="h-11 pl-2 pr-4 rounded-full flex items-center gap-1 font-semibold text-[15px]" style={{ background: C.cream }}>
            <ChevronLeft className="w-5 h-5" /> Back
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-[0.12em]" style={{ color: C.orange }}>GOOGLE REVIEW</p>
            <p className="font-semibold truncate">{venue.name}</p>
          </div>
        </div>
        <div className="max-w-md mx-auto px-4 pb-3 flex gap-2" aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-1.5 flex-1 rounded-full" style={{ background: n <= step ? C.orange : '#E9E4D8' }} />
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-5 pb-40">
        {step === 1 && (
          <section>
            <h1 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 38, lineHeight: 1.05 }}>WHAT DID YOU LOVE?</h1>
            <p className="mt-2 text-[15px]" style={{ color: C.grey }}>Tap up to {MAX_TAGS}. We'll write the review for you.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {tags.map((t) => {
                const on = picked.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggle(t.id)}
                    aria-pressed={on}
                    className="min-h-[64px] px-3 py-3 rounded-2xl text-left font-semibold text-[15px] leading-tight flex items-center justify-between gap-2 border-2 transition-colors"
                    style={on ? { background: C.green, color: '#fff', borderColor: C.green } : { background: '#fff', color: C.ink, borderColor: C.line }}
                  >
                    <span>{t.label}</span>
                    {on && <Check className="w-5 h-5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setShuffle((n) => n + 3)} className="mt-4 flex items-center gap-2 text-[15px] font-semibold px-1 py-2" style={{ color: C.green }}>
              <RefreshCw className="w-4 h-4" /> Show different ideas
            </button>
          </section>
        )}

        {step === 2 && (
          <section>
            <h1 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 38, lineHeight: 1.05 }}>YOUR REVIEW IS READY</h1>
            <p className="mt-2 text-[15px]" style={{ color: C.grey }}>Read it. Happy with it? Copy it and post it on Google.</p>
            <div className="mt-5 rounded-2xl p-5" style={{ background: C.cream }}>
              <p className="text-[17px] leading-relaxed" data-testid="draft">{draft}</p>
            </div>
            <button type="button" onClick={() => setVariation((v) => v + 1)} className="glass mt-3 w-full flex items-center justify-center gap-2 text-[16px] font-semibold rounded-2xl py-3.5" style={{ color: C.green }}>
              <RefreshCw className="w-5 h-5" /> Write it again
            </button>
            <label htmlFor="custom-words" className="mt-6 block text-[15px] font-semibold">Add your own words <span style={{ color: C.grey }} className="font-normal">(optional)</span></label>
            <textarea
              id="custom-words"
              value={custom}
              onChange={(e) => setCustom(e.target.value.slice(0, 300))}
              rows={3}
              placeholder="Anything else you'd like to say about your visit"
              className="mt-2 w-full rounded-2xl p-4 text-[16px] leading-snug outline-none border-2 focus:border-[#2D4A3E]"
              style={{ borderColor: C.line, background: '#fff' }}
            />
            <p className="mt-1 text-[12px] text-right" style={{ color: C.grey }}>{custom.length}/300</p>
          </section>
        )}

        {step === 3 && (
          <section>
            <h1 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 38, lineHeight: 1.05 }}>NOW POST IT ON GOOGLE</h1>
            <p className="mt-2 text-[15px]" style={{ color: C.grey }}>
              {copied ? 'Your review is copied. ' : ''}Google just opened in a new tab.
            </p>
            <ol className="mt-5 space-y-3">
              {['Go to the Google tab.', 'Tap the stars you want to give.', 'Paste your review and tap Post.'].map((t, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl p-4" style={{ background: C.cream }}>
                  <span className="w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold shrink-0" style={{ background: C.green }}>{i + 1}</span>
                  <span className="text-[16px] font-medium">{t}</span>
                </li>
              ))}
            </ol>
            <button type="button" onClick={copyAndOpen} className="mt-4 flex items-center gap-2 text-[15px] font-semibold px-1 py-2" style={{ color: C.green }}>
              <ExternalLink className="w-4 h-4" /> Google didn't open? Tap to open it again
            </button>
          </section>
        )}
      </main>

      {/* One big action, always at the bottom */}
      <div className="glass-strong glass-bar fixed bottom-0 left-0 right-0 z-30" style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)' }}>
        <div className="max-w-md mx-auto px-4 pt-3 space-y-2">
          {step === 1 && (
            <Big onClick={() => setStep(2)} disabled={picked.length === 0}>
              {picked.length === 0 ? 'Pick at least one' : 'Next'}
            </Big>
          )}
          {step === 2 && (
            <Big onClick={copyAndOpen}>
              <Copy className="w-5 h-5" /> Copy &amp; open Google
            </Big>
          )}
          {step === 3 && (
            <Big
              tone="ink"
              onClick={() => {
                if (!flag.reviewed(venue.id)) recordActivity({ type: 'google', restaurantId: venue.id, restaurantName: venue.name });
                flag.setReviewed(venue.id);
                if (!flag.spun(venue.id)) setWheelOpen(true);
                else navigate(`/r/${venue.slug}/menu${location.search}`);
              }}
            >
              <Sparkles className="w-5 h-5" /> {spun ? 'I posted it. Back to the menu' : 'I posted it. Spin to win'}
            </Big>
          )}
        </div>
      </div>

      <PrizeWheelModal
        isOpen={wheelOpen}
        onClose={() => { setWheelOpen(false); navigate(`/r/${venue.slug}/menu${location.search}`); }}
        restaurantId={venue.id}
        restaurantName={venue.name}
        challenge={challenge}
        slug={venue.slug}
        tableToken={new URLSearchParams(location.search).get('t') || useRestaurantStore.getState().activeTable?.public_token || ''}
      />
    </div>
  );
};

export default GoogleReviewGeneratorPage;
