import { serverFeatures } from '../lib/serverSync';

/**
 * Which restaurants have which paid features switched on.
 * When the restaurant app and server exist, these come from each restaurant's plan instead of this list.
 */

/** Restaurants with the Saरा AI subscription (Chef AI / AI sommelier in their menu). */
export const SARA_AI_RESTAURANTS = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

/** Live trivia is shown all the time for these while the restaurant app is built (to show owners how it looks). Remove when owners can start trivia themselves. */
export const TRIVIA_ALWAYS_ON = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

// The server (set by Menuz HQ) decides once it has answered; the lists below are only the fallback until then.
export const hasSaraAi = (slug?: string) => {
  const f = serverFeatures(slug);
  if (f) return !!f.sara_ai;
  return !!slug && SARA_AI_RESTAURANTS.includes(slug);
};

/**
 * Table Order (ordering from the table) is a paid feature. For now it is open to every restaurant.
 * Later, list only the restaurants that sign up for it, for example ['le-plaisir'].
 */
export const TABLE_ORDER_RESTAURANTS = 'all' as 'all' | string[];
export const hasTableOrder = (slug?: string): boolean => {
  const f = serverFeatures(slug);
  if (f && typeof f.table_order === 'boolean') return f.table_order;
  const list = TABLE_ORDER_RESTAURANTS;
  return list === 'all' || (!!slug && list.includes(slug));
};

/**
 * Sara's new chat is on trial at one restaurant, for the owner only: open its menu with ?browse=1&sara=trial (sara=off ends it).
 * The phone remembers it, so scanning a table's QR code afterwards brings her to that table.
 */
export const SARA_TRIAL_SLUG = 'le-plaisir';
export const isSaraTrial = (slug?: string): boolean => {
  if (slug !== SARA_TRIAL_SLUG || typeof window === 'undefined') return false;
  try {
    // Pages live after a # in the address, so the link may carry it on either side.
    const asked = /[?&]sara=(\w+)/.exec(window.location.search + window.location.hash)?.[1];
    if (asked) localStorage.setItem('menuz_sara', asked);
    return localStorage.getItem('menuz_sara') === 'trial';
  } catch {
    return false;
  }
};
