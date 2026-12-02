/**
 * The link that sends a diner to a restaurant's Google review box.
 *
 * Only real, checkable links are used:
 *   1. the restaurant's Google Place ID (it always starts with "ChIJ"), or
 *   2. a Google review link the restaurant gave us (search.google.com/local/writereview?placeid=ChIJ...
 *      or a g.page/r/.../review short link).
 * If neither exists yet, we open Google Search for that exact restaurant. Google then shows the
 * restaurant's own card with a "Write a review" button. That is never a Maps list of other places,
 * and it never needs a made-up ID. Never link to a Maps search.
 */
export interface GoogleReviewSource {
  name: string;
  location?: string;
  address?: string;
  google_place_id?: string;
  google_place_url?: string;
}

const PLACE_ID = /^ChIJ[A-Za-z0-9_-]{10,}$/;

export function googleReviewUrl(r: GoogleReviewSource): string {
  const id = (r.google_place_id || '').trim();
  if (PLACE_ID.test(id)) return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(id)}`;

  const given = (r.google_place_url || '').trim();
  const m = given.match(/^https:\/\/search\.google\.com\/local\/writereview\?placeid=([^&#\s]+)/i);
  if (m && PLACE_ID.test(decodeURIComponent(m[1]))) return given;
  if (/^https:\/\/g\.page\/r\/[A-Za-z0-9_-]+\/review\/?$/i.test(given)) return given;

  // Same page Google shows for "<restaurant> reviews": the restaurant's own card with its Reviews tab.
  return `https://www.google.com/search?q=${encodeURIComponent(`${r.name} reviews`)}`;
}

/** True when we have a direct link to the review box (not just the search fallback). */
export function hasDirectReviewLink(r: GoogleReviewSource): boolean {
  return googleReviewUrl(r).includes('google.com/local/writereview') || googleReviewUrl(r).includes('g.page/r/');
}
