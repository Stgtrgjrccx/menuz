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
  status: 'free' | 'seated' | 'ordering' | 'ready' | 'bill';
  waiter_called_at: string | null;
  waiter_ack_at: string | null;
  bill_asked_at: string | null;
  seated_at: string | null;
}

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';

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
}

export interface MyRestaurant { id: string; slug: string; name: string; role: string; logo?: string }

export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
