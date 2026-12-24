import { create } from 'zustand';
import { useRestaurantStore } from '../../store/restaurantStore';
import type { MenuItem } from '../../types';
import { callWaiterOnServer, myOrders, type MyOrder } from '../../lib/serverSync';
import { askSara, type SaraCard, type SaraMemory, type SaraGuest, type SaraMoment, type SaraReply, type SaraRequest } from './saraApi';
import type { SaraMood } from './mascotEngine';

/** One visit's conversation. It lives outside the chat window, so closing and reopening keeps it. */
export interface SaraMessage { id: number; from: 'sara' | 'guest'; text: string; cards: SaraCard[] }
export type TrialGuest = 'new' | 'returning';

const GUESTS: Record<TrialGuest, SaraGuest> = {
  new: {},
  returning: { name: 'Rahul', lastDish: 'Butter Chicken', lastRestaurant: 'Paasha' },
};
const STARTERS = ["What's popular?", 'Something not spicy', 'Vegetarian options', 'What goes with my order?'];

/** A table the server has confirmed. Without one she only practises. */
export interface SaraTable { token: string; label: string }

interface SaraState {
  table: SaraTable | null;
  /** The owner's trial: without a table she practises. Without a table, everyone else can only ask and look. */
  trial: boolean;
  open: boolean;
  slug: string;
  restaurantId: string;
  restaurantName: string;
  guest: TrialGuest;
  greeted: boolean;
  messages: SaraMessage[];
  chips: string[];
  busy: boolean;
  popup: boolean;
  /** The button at the top: the first tap arms it, the second calls. */
  waiter: 'idle' | 'armed' | 'calling' | 'called';
  nudge: { text: string; dishId?: string } | null;
  mood: SaraMood;
  moodKey: number;
  added: string[];
  /** The pretend order, used only without a real table, so practice never reaches a kitchen. */
  order: { id: string; name: string; qty: number }[];
}

const blankMemory = (): SaraMemory => ({ declined: [], declineCount: 0, offered: [], lastOfferId: null, sinceOffer: 0, veg: false, careful: false });
const blankTalk = { greeted: false, messages: [], chips: STARTERS.slice(0, 3), busy: false, popup: false, waiter: 'idle' as SaraState['waiter'], nudge: null, mood: 'idle' as SaraMood, added: [], order: [] };

let memory = blankMemory();
let settled: string | null = null;
let talk = 0; // goes up on "Start again", so a late answer to the old conversation is dropped
let nextId = 1;
let waiterTimer: ReturnType<typeof setTimeout> | undefined;
let calm: ReturnType<typeof setTimeout> | undefined;

export const useSara = create<SaraState>(() => ({
  open: false, table: null, trial: false, slug: '', restaurantId: '', restaurantName: '', guest: 'new', moodKey: 0, ...blankTalk,
}));
const set = useSara.setState;
const get = useSara.getState;

function feel(mood: SaraMood, forMs?: number) {
  clearTimeout(calm);
  set((s) => ({ mood, moodKey: s.moodKey + 1 }));
  if (forMs) calm = setTimeout(() => feel(get().popup ? 'waiter' : get().busy ? 'thinking' : 'idle'), forMs);
}

function put(from: 'sara' | 'guest', text: string, cards: SaraCard[] = []) {
  set((s) => ({ messages: [...s.messages, { id: nextId++, from, text, cards }] }));
}

export const wordMs = 55;
function speak(text: string, cards: SaraCard[] = []) {
  put('sara', text, cards);
  feel('talking', 400 + text.split(' ').length * wordMs);
}

export const dishesOf = (all: MenuItem[], restaurantId: string) => all.filter((m) => m.restaurant_id === restaurantId);

const inCart = (id: string) => useRestaurantStore.getState().cart.reduce((n, c) => n + (c.menu_item_id === id ? c.quantity : 0), 0);

/** Reading the menu without a scanned table: nothing can be ordered and nobody can be called. */
const browsing = () => !get().table && !get().trial;
const SCAN = "To order, please scan your table's QR code.";
const SCAN_WAITER = "To call the waiter, please scan your table's QR code.";
const ASK_TEAM = "I can't call the team from here. Please ask them at the restaurant.";

/** Says whether it really went in. */
function putInOrder(dish: MenuItem, quantity: number): boolean {
  if (get().table) {
    const before = inCart(dish.id);
    useRestaurantStore.getState().addItemToCart({ menu_item_id: dish.id, name: dish.name, price: dish.price, quantity, image_url: dish.image_url, selected_options: [] });
    return inCart(dish.id) > before;
  }
  set(({ order }) => ({
    order: order.some((o) => o.id === dish.id)
      ? order.map((o) => (o.id === dish.id ? { ...o, qty: o.qty + quantity } : o))
      : [...order, { id: dish.id, name: dish.name, qty: quantity }],
  }));
  return true;
}
const NOT_ADDED = "My apologies, I couldn't add that. Please add it from the menu.";

let visit: Record<string, MyOrder> = {}; // what the server last said about this phone's orders
const HOURS_6 = 6 * 3600_000;
/** Orders this phone has sent during this visit. */
const sentOrders = () => useRestaurantStore.getState().orders.filter((o) =>
  o.server_id && o.restaurant_id === get().restaurantId && Date.now() - +new Date(o.created_at) < HOURS_6
  && visit[o.server_id]?.here !== false && visit[o.server_id]?.status !== 'cancelled');

/** Everything the guest has chosen: the pretend order, or the real one including what was already sent. */
function currentOrder(): SaraRequest['cart'] {
  if (!get().table) return get().order.map(({ id, qty }) => ({ id, qty }));
  return [
    ...useRestaurantStore.getState().cart.map((c) => ({ id: c.menu_item_id, qty: c.quantity })),
    ...sentOrders().flatMap((o) => o.items.map((i) => ({ id: i.menu_item_id, qty: i.quantity, sent: true }))),
  ];
}

/** The guest said yes in words. She only says "added" for what really went into the order. */
async function addSpoken(wanted: { dishId: string; qty: number }[]) {
  if (browsing()) return speak(SCAN);
  const dishes = dishesOf(useRestaurantStore.getState().menuItems, get().restaurantId);
  const done: string[] = [];
  for (const { dishId, qty } of wanted) {
    const dish = dishes.find((d) => d.id === dishId && d.is_available !== false);
    if (!dish) continue;
    if (!putInOrder(dish, qty)) return speak(NOT_ADDED);
    done.push(qty > 1 ? `${qty} x ${dish.name}` : dish.name);
  }
  if (!done.length) return speak("My apologies, that has just sold out.");
  put('sara', `Certainly. ${done.join(' and ')} added.${memory.careful ? ' Please check with our staff before ordering.' : ''}`);
  feel('delighted', 1600);
  await ask('added');
}

async function ask(moment: SaraMoment, message?: string, served?: string[]): Promise<SaraReply | undefined> {
  const mine = talk;
  const s = get();
  const store = useRestaurantStore.getState();
  const history = s.messages.slice(-11).map((m) => ({ role: m.from, text: m.text }));
  if (message) {
    put('guest', message);
  }
  set({ busy: true });
  feel('thinking');
  const reply = await askSara({
    slug: s.slug,
    message,
    moment,
    cart: currentOrder(),
    served,
    history: history.slice(-10),
    ...memory,
    shown: [...s.messages].reverse().find((m) => m.cards.length)?.cards.map((c) => c.dishId) ?? [],
    unavailable: dishesOf(store.menuItems, s.restaurantId).filter((d) => d.is_available === false).map((d) => d.id),
    prices: Object.fromEntries(dishesOf(store.menuItems, s.restaurantId).map((d) => [d.id, Number(d.price)])),
    profile: GUESTS[s.guest],
  });
  if (mine !== talk) return;
  if (served && reply.unreachable) { set({ busy: false }); feel('idle'); return; } // nobody asked, so no apology

  // Tapped Add while she was answering? Then that offer is settled, whatever the server still thinks.
  if (reply.memory) memory = { ...reply.memory, lastOfferId: settled === reply.memory.lastOfferId ? null : reply.memory.lastOfferId };
  settled = null;

  const said = new Set([...get().messages.filter((m) => m.from === 'guest').map((m) => m.text), message]);
  const chips = [...new Set([...(reply.chips || []), ...STARTERS])].filter((c) => !said.has(c)).slice(0, 3);
  set({ busy: false, chips });
  if (reply.add?.length) { await addSpoken(reply.add); return reply; }
  if (!reply.text) { feel('idle'); return reply; }
  if (reply.callWaiter && browsing()) {
    speak(reply.unreachable ? "My apologies, I can't help just now. Please try again shortly." : ASK_TEAM);
    return reply;
  }
  speak(reply.text, reply.cards);
  if (reply.callWaiter) {
    set({ popup: true });
    feel('waiter');
  } else if (!get().open) {
    set({ nudge: { text: reply.text, dishId: reply.cards[0]?.dishId } });
  }
  return reply;
}

const DESSERT_AFTER = 15 * 60;
const TOO_LATE = 90 * 60;
let typing = false;
let checking = false;
/** Orders she has already thought about, and whether she has offered dessert this visit. Survives a reload. */
const seen = {
  read: (): Record<string, 'quiet' | 'offered'> => { try { return JSON.parse(sessionStorage.getItem('menuz_sara_served') || '{}'); } catch { return {}; } },
  add(ids: string[], what: 'quiet' | 'offered') { try { sessionStorage.setItem('menuz_sara_served', JSON.stringify({ ...seen.read(), ...Object.fromEntries(ids.map((i) => [i, what])) })); } catch { /* she may ask once more */ } },
};

/** Asks how the guest's orders are doing. Dessert comes up once, a while after the last dish was served. */
async function checkOrders() {
  const { table } = get();
  const orders = table ? sentOrders() : [];
  if (!orders.length || checking) return;
  checking = true;
  const rows = await myOrders(orders.map((o) => o.server_id!)).finally(() => { checking = false; });
  if (!rows || get().table !== table) return;
  visit = Object.fromEntries(rows.map((r) => [r.id, r]));
  const here = rows.filter((r) => r.here && r.status !== 'cancelled');
  const known = seen.read();
  const due = here.filter((r) => !known[r.id]);
  if (!due.length || here.some((r) => r.billed || r.status !== 'served' || known[r.id] === 'offered')) return;
  const last = Math.min(...here.map((r) => r.served_ago ?? 0));
  const { busy, popup } = get();
  if (last < DESSERT_AFTER || last > TOO_LATE || busy || popup || typing || useRestaurantStore.getState().cart.length) return;
  const ids = due.map((r) => r.id);
  sara.greet();
  const reply = await ask('served', undefined, orders.filter((o) => ids.includes(o.server_id!)).flatMap((o) => o.items.map((i) => i.menu_item_id)));
  if (reply) seen.add(ids, reply.text ? 'offered' : 'quiet');
}

function greeting(): string {
  const { guest, restaurantName } = get();
  const hour = new Date().getHours();
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const who = GUESTS[guest];
  return who.name
    ? `Welcome back, ${who.name}. You had the ${who.lastDish} at ${who.lastRestaurant}. May I suggest something similar?`
    : `${time}, and welcome to ${restaurantName}. Something light today, or something rich?`;
}

export const sara = {
  /** Tells her which table she is at. Moving between practice and a real table starts a fresh talk. */
  sitAt(place: { slug: string; restaurantId: string; restaurantName: string }, table: SaraTable | null, trial: boolean) {
    if (get().slug !== place.slug || get().table?.token !== table?.token) { talk++; memory = blankMemory(); visit = {}; set({ ...blankTalk }); }
    set({ ...place, table, trial });
    if (!table) return () => {};
    const check = () => { if (!document.hidden) void checkOrders(); };
    check();
    const timer = setInterval(check, 45_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  },
  typing(now: boolean) { typing = now; },
  open(place: { slug: string; restaurantId: string; restaurantName: string }, about?: string) {
    if (get().slug !== place.slug) { talk++; memory = blankMemory(); set({ ...blankTalk }); }
    set({ ...place, open: true, nudge: null });
    if (!get().greeted) feel('hello');
    if (about) { sara.greet(); void sara.send(`Tell me about the ${about}`); }
  },
  /** Called once she has said hello and settled into the header. */
  greet() {
    if (get().greeted) return;
    set({ greeted: true, chips: GUESTS[get().guest].name ? ['Yes, show me', "What's popular?", 'Something lighter'] : ['Something light', 'Rich and comforting', "What's popular?"] });
    speak(greeting());
  },
  close() { set({ open: false, popup: false }); feel('idle'); },
  async send(text: string) {
    const message = text.trim().slice(0, 500);
    if (!message || get().busy) return;
    sara.greet();
    await ask('chat', message);
  },
  async add(messageId: number, dish: MenuItem) {
    const key = `${messageId}:${dish.id}`;
    if (get().added.includes(key) || dish.is_available === false) return;
    if (!putInOrder(dish, 1)) return speak(NOT_ADDED);
    set((s) => ({ added: [...s.added, key] }));
    if (memory.lastOfferId === dish.id) memory.lastOfferId = null; // a yes, not something left hanging
    if (get().busy) settled = dish.id;
    put('sara', 'Certainly, added.');
    feel('delighted', 1600);
    if (!get().busy) await ask('added');
  },
  async moment(moment: SaraMoment) {
    if (get().busy) return;
    sara.greet();
    memory.lastOfferId = null;
    await ask(moment);
  },
  keepChatting() { set({ popup: false }); feel('idle'); },
  /** The button that is always at the top. Two taps, so a slip of the finger calls nobody. */
  async tapWaiter() {
    const { waiter, popup } = get();
    if (popup || waiter === 'calling' || waiter === 'called') return;
    sara.greet();
    if (browsing()) {
      if (get().messages[get().messages.length - 1]?.text !== SCAN_WAITER) speak(SCAN_WAITER);
      return;
    }
    if (waiter === 'armed') return sara.callWaiter();
    set({ waiter: 'armed' });
    clearTimeout(waiterTimer);
    waiterTimer = setTimeout(() => { if (get().waiter === 'armed') set({ waiter: 'idle' }); }, 4000);
  },
  async callWaiter() {
    const { table, slug, waiter } = get();
    if (waiter === 'calling') return;
    const mine = talk;
    clearTimeout(waiterTimer);
    set({ popup: false, waiter: 'calling' });
    const told = !table || await callWaiterOnServer(slug, table.token, true); // without a table it is pretend, like the order
    if (mine !== talk) return;
    set({ waiter: told ? 'called' : 'idle' });
    if (told) waiterTimer = setTimeout(() => { if (get().waiter === 'called') set({ waiter: 'idle' }); }, 30_000);
    speak(told ? "Someone will be with you shortly."
      : "My apologies, I couldn't reach the team. Please wave to someone nearby.");
  },
  dismissNudge() { set({ nudge: null }); },
  restart(guest: TrialGuest) {
    talk++;
    memory = blankMemory();
    set({ ...blankTalk, guest });
    feel('hello');
  },
};
