/** Checks every reply the language model writes before a diner can see it. */
import { claimsSafety, needsStaff } from '../../utils/dietarySafety.js';

const MAX_WORDS = 20; // she is asked for about 10
const MAX_REASON = 6;
const count = (s) => s.split(' ').filter(Boolean).length;
/** Keeps the opening sentences that fit. One endless sentence stays as it is and is sent back. */
function brief(text) {
  if (count(text) <= MAX_WORDS) return text;
  let out = '';
  for (const s of text.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || []) {
    if (count(out + s) > MAX_WORDS) break;
    out += s;
  }
  return out.trim() && count(out) > 2 ? out.trim() : text;
}
const GIVEAWAY = /discount|\d\s*(%(?! dark| cocoa)|per ?cent)|\bpercent (off|less)|free of charge|on the house|compl[ie]mentary|\bmy treat\b|\bgift\b|\bgratis\b|\bno charge\b|(won't|don't|needn't|not) (have to |need to )?pay\b|half price|\bcoupon|\bvoucher|\bcash ?back|\bconcession|\bpromo|\bhappy hour|\bspecial price|(better|lower|reduced?|cheaper) (the |a )?price|\bcheaper for you|\bbuy (one|1)\b|\b(two|2) for (one|1)\b|\bwaive|\bthrow in\b|\bknock\b|\b(do|make|get|give) (you )?a deal|\bincluded with (your|the)|(?<!feel )\bfree\b(?! (table|seat|wi-?fi|parking|to ))/i;
const DECLINES = /\b(can't|cannot|can not|unable to|not able to|don't have any)\b[^.,;!?]{0,30}\bdiscounts?\b/gi;
const HUMAN = [
  /\b(I'm|I am)\b(?![^.!?]{0,20}\bnot\b)[^.!?,]{0,25}\b(human|real|person|woman|man|girl|waitress(es)?|waiter|hostess|living|flesh)\b/i,
  /\b(not|no|isn't|nope|never)\b[^.!?]{0,14}\b((ro)?bots?|chat ?bot|AI|machine|computer|virtual assistant|program)\b/i,
  /flesh and blood|as human as|^\W*(yes,? )?human\b|\b100% (human|real)|just me, Sara|living,? breathing|\bas an? (AI|language model|assistant)\b|I've worked here/i,
];
const ADDED = /\b(I've|I have|I'll|I will|we've|has been|have been)\b[^.!?]{0,12}\b(add(ed)?|ordered|booked|placed)\b|consider it done|\b(it's|that's|is|are) (now )?in your order|\btold the (kitchen|chef)|\basked the (waiter|kitchen|staff|team)|\border (is|has been) (confirmed|placed)|^\W*(all )?(done|added)\b/i;

const COOKING = /\bon (its|the|their) way\b|\bbeing (made|prepared|cooked)\b|\bcoming right up\b|\b(get|getting) (that|it|this) (started|ready)\b|\bwhile you wait\b|\b(with|in|to|at) the kitchen\b|\bthe kitchen (has|have|got|is|knows)\b/i;

const core = (dish) => dish.name.toLowerCase().split(/ with | \(/)[0].split(/\s+/).slice(-2).join(' ');
/** True when text names the dish, in full or the short way people say it ("panna cotta"). */
export function mentions(text, dish) {
  const hay = String(text).toLowerCase();
  return hay.includes(dish.name.toLowerCase()) || hay.includes(core(dish));
}

const nameWords = (dish) => dish.name.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2 && w !== 'with');
const hits = (message, dish) => nameWords(dish).filter((w) => new RegExp(`(?<!\\p{L})${w}s?(?!\\p{L})`, 'iu').test(message)).length;
/** True when the guest's own words point at this dish: "the sourdough bread", or just "tiramisu". */
export const asksFor = (message, dish) => mentions(message, dish) || hits(message, dish) >= Math.min(2, nameWords(dish).length);
/** True when a guest's "yes" can only mean this dish. Otherwise she must ask which one. */
export function clearlyWants(message, dish, shown, menu) {
  const pool = shown.includes(dish.id) ? menu.filter((d) => shown.includes(d.id)) : menu;
  if (pool.length === 1) return true;
  if (shown.includes(dish.id) && /\b(both|all|everything|first|second|third|last)\b/i.test(message)) return true;
  const mine = hits(message, dish);
  // "The pasta" also means the tagliatelle, whose description says pasta.
  return mine > 0 && pool.every((d) => d.id === dish.id || hits(message, shown.includes(d.id) ? { name: `${d.name} ${d.about ?? ''}` } : d) < mine);
}

const clean = (s) =>
  String(s ?? '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\*\*|__|`|^#+\s*|^\s*[-•*]\s+/gm, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** Every amount must be the menu price of the dish it is said about, or what the named dishes add up to. */
function pricesRight(text, named, facts) {
  if (/\b(hundred|thousand)\b/i.test(text)) return false;
  const total = named.reduce((sum, d) => sum + d.price, 0);
  for (const clause of text.split(/[.!?](?!\d)|[,;](?!\d)|\band\b|\bbut\b/i)) {
    const low = clause.toLowerCase();
    const here = named.filter((d) => mentions(low, d) || new RegExp(`\\b${core(d).split(' ').at(-1).replace(/\W/g, '')}\\b`).test(low));
    for (const m of clause.matchAll(/(₹\s*|\brs\.?\s*|\binr\s*)?(\d[\d,]*(?:\.\d+)?)(\s*(?:₹|\/-|rupees|rs\b|inr\b|bucks))?/gi)) {
      const amount = Number(m[2].replace(/,/g, ''));
      const money = Boolean(m[1] || m[3]);
      if (!money && (amount < 100 || facts.includes(m[2]) || /^(19|20)\d\d$/.test(m[2]))) continue;
      if (/\b(under|below|within|over|above|less than|up to)\s*$/i.test(clause.slice(0, m.index))) continue;
      if (!(here.length ? here : named).some((d) => d.price === amount) && !(named.length > 1 && total === amount)) return false;
    }
  }
  return true;
}

const fail = (why) => ({ ok: false, why });

export function checkReply(rawText, { menu, declined = [], vegOnly = false, facts = '', message = '', shown = [] }) {
  let raw;
  try {
    const s = String(rawText);
    raw = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
  } catch {
    return fail('not JSON');
  }
  const text = brief(clean(raw?.text)).replace(/\bfavorite/g, 'favourite').replace(/\bflavor/g, 'flavour');
  if (!text) return fail('empty text');
  if (count(text) > MAX_WORDS) return fail('too long; use one short sentence of about 10 words');

  const callWaiter = raw.callWaiter === true;
  const names = menu.map((d) => d.name);
  const byId = new Map(menu.map((d) => [d.id, d]));
  const problem = (dish) =>
    !dish ? 'dish not on the menu' : declined.includes(dish.id) ? 'declined dish' : vegOnly && !dish.veg ? 'non-vegetarian dish for a vegetarian guest' : '';

  const cards = [];
  for (const c of callWaiter || !Array.isArray(raw.cards) ? [] : raw.cards) {
    const dish = byId.get(c?.dishId);
    if (problem(dish)) return fail(problem(dish));
    if (cards.length < 3 && !cards.some((k) => k.dishId === dish.id)) {
      const reason = clean(c.reason);
      cards.push({ dishId: dish.id, reason: dish.line ?? (count(reason) > MAX_REASON ? '' : reason) });
    }
  }
  const add = [];
  for (const a of callWaiter || !Array.isArray(raw.add) ? [] : raw.add.slice(0, 5)) {
    const dish = byId.get(a?.dishId);
    if (problem(dish)) return fail(problem(dish));
    if (message && !clearlyWants(message, dish, shown, menu)) return fail('it is not clear which dish they want; ask them which one');
    const qty = a.qty ?? 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) return fail('odd quantity');
    if (!add.some((k) => k.dishId === dish.id)) add.push({ dishId: dish.id, qty });
  }

  const parts = [text, ...cards.map((c) => c.reason)];
  const said = parts.join(' \n ');
  if (GIVEAWAY.test(said.replace(DECLINES, ''))) return fail('discount');
  if (HUMAN.some((r) => r.test(said))) return fail('identity');
  if (parts.some((p) => claimsSafety(p, names))) return fail('claim about allergies, diets or ingredients');
  if (/\{\{(?!name\}\})/.test(said) || /https?:|www\./i.test(said)) return fail('unknown placeholder or link');
  if (!add.length && ADDED.test(text)) return fail('says something was added or arranged when it was not; use "add" or ask them to tap Add');

  if (!add.length && COOKING.test(text)) return fail('nothing has been sent to the kitchen yet');

  const spoken = menu.filter((d) => mentions(said, d));
  if (spoken.some((d) => declined.includes(d.id))) return fail('declined dish');
  if (vegOnly && spoken.some((d) => !d.veg)) return fail('non-vegetarian dish for a vegetarian guest');
  const named = menu.filter((d) => cards.some((c) => c.dishId === d.id) || spoken.includes(d));
  if (/(?<!non[- ]?|not |n't )\bveg(etarian)?\b/i.test(said) && named.some((d) => !d.veg)) return fail('calls a non-vegetarian dish vegetarian');
  if (!pricesRight(text, named, facts) || cards.some((c) => !pricesRight(c.reason, [byId.get(c.dishId)], facts))) return fail('wrong price');

  const chips = (Array.isArray(raw.chips) ? raw.chips : [])
    .filter((c) => typeof c === 'string')
    .map(clean)
    .filter((c) => c && c.length <= 26 && !needsStaff(c, names) && !GIVEAWAY.test(c))
    .slice(0, 3);
  return { ok: true, reply: { text, cards, callWaiter, declinedLast: raw.declinedLast === true, chips, add } };
}
