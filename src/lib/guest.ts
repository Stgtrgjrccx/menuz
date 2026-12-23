import { useCallback, useEffect, useState } from 'react';
import { sbc } from './guestClient';
import { getDinerProfile, DinerProfile } from '../utils/dinerProfile';

/** The signed-in guest (null when signed out). Updates the moment they sign in or out. */
export function useGuest(): DinerProfile | null {
  const [g, setG] = useState<DinerProfile | null>(() => getDinerProfile());
  useEffect(() => {
    const on = () => setG(getDinerProfile());
    window.addEventListener('menuz-guest-changed', on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener('menuz-guest-changed', on); window.removeEventListener('storage', on); };
  }, []);
  return g;
}

export interface ServerPrize {
  id: string; restaurant: string; slug: string; title: string;
  kind: 'scratch' | 'wheel' | 'quiz' | 'free_meal';
  status: 'pending' | 'used'; won_at: string; expires_at: string; used_at: string | null;
}

/** This guest's prizes, kept live: when the waiter taps "Used" it changes here within a second. */
export function useMyPrizes(): { prizes: ServerPrize[]; loading: boolean; reload: () => void } {
  const guest = useGuest();
  const [prizes, setPrizes] = useState<ServerPrize[]>([]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    if (!getDinerProfile()) { setPrizes([]); return; }
    setLoading(true);
    try { const { data } = await sbc.rpc('my_prizes'); if (Array.isArray(data)) setPrizes(data as ServerPrize[]); } catch { /* keep what we have */ }
    setLoading(false);
  }, []);
  useEffect(() => {
    if (!guest) { setPrizes([]); return; }
    load();
    const ch = sbc.channel(`my-prizes-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prizes' }, () => load())
      .subscribe();
    const t = window.setInterval(() => { if (!document.hidden) load(); }, 20000);   // safety net if the live link drops
    return () => { window.clearInterval(t); sbc.removeChannel(ch); };
  }, [guest?.id, load]);
  return { prizes, loading, reload: load };
}

export type PlayResult = { ok: true; won: boolean; title: string } | { ok: false; reason: 'signin' | 'table' | 'done' | 'kind' | 'offline' };

/** One scratch card or wheel spin a day. The SERVER decides win or lose, using the owner's "N in every M" odds. */
export async function playPrize(slug: string, kind: 'scratch' | 'wheel', token: string): Promise<PlayResult> {
  try {
    const { data, error } = await sbc.rpc('prize_play', { p_slug: slug, p_kind: kind, p_token: token });
    if (error || !data) return { ok: false, reason: 'offline' };
    return data.ok ? { ok: true, won: !!data.won, title: String(data.title || '') } : { ok: false, reason: data.reason };
  } catch { return { ok: false, reason: 'offline' }; }
}
