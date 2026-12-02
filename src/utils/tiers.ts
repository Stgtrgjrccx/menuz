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
  /** Two colours for the badge (light to dark). */
  colors: [string, string];
  blurb: string;
}

export const TIERS: Tier[] = [
  { id: 'taster', name: 'Taster', visits: 2, reviews: 1, colors: ['#E3A26B', '#A5601F'], blurb: 'You have started your Menuz journey.' },
  { id: 'regular', name: 'Regular', visits: 6, reviews: 3, colors: ['#D5DAE0', '#7E8791'], blurb: 'A familiar face at Pune\'s best tables.' },
  { id: 'gourmand', name: 'Gourmand', visits: 12, reviews: 8, colors: ['#F2C74E', '#B07A12'], blurb: 'Your taste guides other diners.' },
  { id: 'legend', name: 'Legend', visits: 25, reviews: 15, colors: ['#F4511E', '#2D4A3E'], blurb: 'The very top of the Menuz table.' }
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
