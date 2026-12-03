// Builds supabase/menuz_seed.sql from the app's built-in launch-partner data.
// Run: node scripts/gen-supabase-seed.mjs
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

const out = path.join(os.tmpdir(), 'menuz-seed-bundle.mjs');
await build({
  entryPoints: ['src/data/seedData.ts'],
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl' },
  define: { 'import.meta.env': '{}' },
});
const seed = await import(pathToFileURL(out).href);
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const j = (o) => `${q(JSON.stringify(o))}::jsonb`;
const slugOf = (r) => r.slug;
const bySlug = Object.fromEntries(seed.SEED_RESTAURANTS.map((r) => [r.id, r.slug]));

const L = [];
L.push('-- MENUZ SEED DATA (run AFTER menuz_server.sql). Safe to run more than once.');
L.push('-- Restaurants, menus and tables from the app\'s launch partners. Table tokens are random and secret.');
for (const r of seed.SEED_RESTAURANTS) {
  const { id, slug, name, ...rest } = r;
  const settings = { trivia_live: false, trivia_difficulty: 'medium' };
  L.push(`insert into public.restaurants (id, slug, name, data, settings) values (${q(slug)}, ${q(slug)}, ${q(name)}, ${j(rest)}, ${j(settings)})
  on conflict (id) do update set name = excluded.name, data = excluded.data;`);
}
for (const c of seed.SEED_CATEGORIES) {
  const { id, restaurant_id, sort_order, is_active, ...rest } = c;
  L.push(`insert into public.menu_categories (id, restaurant_id, sort_order, is_active, data) values (${q(id)}, ${q(bySlug[restaurant_id])}, ${sort_order ?? 0}, ${is_active !== false}, ${j(rest)}) on conflict (id) do nothing;`);
}
for (const m of seed.SEED_MENU_ITEMS) {
  const { id, restaurant_id, category_id, sort_order, is_available, price, ...rest } = m;
  L.push(`insert into public.menu_items (id, restaurant_id, category_id, sort_order, is_available, price, data) values (${q(id)}, ${q(bySlug[restaurant_id])}, ${q(category_id)}, ${sort_order ?? 0}, ${is_available !== false}, ${Number(price) || 0}, ${j(rest)}) on conflict (id) do nothing;`);
}
let n = 0;
for (const t of seed.SEED_TABLES) {
  n++;
  const col = (n - 1) % 3, row = Math.floor(((n - 1) % 6) / 3);
  L.push(`insert into public.dining_tables (id, restaurant_id, label, section, capacity, sort_order, layout) values (${q(t.id)}, ${q(bySlug[t.restaurant_id])}, ${q(t.label)}, ${q(t.section || 'Main hall')}, ${t.capacity || 4}, ${n}, ${j({ x: 20 + col * 30, y: 30 + row * 35 })}) on conflict (id) do nothing;`);
}
fs.writeFileSync('supabase/menuz_seed.sql', L.join('\n') + '\n');
console.log('restaurants', seed.SEED_RESTAURANTS.length, 'categories', seed.SEED_CATEGORIES.length, 'items', seed.SEED_MENU_ITEMS.length, 'tables', seed.SEED_TABLES.length);
