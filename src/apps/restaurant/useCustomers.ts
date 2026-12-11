import { useCallback, useEffect, useState } from 'react';
import { sb } from './server';

export interface Customer {
  guest_id: string; name: string; phone: string | null; visits: number; last_visit: string | null;
  birth_day: number | null; birth_month: number | null; days_to_birthday: number | null;
}
export interface BirthdayItem { guest_id: string; name: string; phone: string; birth_day: number; birth_month: number; days: number; sent: boolean }
export interface BirthdaySettings { on: boolean; message: string; reward: string; when: 'day_before' | 'day_of' }

/** The next guest in the queue who has not been sent a message yet. */
export function nextToSend(queue: BirthdayItem[]): BirthdayItem | null {
  return queue.find((q) => !q.sent) || null;
}

/** Customer list, today's/tomorrow's birthdays and the birthday message settings. Owner and managers only. */
export function useCustomers(slug: string, enabled: boolean) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [queue, setQueue] = useState<BirthdayItem[]>([]);
  const [settings, setSettings] = useState<BirthdaySettings | null>(null);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      sb.rpc('staff_customers', { p_slug: slug }), sb.rpc('birthday_queue', { p_slug: slug }), sb.rpc('staff_birthday_settings', { p_slug: slug }),
    ]);
    const bad = a.error || b.error || c.error;
    if (bad) setError(/function|does not exist|schema cache/i.test(bad.message) ? 'setup' : bad.message);
    else {
      setError('');
      setCustomers((a.data as Customer[]) || []);
      setQueue(((b.data as { items?: BirthdayItem[] })?.items) || []);
      setSettings(c.data as BirthdaySettings);
    }
    setLoaded(true);
  }, [slug]);

  useEffect(() => {
    if (!enabled) return;
    load();
    const t = window.setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => window.clearInterval(t);
  }, [enabled, load]);

  const saveSettings = async (s: BirthdaySettings): Promise<boolean> => {
    const { data, error: e } = await sb.rpc('set_birthday_settings', { p_slug: slug, p_on: s.on, p_message: s.message, p_reward: s.reward, p_when: s.when });
    await load();
    return !e && !!data;
  };
  const markSent = async (guestId: string): Promise<boolean> => {
    const { data, error: e } = await sb.rpc('birthday_mark_sent', { p_slug: slug, p_guest: guestId });
    await load();
    return !e && !!data;
  };
  return { customers, queue, settings, error, loaded, reload: load, saveSettings, markSent };
}
