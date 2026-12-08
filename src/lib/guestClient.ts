import { createClient } from '@supabase/supabase-js';

/**
 * The customer app's one connection to the Menuz server.
 * It remembers the guest's sign-in on this phone, so every call (orders, prizes, quiz) is made as that guest.
 * The URL and the publishable key are public by design: the database's own rules decide what anyone may do.
 */
const env = (import.meta as any).env || {};
const URL_: string = env.VITE_SUPABASE_URL || 'https://rlrgyouynsydtwvwtvxb.supabase.co';
const KEY_: string = env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_2aB1qcry4Mck1ItWmBT01A_ZJGFOGcr';

export const sbc = createClient(URL_, KEY_, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'menuz-guest-auth' },
});
