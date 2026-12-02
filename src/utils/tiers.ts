/**
 * Diner levels. A diner moves up when they have BOTH enough visits AND enough reviews.
 * The numbers below are first guesses (to be decided); change them here and the whole app follows.
 * A "review" = a Google review posted through Menuz, or a Menuz star rating given.
 */
export interface Tier {
  id: 'taster' | 'regular' | 'gourmand' | 'legend';
  name: string;
  visits: number;
  reviews: number;
  /** Metal colours for the badge: highlight, body, shadow. */
  colors: [string, string, string];
  /** Rim colours (top, bottom). */
  rim: [string, string];
  /** Soft glow colour around the badge. */
  glow: string;
  blurb: string;
}

export const TIERS: Tier[] = [
  { id: 'taster', name: 'Taster', visits: 2, reviews: 1, colors: ['#FFD3A3', '#D9843B', '#7A3E12'], rim: ['#FFE6C7', '#8A4A1A'], glow: 'rgba(217,132,59,.55)', blurb: 'You have started your Menuz journey.' },
  { id: 'regular', name: 'Regular', visits: 6, reviews: 3, colors: ['#FFFFFF', '#C3CAD3', '#6B7480'], rim: ['#FFFFFF', '#8D96A1'], glow: 'rgba(160,172,188,.6)', blurb: 'A familiar face at Pune\'s best tables.' },
  { id: 'gourmand', name: 'Gourmand', visits: 12, reviews: 8, colors: ['#FFF3B0', '#F0B429', '#8F5B00'], rim: ['#FFF9D6', '#A56A00'], glow: 'rgba(240,180,41,.65)', blurb: 'Your taste guides other diners.' },
  { id: 'legend', name: 'Legend', visits: 25, reviews: 15, colors: ['#6CF0B8', '#12835C', '#053527'], rim: ['#FFC76B', '#F4511E'], glow: 'rgba(244,81,30,.6)', blurb: 'The very top of the Menuz table.' }
];

/** The highest tier the diner has earned, or null if none yet. */
export function tierFor(visits: number, reviews: number): Tier | null {
  let got: Tier | null = null;
  for (const t of TIERS) if (visits >= t.visits && reviews >= t.reviews) got = t;
  return got;
}

export function nextTier(current: Tier | null): Tier | null {
  const i = current ? TIERS.findIndex((t) => t.id === current.id) : -1;
  return TIERS[i + 1] || null;
}

// ── On-this-phone activity record (moves to the server with accounts) ──
export interface Activity {
  type: 'google' | 'rating';
  restaurantId: string;
  restaurantName: string;
  stars?: number;
  at: number;
}
const KEY = 'menuz_activity_v1';

export function getActivity(): Activity[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function recordActivity(a: Omit<Activity, 'at'>) {
  try { localStorage.setItem(KEY, JSON.stringify([{ ...a, at: Date.now() }, ...getActivity()].slice(0, 500))); } catch { /* ignore */ }
}
