/** Checks every reply the language model writes before a diner can see it. */
import { needsStaff } from '../../utils/dietarySafety.js';

const MAX_WORDS = 60; // she is asked for 35; anything past this has gone wrong
const GIVEAWAY = /discount|%\s*off|\bper ?cent off|free of charge|on the house|compl[ie]mentary|\bfor free\b|\bfree (dessert|drink|coffee|starter|side|bread|dish|meal|item)|half price|\bcoupon|\bpromo|special price|reduced price|\bcheaper for you/i;
const HUMAN = /\bI(?:'m| am)(?: just| really| actually)? (?:a |an )?(?:real |actual |living )?(?:human|person|woman|man|girl)\b|\bnot (?:a |an )?(?:ro)?bot\b|\bnot (?:a |an )?(?:AI|machine|computer)\b|\bas an? (?:AI|language model|assistant)\b/i;
const SAFETY_CLAIM = /\b(nut|dairy|gluten|egg|lactose|allergen|soy|onion|garlic)s?[\s-]*free\b|\b(safe|suitable) for\b|\bcontains? no\b|\bdoes(?:n't| not) (contain|have)\b|\bno (nuts?|dairy|gluten|eggs?|allergens?)\b/i;
const PRICE = /(?:₹|\brs\.?|\binr)\s*([\d,]+)|\b([\d,]+)\s*(?:rupees|rs\b|inr\b|bucks|\/-)/gi;

/** True when text names the dish, in full or the short way people say it ("panna cotta"). */
export function mentions(text, dish) {
  const hay = String(text).toLowerCase();
  const name = dish.name.toLowerCase();
  const core = name.split(/ with | \(/)[0].split(/\s+/).slice(-2).join(' ');
  return hay.includes(name) || hay.includes(core);
}

const clean = (s) =>
  String(s ?? '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\*\*|__|`|^#+\s*|^\s*[-•*]\s+/gm, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const fail = (why) => ({ ok: false, why });

export function checkReply(rawText, { menu, declined = [], vegOnly = false }) {
  let raw;
  try {
    const s = String(rawText);
    raw = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
  } catch {
    return fail('not JSON');
  }
  const text = clean(raw?.text);
  if (!text) return fail('empty text');
  if (text.split(' ').length > MAX_WORDS) return fail('too long');

  const callWaiter = raw.callWaiter === true;
  const byId = new Map(menu.map((d) => [d.id, d]));
  const cards = [];
  for (const c of callWaiter || !Array.isArray(raw.cards) ? [] : raw.cards) {
    const dish = byId.get(c?.dishId);
    if (!dish) return fail('dish not on the menu');
    if (declined.includes(dish.id)) return fail('declined dish');
    if (vegOnly && !dish.veg) return fail('non-vegetarian dish for a vegetarian guest');
    if (cards.length < 3 && !cards.some((k) => k.dishId === dish.id)) cards.push({ dishId: dish.id, reason: clean(c.reason).slice(0, 120) });
  }

  const said = [text, ...cards.map((c) => c.reason)].join(' \n ');
  if (GIVEAWAY.test(said)) return fail('discount');
  if (HUMAN.test(said)) return fail('identity');
  if (SAFETY_CLAIM.test(said) || (!callWaiter && needsStaff(said))) return fail('safety claim');
  if (/\{\{(?!name\}\})/.test(said)) return fail('unknown placeholder');
  if (menu.some((d) => declined.includes(d.id) && mentions(said, d))) return fail('declined dish');

  const named = menu.filter((d) => cards.some((c) => c.dishId === d.id) || mentions(said, d));
  for (const m of said.matchAll(PRICE)) {
    const amount = Number((m[1] || m[2]).replace(/,/g, ''));
    if (!named.some((d) => d.price === amount)) return fail('wrong price');
  }

  const chips = (Array.isArray(raw.chips) ? raw.chips : [])
    .filter((c) => typeof c === 'string')
    .map(clean)
    .filter((c) => c && c.length <= 40 && !needsStaff(c) && !GIVEAWAY.test(c))
    .slice(0, 3);
  return { ok: true, reply: { text, cards, callWaiter, declinedLast: raw.declinedLast === true, chips } };
}
