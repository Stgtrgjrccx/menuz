import { cloudSyncManager } from '../../lib/cloudSyncManager';

export type SaraMoment = 'chat' | 'added' | 'served' | 'checkout';
export interface SaraCard { dishId: string; reason: string }
export interface SaraGuest { name?: string; veg?: boolean; lastDish?: string; lastRestaurant?: string }
export interface SaraRequest {
  slug: string;
  message?: string;
  moment: SaraMoment;
  cart: { id: string; qty: number }[];
  history: { role: 'sara' | 'guest'; text: string }[];
  declined: string[];
  declineCount: number;
  lastOfferId: string | null;
  offered: string[];
  unavailable: string[];
  profile: SaraGuest;
}
export interface SaraReply {
  text: string;
  cards: SaraCard[];
  callWaiter: boolean;
  declinedLast: boolean;
  chips: string[];
  offerId: string | null;
  source: 'model' | 'fallback' | 'waiter';
}

/** What she says if our own server cannot be reached. She never shows an error. */
const UNREACHABLE: SaraReply = {
  text: "I'm having a little trouble just now, and I'd rather not keep you waiting. Shall I call someone over?",
  cards: [], callWaiter: true, declinedLast: false, chips: [], offerId: null, source: 'waiter',
};

export async function askSara(request: SaraRequest): Promise<SaraReply> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const base = cloudSyncManager.resolveApiUrl();
    if (!base) return UNREACHABLE;
    const res = await fetch(`${base.replace(/\/+$/, '')}/api/sara/chat`, {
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
