// Writes the menu Sara knows for one restaurant, taken from the app's own menu data.
// Usage: node scripts/export-sara-menu.js le-plaisir
// Ingredients and allergens are left out on purpose, so Sara can never quote them.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const slug = process.argv[2] || 'le-plaisir';
const vite = await createServer({ optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const seed = await vite.ssrLoadModule('/src/data/seedData.ts');
  const restaurant = seed.SEED_RESTAURANTS.find((r) => r.slug === slug);
  if (!restaurant) throw new Error(`No restaurant with slug ${slug}`);
  const categories = new Map(seed.SEED_CATEGORIES.map((c) => [c.id, c.name]));
  const kindOf = (d) => {
    const text = `${categories.get(d.category_id) || ''} ${d.name}`.toLowerCase();
    // The app tags some desserts as drinks, so the dish name and category decide first.
    if (/coffee$|flat white|espresso$|\b(shake|latte|juice|lassi)\b/.test(d.name.toLowerCase())) return 'drink';
    if (/dessert|patisserie|mousse|panna cotta/.test(text)) return 'dessert';
    if (d.item_type === 'drink') return 'drink';
    if (/wedges|cheese bread|naan|paratha/.test(text)) return 'side';
    if (/starter|tartine|soup/.test(text)) return 'starter';
    return 'main';
  };
  const menu = seed.SEED_MENU_ITEMS.filter((d) => d.restaurant_id === restaurant.id).map((d) => ({
    id: d.id,
    name: d.name,
    price: d.price,
    kind: kindOf(d),
    veg: (d.dietary_flags || []).some((f) => ['veg', 'vegan', 'jain'].includes(String(f).toLowerCase())),
    spice: d.spice_level || 0,
    about: d.short_description,
  }));
  mkdirSync('src/server/sara/menus', { recursive: true });
  writeFileSync(`src/server/sara/menus/${slug}.json`, JSON.stringify(menu, null, 2) + '\n');
  console.log(`${menu.length} dishes`, restaurant.id, restaurant.name);
} finally {
  await vite.close();
}
