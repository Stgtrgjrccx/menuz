import { useCallback, useEffect, useState } from 'react';
import { sb } from './server';

export interface GuestPrize { id: string; title: string; kind: string; won_at: string; expires_at: string }
export interface GuestCard {
  guest_id: string; name: string; birth_day?: number | null; birth_month?: number | null; visits: number; last_visit: string | null; last_items: string[] | null;
  prizes: GuestPrize[]; table?: string; table_id?: string; seen_at?: string;
}
export interface WaitingPrize { id: string; guest: string; title: string; kind: string; won_at: string; expires_at: string }

/** Guests at the tables right now, every prize still waiting to be given, and a name search. Refreshes by itself. */
export function useGuests(slug: string) {
  const [cards, setCards] = useState<GuestCard[]>([]);
  const [waiting, setWaiting] = useState<WaitingPrize[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([sb.rpc('staff_guest_cards', { p_slug: slug }), sb.rpc('staff_prizes', { p_slug: slug })]);
    if (a.error || b.error) {
      const m = (a.error || b.error)!.message;
      setError(/function|does not exist|schema cache/i.test(m) ? 'setup' : m);
    } else { setError(''); setCards((a.data as GuestCard[]) || []); setWaiting((b.data as WaitingPrize[]) || []); }
    setLoaded(true);
  }, [slug]);

  useEffect(() => {
    load();
    const t = window.setInterval(() => { if (!document.hidden) load(); }, 8000);
    const ch = sb.channel(`guests-${slug}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prizes', filter: `restaurant_id=eq.${slug}` }, () => load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${slug}` }, () => load())
      .subscribe();
    return () => { window.clearInterval(t); sb.removeChannel(ch); };
  }, [slug, load]);

  /** The waiter taps "Used". Shows as used on the guest's phone within a second. */
  const markUsed = async (id: string): Promise<boolean> => {
    const { data, error: e } = await sb.rpc('prize_use', { p_prize: id });
    await load();
    return !e && !!data;
  };
  const find = async (q: string): Promise<GuestCard[]> => {
    const { data } = await sb.rpc('staff_find_guests', { p_slug: slug, p_q: q });
    return (data as GuestCard[]) || [];
  };
  /** The waiter adds a missing birthday (day and month) from the guest card. */
  const setBirthday = async (guestId: string, d: number, m: number): Promise<boolean> => {
    const { data, error: e } = await sb.rpc('staff_set_birthday', { p_slug: slug, p_guest: guestId, p_day: d, p_month: m });
    await load();
    return !e && !!data;
  };
  return { cards, waiting, error, loaded, reload: load, markUsed, find, setBirthday };
}
