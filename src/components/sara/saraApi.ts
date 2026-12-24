
export type SaraMoment = 'chat' | 'added' | 'served' | 'checkout';
export interface SaraCard { dishId: string; reason: string }
export interface SaraGuest { name?: string; veg?: boolean; lastDish?: string; lastRestaurant?: string }
/** What she keeps in mind for the visit. The server updates it; the app only holds it. */
export interface SaraMemory { declined: string[]; declineCount: number; offered: string[]; lastOfferId: string | null; sinceOffer: number; veg: boolean; careful: boolean;
  /** Every dish shown this visit, and what the guest is looking for. */
  seen?: string[]; wants?: { kind: string | null; text: string } | null }
export interface SaraRequest extends SaraMemory {
  slug: string;
  message?: string;
  moment: SaraMoment;
  cart: { id: string; qty: number; sent?: boolean }[];
  /** At a real table: the dishes staff have just served. */
  served?: string[];
  history: { role: 'sara' | 'guest'; text: string }[];
  /** Dishes on the last cards she showed, so "that one" makes sense to her. */
  shown: string[];
  unavailable: string[];
  /** Today's price of every dish on the menu. */
  prices: Record<string, number>;
  profile: SaraGuest;
}
export interface SaraReply {
  text: string;
  cards: SaraCard[];
  callWaiter: boolean;
  declinedLast: boolean;
  chips: string[];
  offerId: string | null;
  add: { dishId: string; qty: number }[];
  memory?: SaraMemory;
  source: 'model' | 'fallback' | 'waiter' | 'fixed';
  unreachable?: boolean;
}

/** Sara's own small server (sara-server.js). Empty until it is set up for the live site. */
const base = (window.location.hostname === 'localhost' ? 'http://localhost:4000' : (import.meta.env.VITE_SARA_API_URL as string | undefined) || '').replace(/\/+$/, '');

/** A free server sleeps when nobody uses it, so wake it as soon as the menu opens. */
let awake: Promise<unknown> = Promise.resolve();
export const wakeSara = () => { if (base) awake = fetch(`${base}/health`, { mode: 'no-cors' }).catch(() => {}); };

/** What she says if our own server cannot be reached. She never shows an error. */
const UNREACHABLE: SaraReply = {
  text: "My apologies, I can't help just now. Shall I call someone?",
  cards: [], callWaiter: true, declinedLast: false, chips: [], add: [], offerId: null, source: 'waiter', unreachable: true,
};

export async function askSara(request: SaraRequest): Promise<SaraReply> {
  await Promise.race([awake, new Promise((r) => setTimeout(r, 45_000))]); // still waking up: keep thinking rather than fail
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 11500);
  try {
    if (!base) return UNREACHABLE;
    const res = await fetch(`${base}/api/sara/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: abort.signal,
    });
    return res.ok ? await res.json() : UNREACHABLE;
  } catch {
    return UNREACHABLE;
  } finally {
    clearTimeout(timer);
  }
}
