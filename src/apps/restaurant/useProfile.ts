import { useCallback, useEffect, useState } from 'react';
import { sb } from './server';

export interface Profile { name: string; data: any; settings: any; features: any; lat: number | null; lng: number | null }

export function useProfile(slug: string) {
  const [p, setP] = useState<Profile | null>(null);
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const load = useCallback(async () => {
    const { data } = await sb.from('restaurants').select('name, data, settings, features, lat, lng').eq('id', slug).maybeSingle();
    if (data) setP({ name: data.name, data: data.data || {}, settings: data.settings || {}, features: data.features || {}, lat: data.lat ?? null, lng: data.lng ?? null });
  }, [slug]);
  useEffect(() => { load(); }, [load]);

  const save = async (patch: { name?: string; data?: any; settings?: any }) => {
    if (!p) return false;
    setState('saving');
    const next = { name: patch.name ?? p.name, data: { ...p.data, ...(patch.data || {}) }, settings: { ...p.settings, ...(patch.settings || {}) } };
    const { error } = await sb.from('restaurants').update(next).eq('id', slug);
    if (error) { setState('error'); return false; }
    setP({ ...p, ...next }); setState('saved'); window.setTimeout(() => setState(''), 3000);
    return true;
  };

  /** Remember where the restaurant is (used for the "nearby" banner). Only the restaurant's own team can change it. */
  const saveLocation = async (lat: number, lng: number) => {
    if (!p) return false;
    setState('saving');
    const { error } = await sb.from('restaurants').update({ lat, lng }).eq('id', slug);
    if (error) { setState('error'); return false; }
    setP({ ...p, lat, lng }); setState('saved'); window.setTimeout(() => setState(''), 3000);
    return true;
  };

  const upload = async (file: File, folder: string) => {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${slug}/${folder}/${Date.now().toString(36)}.${ext}`;
    const { error } = await sb.storage.from('restaurant-media').upload(path, file, { contentType: file.type });
    if (error) { setState('error'); return null; }
    return sb.storage.from('restaurant-media').getPublicUrl(path).data.publicUrl as string;
  };
  return { p, state, save, saveLocation, upload, reload: load };
}
