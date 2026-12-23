// The restaurant app is built from restaurant.html, so Vite emits dist-restaurant/restaurant.html.
// Static hosting serves index.html, so copy it there.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const dir = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'dist-restaurant');
const src = path.join(dir, 'restaurant.html');
if (!fs.existsSync(src)) { console.error('finalize-restaurant-dist: restaurant.html not found'); process.exit(1); }
fs.copyFileSync(src, path.join(dir, 'index.html'));
console.log('finalize-restaurant-dist: wrote dist-restaurant/index.html');
