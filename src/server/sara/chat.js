/** One turn of Sara's chat: decides, asks the model for the words, checks them, and always answers. */
import { readFileSync } from 'node:fs';
import { needsStaff } from '../../utils/dietarySafety.js';
import lePlaisir from './blueprints/le-plaisir.js';
import { nextOffer } from './offers.js';
import { buildMessages } from './prompt.js';
import { checkReply, mentions } from './guard.js';

const load = (blueprint) => ({ blueprint, menu: JSON.parse(readFileSync(new URL(`./menus/${blueprint.slug}.json`, import.meta.url), 'utf8')) });
const RESTAURANTS = new Map([lePlaisir].map((b) => [b.slug, load(b)]));
const MOMENTS = ['chat', 'added', 'served', 'checkout'];

const WANTS_PERSON = /\b(waiter|waitress|staff|manager|bill|cheque|complain|complaint)\b|\b(talk|speak) to (a |some)?(human|person|one|body)/i;
const REFUSAL = /^\s*(no+|nope|nah|nahi+n?|pass|skip)(\s+(thanks|thank you|thx|ty|ji|need))?\s*[.!]*\s*$|\bno,? (thanks|thank you|thx)\b|\bnot (now|interested|today|really|for me)\b|\bmaybe later\b|\bdon'?t want\b|\bjust this\b|\bi'?m (good|fine|full|okay|ok)\b|\bsomething else\b/i;
const IS_VEG = /\bi(?:'m| am) (?:a |pure |strictly )*veg|\bwe(?:'re| are) (?:pure |all |strictly )*veg/i;
const ASKS_VEG = /\bveg(etarian)?\b/i;

const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const ids = (v) => list(v, 100).filter((x) => typeof x === 'string');
const word = (v) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{M}\p{N} .,'&-]/gu, '').trim().slice(0, 60) : '');

function fillName(text, name) {
  if (name) return text.replace(/\{\{name\}\}/g, name);
  const out = text.replace(/^\{\{name\}\},?\s*/, '').replace(/,?\s*\{\{name\}\}/g, '').trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

const waiter = (text, declinedLast = false) => ({
  status: 200,
  json: { text, cards: [], callWaiter: true, declinedLast, chips: [], offerId: null, source: 'waiter' },
});

export async function handleChat(body, { callModel, limitMs = 12000 }) {
  const bad = (status, error) => ({ status, json: { error } });
  if (!body || typeof body !== 'object') return bad(400, 'Bad request');
  const place = RESTAURANTS.get(body.slug);
  if (!place) return bad(404, 'Sara is not at this restaurant');
  const moment = body.moment ?? 'chat';
  if (!MOMENTS.includes(moment)) return bad(400, 'Unknown moment');
  const message = typeof body.message === 'string' ? body.message.trim().replace(/[’‘]/g, "'") : '';
  if (moment === 'chat' && !message) return bad(400, 'Message is empty');
  if (message.length > 500) return bad(400, 'Message is too long');

  if (message && needsStaff(message))
    return waiter("I'd like our staff to answer that one, so you can be completely sure. Shall I call someone over?");
  if (message && WANTS_PERSON.test(message)) return waiter('Of course. Shall I call someone over to you?');

  const { blueprint } = place;
  const unavailable = ids(body.unavailable);
  const menu = place.menu.filter((d) => !unavailable.includes(d.id));
  const byId = new Map(place.menu.map((d) => [d.id, d]));
  const cart = list(body.cart, 50).filter((c) => byId.has(c?.id)).map((c) => ({ id: c.id, qty: Number(c.qty) || 1 }));
  const history = list(body.history, 200).filter((h) => typeof h?.text === 'string');
  const raw = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const saidVeg = [message, ...history.filter((h) => h.role === 'guest').map((h) => h.text)].some((t) => IS_VEG.test(t));
  const profile = { name: word(raw.name).split(' ')[0].slice(0, 30), veg: raw.veg === true || saidVeg, lastDish: word(raw.lastDish), lastRestaurant: word(raw.lastRestaurant) };
  const vegOnly = profile.veg || (ASKS_VEG.test(message) && !/non[\s-]?veg/i.test(message));

  // What has been turned down so far, including just now.
  const lastOfferId = byId.has(body.lastOfferId) ? body.lastOfferId : null;
  const refused = Boolean(lastOfferId && message && REFUSAL.test(message));
  let declined = ids(body.declined);
  if (refused) declined = [...declined, lastOfferId];
  else declined = declined.filter((id) => !(byId.has(id) && mentions(message, byId.get(id)))); // they changed their mind
  const declineCount = Math.max(0, Number(body.declineCount) || 0) + (refused ? 1 : 0);

  // She never pushes in two replies running, unless the guest just said no and there is one more to try.
  const quiet = moment === 'chat' && lastOfferId && !refused;
  const offer = quiet ? null : nextOffer({ menu, blueprint, cart, declined: [...declined, ...ids(body.offered)], declineCount, moment, profile });

  const say = (reply, source) => ({
    status: 200,
    json: {
      ...reply,
      text: fillName(reply.text, profile.name),
      cards: reply.cards.map((c) => ({ ...c, reason: fillName(c.reason, profile.name) })),
      declinedLast: Boolean(lastOfferId) && (refused || reply.declinedLast === true),
      offerId: reply.callWaiter ? null : offer?.id ?? null,
      source,
    },
  });
  const plain = (text, cards = [], chips = []) => ({ text, cards, callWaiter: false, declinedLast: false, chips });

  if (!offer && moment !== 'chat')
    return say(plain(moment === 'served' ? "I hope everything is just right. I'm here if you need anything." : ''), 'fallback');

  const fallback = () => {
    if (offer) {
      const { name } = byId.get(offer.id);
      const card = [{ dishId: offer.id, reason: offer.why }];
      if (moment === 'served') return say(plain(`I hope you're enjoying everything. When you're ready for something sweet, the ${name} is lovely.`, card), 'fallback');
      return say(plain(`${refused ? "That's no trouble. If you'd like something different, the" : 'The'} ${name} would go nicely with your order.`, card), 'fallback');
    }
    if (refused) return say(plain("Of course. I'm here if you'd like anything else."), 'fallback');
    if (/popular|best|recommend|suggest|favou?rite/i.test(message)) {
      const cards = blueprint.popular.filter((id) => menu.some((d) => d.id === id && (!vegOnly || d.veg)) && !declined.includes(id)).map((id) => ({ dishId: id, reason: 'A favourite with our guests.' }));
      if (cards.length) return say(plain('These are the ones our guests come back for.', cards), 'fallback');
    }
    return waiter("I'd rather have someone help you with that properly. Shall I call them over?");
  };

  const abort = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { abort.abort(); reject(new Error('too slow')); }, limitMs);
  });
  timeout.catch(() => {});
  try {
    const messages = buildMessages({ menu, blueprint, cart, history, message, offer, profile, declined, moment });
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await Promise.race([callModel(messages, { signal: abort.signal }), timeout]);
      const checked = checkReply(text, { menu, declined, offer, vegOnly });
      if (checked.ok) return say(checked.reply, checked.reply.callWaiter ? 'waiter' : 'model');
    }
    return waiter("I'd rather have someone help you with that properly. Shall I call them over?", refused);
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}
