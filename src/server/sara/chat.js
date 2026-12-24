/** One turn of Sara's chat: decides, asks the model for the words, checks them, and always answers. */
import { readFileSync } from 'node:fs';
import { needsStaff } from '../../utils/dietarySafety.js';
import lePlaisir from './blueprints/le-plaisir.js';
import { nextOffer } from './offers.js';
import { buildMessages } from './prompt.js';
import { brief, choices, thatIsAll, understand } from './wants.js';
import { asksFor, checkReply, mentions } from './guard.js';

const load = (blueprint) => ({ blueprint, menu: JSON.parse(readFileSync(new URL(`./menus/${blueprint.slug}.json`, import.meta.url), 'utf8')).map((d) => ({ ...d, line: blueprint.lines[d.id] })) });
const RESTAURANTS = new Map([lePlaisir].map((b) => [b.slug, load(b)]));
const MOMENTS = ['chat', 'added', 'served', 'checkout'];

const WANTS_PERSON = /\b(waiter|waitress|manager|bill|cheque|complain|complaint)\b|\bstaff\b(?! (recommend|suggest|like|pick|love))|\b(talk|speak) to (a |some)?(human|person|one|body)/i;
const IDENTITY = /\b(are|r) (you|u)( \w+)? (a |an )?(\w+ )?((ro)?bot|chat ?bot|ai|human|real|person|machine|computer|man|woman|girl)\b|\b(am i|is this) .{0,24}\b((ro)?bot|chat ?bot|ai|human|person|machine|computer)\b|\bnot an? (real |actual )?(person|human)\b|^\s*(who|what) are you\b/i;
const HAGGLE = /discount|\d\s*(%|per ?cent)|\bcoupon|\bvoucher|\bpromo|\bbargain|\bfor free\b|\bfree (dessert|drink|coffee|starter|side|bread|dish|meal|item)|complimentary|on the house|(lower|reduce|drop) (the |your )?(price|bill)|price kam|kam karo/i;
const REFUSAL = /^\s*(no+|nope|nah|nahi+n?|na|pass|skip|bas|enough)\b(?!.*\b(spicy|which|what|problem))[\s,.!]*((thanks|thank you|thx|ty|ji|need|chahiye|just|only|i'?m|we'?re|it'?s|that'?s|not|the|for|now|good|fine|ok|okay|all)\b.*)?$|\bno,? (thanks|thank you|thx)\b|\bnot (now|interested|today|really|for me)\b|\bmaybe later\b|\bdon'?t want\b|\bjust this\b|^\s*i(?:'?m| am) (good|fine|full|okay|ok)( thanks| thank you| for now)?[\s.!]*$|\bi(?:'ll| will)? pass\b|\bnothing (else|more)\b|\bsomething else\b|\brehne do\b|\bnahi chahiye\b/i;
const ACCEPTS = /\b(add|yes|yeah|yep|sure|please do|go ahead|you pick|either)\b/i;
const PLAIN_YES = /^\s*(ok(ay)?|yes|yeah|yep|sure|haan?|ji|perfect|great|please|alright)?[\s,]*(yes|please|sounds (good|nice|great|lovely)|add (it|that|this|one)( too| as well)?|i'?ll (take|have|try) (it|that|this|one)|go ahead|do it|let'?s do (it|that)|why not)?[\s,]*(please|thanks|thank you)?[\s.!]*$/i;
const SAID_VEG = /\b(?:i|we)(?: am|'?m| are|'?re)\b[^.?!]{0,12}\bveg|\b(?:i|we)\b[^.?!]{0,8}\b(?:eat|have)\b[^.?!]{0,8}\b(?:only|pure) veg|\bonly (?:eat )?veg\b|\b(?:don'?t|do not|never|no|without)\b[^.?!]{0,10}\b(?:non[\s-]?veg|meat|chicken)\b|\bsha[ck]ahari\b|\bpure veg\b/i;
const NOT_VEG = /\b(?:not|n'?t)\b[^.?!]{0,6}\bveg(etarian)?\b|(?:am|'m|are|'re) (?:a )?non[\s-]?veg/i;
const ASKS_VEG = /\bveg(etarian)?\b/i;
const PROGRESS = /\border status\b|\b(did|has|have|is|was)\b[^.?!]{0,20}\b(my|our|the) (order|food)\b[^.?!]{0,20}\b(go through|gone|sent|received|ready|coming|done|placed|on its way)\b|\bkitchen\b[^.?!]{0,16}\b(got|get|have|has|received?|see|seen)\b[^.?!]{0,12}\border\b|\bwhere(?:'s| is| are)\b[^.?!]{0,6}\b(my|our) \w+|\bwhere(?:'s| is) the (food|order)\b|\bhow (long|much longer)\b[^.?!]{0,30}\b(take|order|food|wait|ready|come)\b|\b(been|still|are) waiting\b|\bwhen (will|is)\b[^.?!]{0,24}\b(come|coming|ready|arrive|here|served)\b/i;
const CALL = "Our team can help you with that. Shall I call someone?";
const REMINDER = 'Please check with our staff before ordering.';

const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const ids = (v) => list(v, 100).filter((x) => typeof x === 'string');
const word = (v) => (typeof v === 'string' ? v.replace(/[^\p{L}\p{M}\p{N} .,'&-]/gu, '').trim().slice(0, 60) : '');

function fillName(text, name) {
  if (name) return text.replace(/\{\{name\}\}/g, name);
  const out = text.replace(/^\{\{name\}\},?\s*/, '').replace(/,?\s*\{\{name\}\}/g, '').trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export async function handleChat(body, { callModel, limitMs = 10000 }) {
  const bad = (status, error) => ({ status, json: { error } });
  if (!body || typeof body !== 'object') return bad(400, 'Bad request');
  const place = RESTAURANTS.get(body.slug);
  if (!place) return bad(404, 'Sara is not at this restaurant');
  const moment = body.moment ?? 'chat';
  if (!MOMENTS.includes(moment)) return bad(400, 'Unknown moment');
  const message = typeof body.message === 'string' ? body.message.trim().replace(/[’‘]/g, "'") : '';
  if (moment === 'chat' && !message) return bad(400, 'Message is empty');
  if (message.length > 500) return bad(400, 'Message is too long');

  const { blueprint } = place;
  const names = place.menu.map((d) => d.name);
  const unavailable = ids(body.unavailable);
  // The restaurant may have changed a price or removed a dish since Sara was set up. The app sends today's menu.
  const today = body.prices && typeof body.prices === 'object' && Object.keys(body.prices).length ? body.prices : null;
  const priced = place.menu.map((d) => (today && Number.isFinite(today[d.id]) && today[d.id] > 0 ? { ...d, price: today[d.id] } : d));
  const menu = priced.filter((d) => !unavailable.includes(d.id) && (!today || Object.hasOwn(today, d.id)));
  const byId = new Map(priced.map((d) => [d.id, d]));
  const cart = list(body.cart, 50).filter((c) => byId.has(c?.id)).map((c) => ({ id: c.id, qty: Number(c.qty) || 1, sent: c.sent === true }));
  const history = list(body.history, 200).filter((h) => typeof h?.text === 'string');
  const raw = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const words = [...history.filter((h) => h.role === 'guest').map((h) => h.text), message];

  // What she keeps in mind for the whole visit. The app holds it and sends it back each time.
  const memory = {
    declined: ids(body.declined),
    declineCount: Math.max(0, Number(body.declineCount) || 0),
    offered: ids(body.offered),
    lastOfferId: byId.has(body.lastOfferId) ? body.lastOfferId : null,
    sinceOffer: Math.max(0, Number(body.sinceOffer) || 0), // replies since that offer
    veg: body.veg === true || raw.veg === true || words.some((t) => SAID_VEG.test(t) && !NOT_VEG.test(t)),
    careful: body.careful === true || words.some((t) => needsStaff(t, names)),
  };
  if (NOT_VEG.test(message)) memory.veg = false;

  // What the guest is looking for, and every dish she has shown this visit.
  const lastShown = ids(body.shown).filter((id) => byId.has(id));
  memory.seen = [...new Set([...ids(body.seen).filter((id) => byId.has(id)), ...lastShown])];
  const earlier = body.wants && typeof body.wants === 'object' && typeof body.wants.text === 'string'
    ? { kind: ['drink', 'dessert', 'starter', 'side', 'main'].includes(body.wants.kind) ? body.wants.kind : null, text: body.wants.text.slice(0, 120) } : null;
  const pushed = lastShown.includes(memory.lastOfferId); // her own pairing is not something they asked for
  const { wants, focus: asked } = moment === 'chat' ? understand(message, { wants: earlier, last: pushed ? [] : lastShown.map((id) => byId.get(id)) }) : { wants: null, focus: null };
  memory.wants = wants && { ...wants, text: wants.text.slice(0, 120) };

  const answer = (reply, source, offerId = null) => {
    if (offerId) Object.assign(memory, { offered: [...memory.offered, offerId], lastOfferId: offerId, sinceOffer: 0 });
    else if (moment === 'chat') memory.sinceOffer += 1;
    memory.seen = [...new Set([...memory.seen, ...(reply.cards ?? []).map((c) => c.dishId)])];
    if (reply.add?.length) memory.wants = null; // settled
    return { status: 200, json: { cards: [], callWaiter: false, declinedLast: false, chips: [], add: [], ...reply, offerId, source, memory } };
  };
  const waiter = (text, declinedLast = false) => answer({ text, callWaiter: true, declinedLast }, 'waiter');

  // At a real table the app says which dishes were served. Dessert follows a main course, not a coffee.
  if (moment === 'served' && Array.isArray(body.served) && !ids(body.served).some((id) => byId.get(id)?.kind === 'main'))
    return answer({ text: '' }, 'fixed');

  // Some answers are always ours, never the model's.
  if (message && needsStaff(message, names))
    return waiter("Our staff should confirm that for you. Shall I call someone?");
  if (message && WANTS_PERSON.test(message)) return waiter('Certainly. Shall I call someone over?');
  const before = (r) => history.some((h) => h.role === 'sara' && r.test(h.text));
  if (PROGRESS.test(message)) {
    if (cart.length && !cart.some((c) => c.sent)) return answer({ text: "It hasn't been sent yet. Please send it when you're ready." }, 'fixed');
    return waiter("I can't see the kitchen from here. Shall I ask someone to check?");
  }
  if (IDENTITY.test(message))
    return answer({ text: before(/digital host\b.*menu/i) || before(/digital host/i)
      ? "I'm Sara, the restaurant's digital host, not a person. How may I help?"
      : "I'm Sara, the restaurant's digital host. How may I help?" }, 'fixed');
  if (HAGGLE.test(message))
    return answer({ text: before(/menu prices/i)
      ? "Our menu prices are fixed, I'm afraid. What would you enjoy today?"
      : "I'm afraid our menu prices are fixed. May I suggest something?" }, 'fixed');

  const profile = { name: word(raw.name).split(' ')[0].slice(0, 30), veg: memory.veg, lastDish: word(raw.lastDish), lastRestaurant: word(raw.lastRestaurant) };
  const vegOnly = memory.veg || (ASKS_VEG.test(message) && !/non[\s-]?veg/i.test(message));

  const open = memory.lastOfferId && memory.sinceOffer <= 2 ? memory.lastOfferId : null;
  if (open && memory.sinceOffer === 0 && message && PLAIN_YES.test(message) && menu.some((d) => d.id === open)) {
    memory.lastOfferId = null;
    return answer({ text: `Certainly. ${byId.get(open).name} added.`, add: [{ dishId: open, qty: 1 }] }, 'fixed');
  }

  // What has been turned down so far, including just now.
  const refused = Boolean(open && message && REFUSAL.test(message) && !ACCEPTS.test(message));
  const decline = () => {
    if (!memory.lastOfferId) return;
    memory.declined = [...memory.declined, memory.lastOfferId];
    memory.declineCount += 1;
    memory.lastOfferId = null;
  };
  if (refused) decline();
  else memory.declined = memory.declined.filter((id) => !(byId.has(id) && asksFor(message, byId.get(id)))); // they changed their mind

  // She never pushes in two replies running, unless the guest just said no and there is one more to try.
  // After an allergy or diet question she does not push at all.
  const quiet = memory.careful || (!refused && message && REFUSAL.test(message) && !ACCEPTS.test(message)) || (moment === 'chat' && memory.lastOfferId && memory.sinceOffer === 0 && !refused);
  const found = asked && choices(asked, { menu, blueprint, seen: memory.seen, declined: memory.declined, cart, vegOnly });
  const focus = found?.all.length ? asked : null; // a kind this menu doesn't have: she answers freely
  // While they are choosing, her own suggestion waits.
  const offer = quiet || focus ? null : nextOffer({ menu, blueprint, cart, declined: [...memory.declined, ...memory.offered], declineCount: memory.declineCount, moment, profile });

  const say = (reply, source) => {
    const add = moment === 'chat' ? reply.add ?? [] : [];
    const cards = add.length ? [] : reply.cards ?? [];
    const declinedLast = refused || (reply.declinedLast === true && !add.length && Boolean(open));
    if (declinedLast && !refused) decline();
    if (add.some((a) => a.dishId === memory.lastOfferId)) memory.lastOfferId = null;
    const shown = offer && !add.length && (cards.some((c) => c.dishId === offer.id) || mentions(reply.text, byId.get(offer.id)));
    const text = fillName(reply.text, profile.name);
    return answer({
      chips: reply.chips ?? [],
      text: memory.careful && (cards.length || add.length) ? `${text} ${REMINDER}` : text,
      cards: cards.map((c) => ({ ...c, reason: c.dishId === offer?.id ? offer.why : fillName(c.reason, profile.name) })),
      add,
      declinedLast,
    }, source, shown ? offer.id : null);
  };

  if (focus && !found.left.length)
    return say(thatIsAll(focus, found.all, { blueprint, already: before(/^(Those are|That is) (our|all)/) }), 'fixed');
  const pickFor = () => found.left.slice(0, 2).map((d) => ({ dishId: d.id, reason: d.line }));

  if (!offer && moment !== 'chat')
    return say({ text: moment === 'served' ? "I trust everything is to your liking." : '' }, 'fallback');

  /** The model is down or over its limit: everyday messages still get a sensible answer. */
  const fallback = () => {
    if (focus && !/^\s*(is|are|does|do you know|how|why|when|where|who)\b/i.test(message)) return say({ text: 'May I suggest one of these?', cards: pickFor() }, 'fallback');
    const show = (text, wanted) => {
      const cards = wanted.filter((id) => menu.some((d) => d.id === id && (!vegOnly || d.veg)) && !memory.declined.includes(id)).slice(0, 2).map((id) => ({ dishId: id, reason: byId.get(id).line }));
      return cards.length ? say({ text, cards }, 'fallback') : waiter(CALL);
    };
    if (offer && (moment !== 'chat' || refused || /\b(goes?|pairs?) with|with my order|\bdrinks?\b|\bsides?\b/i.test(message))) {
      const { name } = byId.get(offer.id);
      const cards = [{ dishId: offer.id, reason: offer.why }];
      if (moment === 'served') return say({ text: `May I suggest the ${name} to finish?`, cards }, 'fallback');
      return say({ text: refused ? `Of course. Perhaps the ${name} instead?` : `May I suggest the ${name} alongside?`, cards }, 'fallback');
    }
    if (refused || (REFUSAL.test(message) && !ACCEPTS.test(message))) return say({ text: "Of course. I'm here if you need me." }, 'fallback');
    if (/^\s*(hi+|hello|hey+|namaste|good (morning|afternoon|evening))\b[\s\w.!]{0,12}$/i.test(message)) return say({ text: 'Welcome. Something light today, or something rich?' }, 'fallback');
    if (/^\s*(thanks|thank you|thx|ty|dhanyavaad|shukriya)\b/i.test(message)) return say({ text: 'My pleasure.' }, 'fallback');
    if (/\b(light|lighter)\b/i.test(message)) return show('Two lighter choices.', blueprint.light);
    if (/\b(rich|comfort\w*)\b|^\s*yes,? show me/i.test(message)) return show('Two of our richer dishes.', blueprint.rich);
    const mains = menu.filter((d) => d.kind === 'main');
    if (/\b(not|no|non|less|mild)\b.{0,6}(spic\w*|spice|teekha)|\bmild\b/i.test(message)) return show('These are mild.', mains.filter((d) => d.spice === 0).map((d) => d.id));
    if (ASKS_VEG.test(message) && vegOnly) return show('Our vegetarian mains.', mains.filter((d) => d.veg).map((d) => d.id));
    if (/popular|best|recommend|suggest|favou?rite|what is good|what's good/i.test(message)) return show("Our guests' favourites.", blueprint.popular);
    return waiter(CALL);
  };

  /** Says why a reply wanders off from what they asked for. */
  const strays = ({ text, cards, add }) => {
    if (add.length) return '';
    const allowed = new Set(found.left.map((d) => d.id));
    const off = cards.some((c) => !allowed.has(c.dishId))
      || menu.some((d) => !found.all.includes(d) && !cart.some((c) => c.id === d.id) && mentions(text, d));
    return off ? `keep to what they asked for; show only ${found.left.map((d) => `${d.id} (${d.name})`).join(', ')}` : '';
  };

  const abort = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { abort.abort(); reject(new Error('too slow')); }, limitMs);
  });
  timeout.catch(() => {});
  try {
    const shown = ids(body.shown).map((id) => byId.get(id)?.name).filter(Boolean);
    let messages = buildMessages({ menu, blueprint, cart, history, message, offer, profile, declined: memory.declined, moment, shown, careful: memory.careful, focus: focus && brief(focus, { left: found.left, menu, seen: memory.seen }), earlier: focus?.more ? earlier?.text : '' });
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await Promise.race([callModel(messages, { signal: abort.signal }), timeout]);
      const checked = checkReply(text, { menu, declined: memory.declined, vegOnly, facts: blueprint.facts.join(' '), message, shown: ids(body.shown) });
      const stray = checked.ok && focus && strays(checked.reply);
      if (checked.ok && !stray) return checked.reply.callWaiter ? waiter(CALL, refused) : say(checked.reply, 'model');
      messages = [...messages, { role: 'user', content: `[Your last answer could not be shown: ${stray || checked.why}. Answer the guest again, within your rules.]` }];
    }
    if (focus) return say({ text: 'May I suggest one of these?', cards: pickFor() }, 'fallback');
    return waiter(CALL, refused);
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}
