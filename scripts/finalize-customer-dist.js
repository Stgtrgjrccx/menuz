/**
 * The customer app is built from customer.html, so Vite emits dist-customer/customer.html
 * and no index.html. render.yaml publishes ./dist-customer with a rewrite of /* to
 * /index.html, which means every request resolves to a file that does not exist.
 *
 * Copy the built entry point to index.html so the published directory has one.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distCustomer = path.join(path.resolve(__dirname, '..'), 'dist-customer');

const src = path.join(distCustomer, 'customer.html');
const dest = path.join(distCustomer, 'index.html');

if (!fs.existsSync(src)) {
  console.error(`finalize-customer-dist: ${src} not found — did vite build --mode customer run?`);
  process.exit(1);
}

fs.copyFileSync(src, dest);
console.log('finalize-customer-dist: wrote dist-customer/index.html');

// Keep the customer build small: the pitch decks and slide images are sales material for HQ,
// not something a diner scanning a QR code on a slow phone should ever have on the site.
const pitchFiles = [
  'pitch_slides',
  'presentation.html',
  'Menuz_Executive_6Slide_Pitch_Deck.pdf',
  'Menuz_Executive_6Slide_Pitch_Deck.pptx',
  'menuz_complete_pitch_and_product_deck.pdf',
  'menuz_executive_pitch_deck.pdf',
  'menuz_executive_pitch_deck.pptx',
  'manifest-hq.json',
  'manifest-owner.json'
];
for (const name of pitchFiles) {
  fs.rmSync(path.join(distCustomer, name), { recursive: true, force: true });
}
console.log('finalize-customer-dist: removed pitch decks and non-customer files');
