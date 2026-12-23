/**
 * The customer app's link to the Menuz server (Supabase).
 *  - Restaurants, menus and switches are read from the server and kept up to date live.
 *  - A table is real only if the server says so (open_table checks the secret code).
 *  - Orders, waiter calls and bill requests are sent to the server, where the restaurant app shows them.
 * The URL and the publishable key are public by design: the database's own rules decide what anyone may do.
 */
import { SERVER_STORIES } from '../data/restaurantStories';
import { sbc } from './guestClient';
import { useEffect, useState } from 'react';
import { useRestaurantStore } from '../store/restaurantStore';
import type { Restaurant, MenuCategory, MenuItem, RestaurantTable } from '../types';

export { sbc };

export interface ServerFeatures { sara_ai?: boolean; table_order?: boolean }
const featuresBySlug: Record<string, ServerFeatures> = {};
let serverLoaded = false;

/** Paid features for a restaurant as set by Menuz HQ; undefined until the server has answered. */
export const serverFeatures = (slug?: string): ServerFeatures | undefined => (serverLoaded && slug ? featuresBySlug[slug] : undefined);

const appId = (slug: string) => `rest-${slug}`;

export async function syncFromServer(): Promise<boolean> {
  try {
    const [r, c, i] = await Promise.all([
      sbc.from('restaurants').select('*'),
      sbc.from('menu_categories').select('*').range(0, 4999),
      sbc.from('menu_items').select('*').range(0, 4999),
    ]);
    if (r.error || c.error || i.error || !r.data) return false;

    const slugs = new Set<string>();
    const restaurants: Restaurant[] = r.data.map((row: any) => {
      slugs.add(row.slug);
      const st = row.data?.story;
      if (st && (st.about || (st.story && st.story.length))) SERVER_STORIES[row.slug] = { about: st.about || '', story: st.story || [], people: st.people || [], facts: st.facts || [] }; else delete SERVER_STORIES[row.slug];
      featuresBySlug[row.slug] = row.features || {};
      const settings = row.settings || {};
      return { ...(row.data || {}), id: appId(row.slug), slug: row.slug, name: row.name, trivia_live: !!settings.trivia_live, trivia_difficulty: settings.trivia_difficulty || 'medium' } as Restaurant;
    });
    const categories: MenuCategory[] = (c.data || []).filter((row: any) => row.is_active !== false).map((row: any) => ({ ...(row.data || {}), id: row.id, restaurant_id: appId(row.restaurant_id), sort_order: row.sort_order, is_active: row.is_active } as MenuCategory));
    const activeCats = new Set((c.data || []).filter((row: any) => row.is_active !== false).map((row: any) => row.id));
    const items: MenuItem[] = (i.data || []).filter((row: any) => !row.data?.hidden && activeCats.has(row.category_id)).map((row: any) => ({ ...(row.data || {}), id: row.id, restaurant_id: appId(row.restaurant_id), category_id: row.category_id, sort_order: row.sort_order, is_available: row.is_available, price: Number(row.price) } as MenuItem));
    serverLoaded = true;
    // Offers/prizes the restaurant set in its app (only for restaurants that have set some)
    const serverChallenges: any[] = [];
    r.data.forEach((row: any) => {
      const list = row.settings?.challenges;
      if (Array.isArray(list)) list.forEach((c: any) => serverChallenges.push({ ...c, restaurant_id: appId(row.slug) }));
    });
    const challengeOwners = new Set(r.data.filter((row: any) => Array.isArray(row.settings?.challenges)).map((row: any) => appId(row.slug)));

    const serverIds = new Set(restaurants.map((x) => x.id));
    useRestaurantStore.setState((s) => {
      const keep = s.restaurants.filter((x) => !serverIds.has(x.id));
      const merged = [...restaurants.map((x) => ({ ...(s.restaurants.find((o) => o.id === x.id) || {}), ...x })), ...keep] as Restaurant[];
      const cur = merged.find((x) => x.id === s.restaurant?.id);
      return {
        restaurants: merged,
        restaurant: cur || s.restaurant,
        categories: [...s.categories.filter((x) => !serverIds.has(x.restaurant_id)), ...categories],
        menuItems: [...s.menuItems.filter((x) => !serverIds.has(x.restaurant_id)), ...items],
        challenges: challengeOwners.size ? [...s.challenges.filter((x) => !challengeOwners.has(x.restaurant_id)), ...serverChallenges] : s.challenges,
      } as any;
    });
    return true;
  } catch {
    return false;
  }
}

let started = false;
export function startServerSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  (window as any).__menuzReviewHook = sendReviewToServer;
  syncFromServer();
  let t: number | undefined;
  const soon = () => { window.clearTimeout(t); t = window.setTimeout(syncFromServer, 400); };
  try {
    sbc.channel('menuz-public')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories' }, soon)
      .subscribe();
  } catch { /* the 30-second refresh below still keeps things current */ }
  window.setInterval(syncFromServer, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFromServer(); });
}

// ---------- tables ----------
export type TableCheck =
  | { status: 'idle' | 'checking' | 'invalid' | 'offline'; table: null }
  | { status: 'ok'; table: RestaurantTable };

export async function openTable(slug: string, token: string): Promise<TableCheck> {
  try {
    const { data, error } = await sbc.rpc('open_table', { p_slug: slug, p_token: token });
    if (error) return { status: 'offline', table: null };
    if (!data) return { status: 'invalid', table: null };
    const d = data as any;
    return {
      status: 'ok',
      table: { id: d.table_id, restaurant_id: appId(slug), label: d.label, public_token: token, is_active: true, section: d.section, capacity: Number(d.capacity) || 4, status: 'occupied' },
    };
  } catch {
    return { status: 'offline', table: null };
  }
}

/** Checks the table code in the link with the server. */
export function useTableCheck(slug: string, token: string, retry = 0): TableCheck {
  const clean = token.trim();
  const [res, setRes] = useState<TableCheck>(clean ? { status: 'checking', table: null } : { status: 'idle', table: null });
  useEffect(() => {
    if (!clean) { setRes({ status: 'idle', table: null }); return; }
    let alive = true;
    setRes({ status: 'checking', table: null });
    openTable(slug, clean).then((r) => { if (alive) setRes(r); });
    return () => { alive = false; };
  }, [slug, clean, retry]);
  return res;
}

// ---------- guest actions ----------
const fail = (what: string) => window.dispatchEvent(new CustomEvent('menuz-server-error', { detail: what }));

/** quiet: the caller tells the guest itself if it fails. */
export async function callWaiterOnServer(slug: string, token: string, quiet = false): Promise<boolean> {
  try { const { data, error } = await sbc.rpc('call_waiter', { p_slug: slug, p_token: token }); if (error || !data) throw new Error('x'); return true; }
  catch { if (!quiet) fail('We couldn’t alert the waiter. Please wave to a team member.'); return false; }
}

export async function askBillOnServer(slug: string, token: string): Promise<boolean> {
  try { const { data, error } = await sbc.rpc('ask_bill', { p_slug: slug, p_token: token }); if (error || !data) throw new Error('x'); return true; }
  catch { fail('We couldn’t send your bill request. Please ask a team member.'); return false; }
}

export async function sendOrderToServer(slug: string, token: string, lines: Array<{ id: string; qty: number }>, notes: string): Promise<string | null> {
  try {
    const { data, error } = await sbc.rpc('place_order', { p_slug: slug, p_token: token, p_items: lines, p_notes: notes || '' });
    if (error || !data) throw new Error('x');
    // The first order of a visit waits for the waiter to confirm someone is really at the table.
    // The menu stays open the whole time; only this one message tells the guest.
    sbc.rpc('table_status', { p_slug: slug, p_token: token }).then(({ data: st }) => {
      if (st && (st as any).approved === false) {
        window.dispatchEvent(new CustomEvent('menuz-server-info', { detail: 'Order sent. Your waiter will confirm it in a moment, then it goes straight to the kitchen.' }));
      }
    }, () => {});
    return String(data);
  } catch { fail('Your order could not reach the kitchen. Please call the waiter.'); return null; }
}

/** How far this phone's own orders are. Null when the server could not be asked. */
export interface MyOrder { id: string; status: string; served_ago: number | null; here: boolean; billed: boolean }
export async function myOrders(ids: string[]): Promise<MyOrder[] | null> {
  try { const { data, error } = await sbc.rpc('my_orders', { p_ids: ids.slice(0, 20) }); return error || !Array.isArray(data) ? null : (data as MyOrder[]); }
  catch { return null; }
}

/** Send a diner's star rating to the restaurant. Quiet if the server is unreachable. */
export function sendReviewToServer(r: { restaurant_id: string; rating: number; review_text?: string; customer_name?: string }) {
  const slug = r.restaurant_id.replace(/^rest-/, '');
  sbc.rpc('submit_review', { p_slug: slug, p_rating: r.rating, p_comment: r.review_text || '', p_name: r.customer_name || 'Diner' }).then(() => {}, () => {});
}
