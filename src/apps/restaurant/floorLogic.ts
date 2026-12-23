import type { DiningTable, FloorOrder } from './server';

/**
 * What a table is doing right now, from the manager's point of view.
 *   pending  = a guest sent the first order of this visit; a waiter has to approve it
 *   cooking  = "Ordered": the kitchen has it
 *   served   = "Food served": everything ordered has reached the table
 */
export type TState = 'calling' | 'pending' | 'bill' | 'ready' | 'cooking' | 'served' | 'seated' | 'reserved' | 'cleaning' | 'free';

export const isOpen = (o: FloorOrder) => o.status !== 'served' && o.status !== 'cancelled';

/** Orders that belong to the table's current seating (not an earlier one). */
export function seatingOrders(t: DiningTable, orders: FloorOrder[]): FloorOrder[] {
  const since = t.seated_at ? new Date(t.seated_at).getTime() - 60_000 : 0;
  return orders.filter((o) => o.table_id === t.id && o.status !== 'cancelled' && new Date(o.created_at).getTime() >= since);
}

/** The first order still waiting for a waiter's approval, if any. */
export const awaitingOrders = (t: DiningTable, orders: FloorOrder[]) =>
  orders.filter((o) => o.table_id === t.id && o.status === 'awaiting').sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));

export function stateOf(t: DiningTable, orders: FloorOrder[]): TState {
  const mine = seatingOrders(t, orders);
  if (t.status === 'cleaning') return 'cleaning';
  if (awaitingOrders(t, orders).length) return 'pending';
  if (t.waiter_called_at && !t.waiter_ack_at) return 'calling';
  if (t.status === 'bill') return 'bill';
  if (mine.some((o) => o.status === 'ready')) return 'ready';
  if (mine.some((o) => o.status === 'received' || o.status === 'preparing')) return 'cooking';
  if (t.status === 'reserved') return 'reserved';
  if (t.status !== 'free') return mine.some((o) => o.status === 'served') ? 'served' : 'seated';
  return 'free';
}

/** A table joined to another one shows its lead table's state. */
export function floorStates(tables: DiningTable[], orders: FloorOrder[]): Record<string, TState> {
  const out: Record<string, TState> = {};
  tables.forEach((t) => { out[t.id] = stateOf(t, orders); });
  tables.forEach((t) => { if (t.joined_to && out[t.joined_to]) out[t.id] = out[t.joined_to]; });
  return out;
}

export const STATE_WORD: Record<TState, string> = {
  calling: 'Calling you', pending: 'Waiting for a waiter', bill: 'Bill requested', ready: 'Food ready', cooking: 'Ordered',
  served: 'Food served', seated: 'Seated', reserved: 'Reserved', cleaning: 'Cleaning', free: 'Free',
};

/** Colours: one per state, readable on the warm background, and each state also has its own icon and word. */
export const STATE_COLOR: Record<TState, string> = {
  calling: '#F4511E', pending: '#C2185B', ready: '#254638', bill: '#E0A21B', cooking: '#E88A3C',
  served: '#3D6FB6', seated: '#6B7280', reserved: '#7A4FB0', cleaning: '#2E8C8C', free: '#C9C4BC',
};

export const URGENT: TState[] = ['pending', 'calling', 'ready', 'bill'];
export const URGENT_RANK: Record<TState, number> = { pending: 0, calling: 1, ready: 2, bill: 3, cooking: 4, served: 5, seated: 6, reserved: 7, cleaning: 8, free: 9 };
export const LEGEND: TState[] = ['free', 'reserved', 'pending', 'seated', 'cooking', 'ready', 'served', 'bill', 'cleaning', 'calling'];

export function minutesSince(iso: string | null | undefined, now: number): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export const ago = (m: number) => (m < 1 ? 'now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} m`);

/** When the table entered the state it's in now, so the floor can say "for 4 min". */
export function stateSince(t: DiningTable, s: TState, orders: FloorOrder[]): string | null {
  if (s === 'pending') return awaitingOrders(t, orders)[0]?.created_at || null;
  if (s === 'calling') return t.waiter_called_at;
  if (s === 'bill') return t.bill_asked_at;
  if (s === 'ready') return seatingOrders(t, orders).find((o) => o.status === 'ready')?.created_at || null;
  if (s === 'reserved') return null;
  return t.seated_at;
}

/** Tables whose first order has waited longer than the restaurant allows. */
export function slowApprovals(tables: DiningTable[], orders: FloorOrder[], now: number, alertMin: number) {
  return tables
    .map((t) => ({ t, first: awaitingOrders(t, orders)[0] }))
    .filter((x) => x.first && minutesSince(x.first.created_at, now) >= alertMin)
    .map((x) => ({ t: x.t, mins: minutesSince(x.first!.created_at, now) }));
}

/** A table's number for the map: "Table 12" -> "12". */
export const shortLabel = (label: string) => label.replace(/^table\s*/i, '');
