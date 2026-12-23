/**
 * Which restaurants have which paid features switched on.
 * When the restaurant app and server exist, these come from each restaurant's plan instead of this list.
 */

/** Restaurants with the Saरा AI subscription (Chef AI / AI sommelier in their menu). */
export const SARA_AI_RESTAURANTS = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

/** Live trivia is shown all the time for these while the restaurant app is built (to show owners how it looks). Remove when owners can start trivia themselves. */
export const TRIVIA_ALWAYS_ON = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

export const hasSaraAi = (slug?: string) => !!slug && SARA_AI_RESTAURANTS.includes(slug);

/**
 * Table Order (ordering from the table) is a paid feature. For now it is open to every restaurant.
 * Later, list only the restaurants that sign up for it, for example ['le-plaisir'].
 */
export const TABLE_ORDER_RESTAURANTS = 'all' as 'all' | string[];
export const hasTableOrder = (slug?: string): boolean => {
  const list = TABLE_ORDER_RESTAURANTS;
  return list === 'all' || (!!slug && list.includes(slug));
};

/** Sara's new chat is on trial at one restaurant, for the owner only: add ?sara=trial to its menu link (?sara=off ends it). */
export const SARA_TRIAL_SLUG = 'le-plaisir';
export const isSaraTrial = (slug?: string): boolean => {
  if (slug !== SARA_TRIAL_SLUG || typeof window === 'undefined') return false;
  try {
    // Pages live after a # in the address, so the link may carry it on either side.
    const asked = /[?&]sara=(\w+)/.exec(window.location.search + window.location.hash)?.[1];
    if (asked) sessionStorage.setItem('menuz_sara', asked);
    return sessionStorage.getItem('menuz_sara') === 'trial';
  } catch {
    return false;
  }
};
