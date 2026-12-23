import { createClient } from '@supabase/supabase-js';

// The project URL and the publishable key are public by design: the database's own security rules
// decide what each signed-in person can do. Never put a secret key in this app.
const env = (import.meta as any).env || {};
export const SUPABASE_URL: string = env.VITE_SUPABASE_URL || 'https://rlrgyouynsydtwvwtvxb.supabase.co';
export const SUPABASE_KEY: string = env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_2aB1qcry4Mck1ItWmBT01A_ZJGFOGcr';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'menuz_restaurant_session' },
});

export interface DiningTable {
  id: string;
  restaurant_id: string;
  label: string;
  section: string;
  capacity: number;
  sort_order: number;
  is_active: boolean;
  token: string;
  status: 'free' | 'reserved' | 'seated' | 'ordering' | 'ready' | 'bill' | 'cleaning';
  waiter_called_at: string | null;
  waiter_ack_at: string | null;
  bill_asked_at: string | null;
  seated_at: string | null;
  /** Position on the floor plan, in metres from the plan's top-left corner (centre of the table). */
  layout?: TableLayout | Record<string, never> | null;
  /** Set when a waiter approved this visit's first order. Cleared when the table is closed. */
  approved_at?: string | null;
  /** The waiter serving this table (whoever approved it, unless changed). */
  served_by?: string | null;
  reserved_name?: string | null;
  reserved_for?: string | null;
  /** When set, this table is joined to that (lead) table for a big party. */
  joined_to?: string | null;
}

export type TableShape = 'round' | 'square' | 'rect' | 'booth';
export type TableSize = 'Small' | 'Medium' | 'Large';
export interface TableLayout { x: number; y: number; w: number; h: number; rot: number; shape: TableShape; /** set by the owner; otherwise worked out from the seats */ size?: TableSize }

export type OrderStatus = 'awaiting' | 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';

export interface OrderLine { id: string; name: string; price: number; qty: number }

export interface FloorOrder {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  table_label: string | null;
  status: OrderStatus;
  items: OrderLine[];
  subtotal: number;
  notes: string;
  created_at: string;
  guest_id?: string | null;
}

export interface TeamMember { user_id: string; email: string; role: string }
/** A friendly short name for a team member: the part of their email before the @, capitalised. */
export const memberName = (m?: { email: string } | null) => {
  if (!m?.email) return 'Someone';
  const base = m.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim() || m.email;
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
};

export interface MyRestaurant { id: string; slug: string; name: string; role: string; logo?: string }

export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
