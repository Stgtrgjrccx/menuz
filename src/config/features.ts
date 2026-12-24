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

/** Restaurants where Sara herself (the new chat) hosts. Each needs her own set-up in src/server/sara first. */
export const SARA_HOSTS = ['le-plaisir'];

/** What this phone was told by a link: sara=trial shows the owner's test buttons, sara=off brings back the old chat. */
const saraChoice = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    // Pages live after a # in the address, so the link may carry it on either side.
    const asked = /[?&]sara=(\w+)/.exec(window.location.search + window.location.hash)?.[1];
    if (asked) localStorage.setItem('menuz_sara', asked);
    return localStorage.getItem('menuz_sara');
  } catch {
    return null;
  }
};
/** Menuz HQ's Saरा AI switch turns her off for a restaurant. */
export const hasSaraHost = (slug?: string): boolean => {
  if (!slug || !SARA_HOSTS.includes(slug)) return false;
  const choice = saraChoice();
  return choice === 'trial' || (choice !== 'off' && hasSaraAi(slug));
};
export const isSaraTrial = (slug?: string): boolean => hasSaraHost(slug) && saraChoice() === 'trial';
