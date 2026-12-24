/** Works out what kind of dish the guest is looking for, so Sara keeps to it. No language model here. */
const KINDS = {
  drink: 'drinks?|beverages?|coffees?|teas?|chai|juices?|shakes?|sodas?|lassi|mojitos?|mocktails?|cocktails?|wines?|beers?|thirsty',
  dessert: "desserts?|sweet dish(?:es)?|sweets|(?:something|anything|else(?: is|'s)?) sweet|mithai",
  starter: 'starters?|appeti[sz]ers?',
  side: 'sides|side dish(?:es)?',
  main: 'mains|main (?:course|dish)(?:es|s)?',
};
const FOOD = ['starter', 'side', 'main'];
const PLURAL = { drink: 'drinks', dessert: 'desserts', starter: 'starters', side: 'sides', main: 'main courses', food: 'dishes' };
const NUMBER = ['', 'only', 'two', 'three', 'four', 'five', 'six'];

const EAT = /\b(to eat|food|hungry)\b/i;
const MORE = /\b(any|some)(thing| ?one)? else\b|\b(what|which|who) else\b|\b(any|some|what|which|show me|see|have) (?!about|the other one)(\w+ )?others?\b(?! one\b)|\b(any|some|more|other|different) (\w+ )?(options?|choices?)\b|\banother (option|choice)\b|\bany ?more\b|\bshow (me )?more\b|\bmore (drinks|desserts|starters|sides|mains)\b|\bsomething different\b|\baur (kuch|kya)\b|\bkuch aur\b/i;
const NO_MORE = /\b(nothing|don'?t|do not|won'?t|can'?t|cannot|no need|not)\b[^.,?!]{0,24}\b(else|more|other)\b/i;
/** The same request, made more exact: "something hot" after asking for a drink. */
const FINER = /\b(hot|warm|cold|cool|iced|chilled|stronger|lighter|milder|sweeter|smaller|cheaper|creamier)\b/i;
const REQUEST = /\b(something|anything|show me|suggest|recommend|popular|best|looking for|favou?rites?|in the mood)\b/i;

/** The kinds of dish named in a message, leaving out "with my coffee" and "no dessert". */
function named(message) {
  return Object.keys(KINDS).filter((k) =>
    [...message.matchAll(new RegExp(`\\b(?:${KINDS[k]})\\b`, 'gi'))].some((m) =>
      !/\b(with|after|before|no|not|without|skip|don'?t (want|need))\b(?! (just|only|show|something|anything))[^.,?!]{0,14}$/i.test(message.slice(0, m.index))));
}

const fits = (kind, dish) => (kind === 'food' ? FOOD.includes(dish.kind) : dish.kind === kind);

/** The kind the last cards had in common. Food is one group: a soup and a tartine are both "something light". */
function kindOf(dishes) {
  if (!dishes.length) return null;
  return ['drink', 'dessert', 'food'].find((k) => dishes.every((d) => fits(k, d))) ?? null;
}

/**
 * wants: what they were after before this message. last: the dishes on her last cards, unless she pushed those herself.
 * Returns what they want now, and `focus` when this very message asks for it (more = they want ones not shown yet).
 */
export function understand(message, { wants = null, last = [] } = {}) {
  const more = MORE.test(message) && !NO_MORE.test(message);
  const kinds = named(message);
  const eat = EAT.test(message);
  if (kinds.length === 1 && !eat) {
    const [kind] = kinds;
    const now = { kind, text: more && wants?.kind === kind ? wants.text : message };
    return { wants: now, focus: { kind, more } };
  }
  if (kinds.length || eat) return { wants: { kind: null, text: message }, focus: null };
  if (more) {
    const kind = wants?.kind ?? kindOf(last);
    if (!kind) return { wants, focus: null };
    const now = { kind: wants?.kind ?? null, text: wants?.text ?? '' };
    return { wants: now, focus: { kind, more: true } };
  }
  if (wants?.kind && FINER.test(message)) return { wants: { kind: wants.kind, text: message }, focus: { kind: wants.kind, more: false } };
  if (REQUEST.test(message) && !NO_MORE.test(message)) return { wants: { kind: null, text: message }, focus: null };
  return { wants, focus: null };
}

/** The dishes that answer the request, the restaurant's own favourites first. */
export function choices(focus, { menu, blueprint, seen = [], declined = [], cart = [], vegOnly = false }) {
  const all = menu.filter((d) => fits(focus.kind, d) && (!vegOnly || d.veg));
  const rank = blueprint[`${focus.kind}s`] ?? [];
  const place = (d) => (rank.includes(d.id) ? rank.indexOf(d.id) : rank.length);
  const left = all
    .filter((d) => !declined.includes(d.id) && !(focus.more && (seen.includes(d.id) || cart.some((c) => c.id === d.id))))
    .sort((a, b) => place(a) - place(b));
  return { all, left };
}

/** Nothing new to show: she says so and helps them choose. */
export function thatIsAll(focus, all, { blueprint, already }) {
  const label = PLURAL[focus.kind];
  if (already) return { text: `That is our full choice of ${label}, I'm afraid. Which one appeals to you?`, chips: [] };
  if (all.length === 1) return { text: `That is our only ${focus.kind === 'food' ? 'dish' : label.replace(/s$/, '')} today. Would you like it?`, chips: [] };
  const count = NUMBER[all.length] ? `Those are our ${NUMBER[all.length]} ${label}` : `Those are all our ${label}`;
  // The restaurant's own question only makes sense while everything it is about can be ordered.
  const own = blueprint.choose?.[focus.kind];
  const whole = own && own.ids.every((id) => all.some((d) => d.id === id)) && all.length === own.ids.length;
  return whole ? { text: `${count}. ${own.ask}`, chips: own.chips } : { text: `${count}. May I help you choose?`, chips: [] };
}

/** What a request goes to the model as: which dishes may be shown, in plain words. */
export function brief(focus, { left, menu, seen }) {
  const names = (list) => list.map((d) => `${d.id} (${d.name})`).join(', ');
  const shown = menu.filter((d) => seen.includes(d.id) && fits(focus.kind, d));
  return `The guest is choosing from our ${PLURAL[focus.kind]}. Stay with that until it is settled, and suggest nothing of another kind.
${focus.more && shown.length ? `They have already seen ${shown.map((d) => d.name).join(', ')} and want something new. ` : ''}Only these can go on cards: ${names(left)}.`;
}
