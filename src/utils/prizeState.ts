/**
 * Small, on-this-phone memory of what a diner has done at a restaurant today, and the prizes they
 * have won. When accounts and the server exist, this moves there (so it follows the diner across
 * phones); the screens that use it will not need to change.
 */
const today = () => new Date().toISOString().slice(0, 10);
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

export const flag = {
  reviewed: (rid: string) => get(`menuz_reviewed:${rid}`) === today(),
  setReviewed: (rid: string) => set(`menuz_reviewed:${rid}`, today()),
  billPaid: (rid: string) => get(`menuz_bill_paid:${rid}`) === today(),
  setBillPaid: (rid: string) => set(`menuz_bill_paid:${rid}`, today()),
  rated: (rid: string) => get(`menuz_rated:${rid}`) === today(),
  setRated: (rid: string) => set(`menuz_rated:${rid}`, today()),
  spun: (rid: string) => get(`menuz_spun:${rid}`) === today(),
  setSpun: (rid: string) => set(`menuz_spun:${rid}`, today()),
  scratched: (rid: string) => get(`menuz_scratched:${rid}`) === today(),
  setScratched: (rid: string) => set(`menuz_scratched:${rid}`, today())
};

export interface Prize {
  id: string;
  restaurantId: string;
  restaurantName: string;
  title: string;
  code: string;
  kind: 'wheel' | 'scratch';
  wonAt: string;
  expiresAt: string;
  used?: boolean;
}

const PRIZE_KEY = 'menuz_prizes_v1';
export const PRIZE_VALID_DAYS = 10;

export function getPrizes(): Prize[] {
  try {
    return JSON.parse(localStorage.getItem(PRIZE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function addPrize(p: Omit<Prize, 'id' | 'wonAt' | 'expiresAt'>): Prize {
  const now = Date.now();
  const prize: Prize = { ...p, id: `prize-${now}-${Math.random().toString(36).slice(2, 6)}`, wonAt: new Date(now).toISOString(), expiresAt: new Date(now + PRIZE_VALID_DAYS * 86400000).toISOString() };
  set(PRIZE_KEY, JSON.stringify([prize, ...getPrizes()]));
  return prize;
}

export function newCode(prefix = 'MZ'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${s}`;
}
