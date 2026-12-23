import { useCallback, useEffect, useState } from 'react';
import { sb } from './server';

export interface Cat { id: string; name: string; sort_order: number; is_active: boolean; data: any }
export interface Dish { id: string; category_id: string; sort_order: number; is_available: boolean; price: number; data: any }

export function useMenu(slug: string) {
  const [cats, setCats] = useState<Cat[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [c, d] = await Promise.all([
      sb.from('menu_categories').select('*').eq('restaurant_id', slug).order('sort_order').range(0, 999),
      sb.from('menu_items').select('*').eq('restaurant_id', slug).order('sort_order').range(0, 4999),
    ]);
    if (c.error || d.error) { setError((c.error || d.error)!.message); setLoading(false); return; }
    setError('');
    setCats((c.data || []).map((r: any) => ({ id: r.id, name: r.data?.name || 'Untitled', sort_order: r.sort_order, is_active: r.is_active, data: r.data || {} })));
    setDishes((d.data || []).map((r: any) => ({ id: r.id, category_id: r.category_id, sort_order: r.sort_order, is_available: r.is_available, price: Number(r.price), data: r.data || {} })));
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    load();
    const ch = sb.channel(`menu-${slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items', filter: `restaurant_id=eq.${slug}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories', filter: `restaurant_id=eq.${slug}` }, () => load())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [slug, load]);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error: e } = await p; if (e) { setError(e.message); return false; } await load(); return true; };
  const uid = (p: string) => `${p}-${slug}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  return {
    cats, dishes, loading, error, reload: load,
    addCat: (name: string) => run(sb.from('menu_categories').insert({ id: uid('cat'), restaurant_id: slug, sort_order: cats.length + 1, is_active: true, data: { name } })),
    renameCat: (c: Cat, name: string) => run(sb.from('menu_categories').update({ data: { ...c.data, name } }).eq('id', c.id)),
    setCatActive: (c: Cat, on: boolean) => run(sb.from('menu_categories').update({ is_active: on }).eq('id', c.id)),
    deleteCat: (c: Cat) => run(sb.from('menu_categories').delete().eq('id', c.id)),
    swapCat: async (a: Cat, b: Cat) => { await sb.from('menu_categories').update({ sort_order: b.sort_order }).eq('id', a.id); return run(sb.from('menu_categories').update({ sort_order: a.sort_order }).eq('id', b.id)); },
    addDish: (category_id: string, f: DishForm) => run(sb.from('menu_items').insert({ id: uid('item'), restaurant_id: slug, category_id, sort_order: dishes.filter((x) => x.category_id === category_id).length + 1, is_available: true, price: f.price, data: dishData({}, f) })),
    saveDish: (x: Dish, f: DishForm) => run(sb.from('menu_items').update({ category_id: f.category_id, price: f.price, data: dishData(x.data, f) }).eq('id', x.id)),
    setSoldOut: (x: Dish, soldOut: boolean) => run(sb.from('menu_items').update({ is_available: !soldOut }).eq('id', x.id)),
    setHidden: (x: Dish, hidden: boolean) => run(sb.from('menu_items').update({ data: { ...x.data, hidden } }).eq('id', x.id)),
    deleteDish: (x: Dish) => run(sb.from('menu_items').delete().eq('id', x.id)),
    swapDish: async (a: Dish, b: Dish) => { await sb.from('menu_items').update({ sort_order: b.sort_order }).eq('id', a.id); return run(sb.from('menu_items').update({ sort_order: a.sort_order }).eq('id', b.id)); },
    uploadPhoto: async (file: File) => {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${slug}/dishes/${Date.now().toString(36)}.${ext}`;
      const { error: e } = await sb.storage.from('restaurant-media').upload(path, file, { contentType: file.type, upsert: false });
      if (e) { setError(e.message); return null; }
      return sb.storage.from('restaurant-media').getPublicUrl(path).data.publicUrl as string;
    },
  };
}

export interface DishForm { name: string; short_description: string; price: number; category_id: string; diet: 'veg' | 'non-veg' | 'egg'; spice_level: number; image_url: string }

function dishData(base: any, f: DishForm) {
  const flags = (base.dietary_flags || []).filter((x: string) => !['veg', 'non-veg', 'non_veg', 'egg'].includes(x));
  return { ...base, name: f.name, short_description: f.short_description, spice_level: f.spice_level, image_url: f.image_url, dietary_flags: [f.diet, ...flags] };
}
export const dietOf = (d: any): DishForm['diet'] => { const fl: string[] = d?.dietary_flags || []; return fl.includes('non-veg') || fl.includes('non_veg') ? 'non-veg' : fl.includes('egg') ? 'egg' : 'veg'; };
