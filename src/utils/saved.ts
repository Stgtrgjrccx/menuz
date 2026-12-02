import { useEffect, useState } from 'react';

/** Places and dishes a diner has hearted. Kept on this phone for now; moves to the account with the server. */
export interface SavedPlace { id: string; slug: string; name: string; cuisine: string; location: string; savedAt: number }
export interface SavedDish { id: string; name: string; image?: string; price?: number; restaurantId: string; restaurantName: string; slug: string; savedAt: number }

const PLACES = 'menuz_saved_places_v1';
const DISHES = 'menuz_saved_dishes_v1';
const EVT = 'menuz-saved-changed';

const read = <T,>(k: string): T[] => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } window.dispatchEvent(new Event(EVT)); };

export const getSavedPlaces = () => read<SavedPlace>(PLACES);
export const getSavedDishes = () => read<SavedDish>(DISHES);

export function togglePlace(p: Omit<SavedPlace, 'savedAt'>) {
  const all = getSavedPlaces();
  write(PLACES, all.some((x) => x.id === p.id) ? all.filter((x) => x.id !== p.id) : [{ ...p, savedAt: Date.now() }, ...all]);
}
export function toggleDish(d: Omit<SavedDish, 'savedAt'>) {
  const all = getSavedDishes();
  write(DISHES, all.some((x) => x.id === d.id) ? all.filter((x) => x.id !== d.id) : [{ ...d, savedAt: Date.now() }, ...all]);
}

/** Re-renders the caller whenever anything is saved or removed. */
export function useSaved() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const f = () => setV((n) => n + 1);
    window.addEventListener(EVT, f);
    return () => window.removeEventListener(EVT, f);
  }, []);
  return { places: getSavedPlaces(), dishes: getSavedDishes(), v };
}
