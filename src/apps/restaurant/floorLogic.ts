import type { DiningTable, FloorOrder } from './server';

export type TState = 'calling' | 'bill' | 'ready' | 'cooking' | 'seated' | 'free';

export const isOpen = (o: FloorOrder) => o.status !== 'served' && o.status !== 'cancelled';

/** Orders that belong to the table's current seating (not an earlier one). */
export function seatingOrders(t: DiningTable, orders: FloorOrder[]): FloorOrder[] {
  const since = t.seated_at ? new Date(t.seated_at).getTime() - 60_000 : 0;
  return orders.filter((o) => o.table_id === t.id && o.status !== 'cancelled' && new Date(o.created_at).getTime() >= since);
}

export function stateOf(t: DiningTable, orders: FloorOrder[]): TState {
  const mine = seatingOrders(t, orders);
  if (t.waiter_called_at && !t.waiter_ack_at) return 'calling';
  if (t.status === 'bill') return 'bill';
  if (mine.some((o) => o.status === 'ready')) return 'ready';
  if (mine.some((o) => o.status === 'received' || o.status === 'preparing')) return 'cooking';
  if (t.status !== 'free') return 'seated';
  return 'free';
}

export const STATE_WORD: Record<TState, string> = {
  calling: 'Calling you', bill: 'Wants the bill', ready: 'Food ready', cooking: 'Cooking', seated: 'Seated', free: 'Free',
};

export const URGENT: TState[] = ['calling', 'bill', 'ready'];
export const URGENT_RANK: Record<TState, number> = { calling: 0, ready: 1, bill: 2, cooking: 3, seated: 4, free: 5 };

export function minutesSince(iso: string | null | undefined, now: number): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export const ago = (m: number) => (m < 1 ? 'now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} m`);
