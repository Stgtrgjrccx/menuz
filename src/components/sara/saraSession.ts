import { create } from 'zustand';
import { useRestaurantStore } from '../../store/restaurantStore';
import type { MenuItem } from '../../types';
import { askSara, type SaraCard, type SaraMemory, type SaraGuest, type SaraMoment } from './saraApi';
import type { SaraMood } from './mascotEngine';

/** One visit's conversation. It lives outside the chat window, so closing and reopening keeps it. */
export interface SaraMessage { id: number; from: 'sara' | 'guest'; text: string; cards: SaraCard[] }
export type TrialGuest = 'new' | 'returning';

const GUESTS: Record<TrialGuest, SaraGuest> = {
  new: {},
  returning: { name: 'Rahul', lastDish: 'Butter Chicken', lastRestaurant: 'Paasha' },
};
const STARTERS = ["What's popular?", 'Something not spicy', 'Vegetarian options', 'What goes with my order?'];

interface SaraState {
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
  nudge: { text: string; dishId?: string } | null;
  mood: SaraMood;
  moodKey: number;
  added: string[];
  /** The trial's pretend order. It never touches the real one, so nothing can reach a kitchen. */
  order: { id: string; name: string; qty: number }[];
}

const blankMemory = (): SaraMemory => ({ declined: [], declineCount: 0, offered: [], lastOfferId: null, sinceOffer: 0, veg: false, careful: false });
const blankTalk = { greeted: false, messages: [], chips: STARTERS.slice(0, 3), busy: false, popup: false, nudge: null, mood: 'idle' as SaraMood, added: [], order: [] };

let memory = blankMemory();
let settled: string | null = null;
let talk = 0; // goes up on "Start again", so a late answer to the old conversation is dropped
let nextId = 1;
let calm: ReturnType<typeof setTimeout> | undefined;

export const useSara = create<SaraState>(() => ({
  open: false, slug: '', restaurantId: '', restaurantName: '', guest: 'new', moodKey: 0, ...blankTalk,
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

function putInOrder(dish: MenuItem, quantity: number) {
  set(({ order }) => ({
    order: order.some((o) => o.id === dish.id)
      ? order.map((o) => (o.id === dish.id ? { ...o, qty: o.qty + quantity } : o))
      : [...order, { id: dish.id, name: dish.name, qty: quantity }],
  }));
}

/** The guest said yes in words. She only says "added" for what really went into the order. */
async function addSpoken(wanted: { dishId: string; qty: number }[]) {
  const dishes = dishesOf(useRestaurantStore.getState().menuItems, get().restaurantId);
  const done: string[] = [];
  for (const { dishId, qty } of wanted) {
    const dish = dishes.find((d) => d.id === dishId && d.is_available !== false);
    if (!dish) continue;
    putInOrder(dish, qty);
    done.push(qty > 1 ? `${qty} ${dish.name}` : `the ${dish.name}`);
  }
  if (!done.length) return speak("I'm sorry, that one has just sold out. Shall we find you something else?");
  put('sara', `Done, ${done.join(' and ')} ${done.length > 1 || /^\d/.test(done[0]) ? 'are' : 'is'} added!${memory.careful ? ' Please do check with our staff before you order, as you asked about something only they can confirm.' : ''}`);
  feel('delighted', 1600);
  await ask('added');
}

async function ask(moment: SaraMoment, message?: string) {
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
    cart: s.order.map(({ id, qty }) => ({ id, qty })),
    history: history.slice(-10),
    ...memory,
    shown: [...s.messages].reverse().find((m) => m.cards.length)?.cards.map((c) => c.dishId) ?? [],
    unavailable: dishesOf(store.menuItems, s.restaurantId).filter((d) => d.is_available === false).map((d) => d.id),
    profile: GUESTS[s.guest],
  });
  if (mine !== talk) return;

  // Tapped Add while she was answering? Then that offer is settled, whatever the server still thinks.
  if (reply.memory) memory = { ...reply.memory, lastOfferId: settled === reply.memory.lastOfferId ? null : reply.memory.lastOfferId };
  settled = null;

  const said = new Set([...get().messages.filter((m) => m.from === 'guest').map((m) => m.text), message]);
  const chips = [...new Set([...(reply.chips || []), ...STARTERS])].filter((c) => !said.has(c)).slice(0, 3);
  set({ busy: false, chips });
  if (reply.add?.length) return addSpoken(reply.add);
  if (!reply.text) return feel('idle');
  speak(reply.text, reply.cards);
  if (reply.callWaiter) {
    set({ popup: true });
    feel('waiter');
  } else if (!get().open) {
    set({ nudge: { text: reply.text, dishId: reply.cards[0]?.dishId } });
  }
}

function greeting(): string {
  const { guest, restaurantName } = get();
  const hour = new Date().getHours();
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const who = GUESTS[guest];
  return who.name
    ? `Lovely to see you again, ${who.name}. Last time at ${who.lastRestaurant} you had the ${who.lastDish}. We have something with that same comfort here. Would you like to see it?`
    : `${time}, and welcome to ${restaurantName}. Are you in the mood for something light today, or something rich and comforting?`;
}

export const sara = {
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
    set((s) => ({ added: [...s.added, key] }));
    putInOrder(dish, 1);
    if (memory.lastOfferId === dish.id) memory.lastOfferId = null; // a yes, not something left hanging
    if (get().busy) settled = dish.id;
    put('sara', 'Done, added!');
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
  callWaiter() { // pretend, like the order
    set({ popup: false });
    speak("Someone will be with you shortly. I'm still here if you need me.");
  },
  dismissNudge() { set({ nudge: null }); },
  restart(guest: TrialGuest) {
    talk++;
    memory = blankMemory();
    set({ ...blankTalk, guest });
    feel('hello');
  },
};
