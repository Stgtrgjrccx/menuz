/**
 * Which restaurants have which paid features switched on.
 * When the restaurant app and server exist, these come from each restaurant's plan instead of this list.
 */

/** Restaurants with the Saरा AI subscription (Chef AI / AI sommelier in their menu). */
export const SARA_AI_RESTAURANTS = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

/** Live trivia is shown all the time for these while the restaurant app is built (to show owners how it looks). Remove when owners can start trivia themselves. */
export const TRIVIA_ALWAYS_ON = ['le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale'];

export const hasSaraAi = (slug?: string) => !!slug && SARA_AI_RESTAURANTS.includes(slug);
