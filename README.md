# Menuz

Menuz is a restaurant platform for India. Diners scan a QR code at their table to see the menu with
photos, order, call a waiter, ask for the bill, and play small games. Restaurants run their floor,
tables and orders from a staff app. Menuz HQ manages all restaurants.

## The apps

| App | Who uses it | Folder | Live site (Render) |
|---|---|---|---|
| **Customer app** | Diners | `src/apps/customer` | `menuz.co.in` (also `menuz-8bha.onrender.com`) |
| **Restaurant app** | Owners, managers, waiters | `src/apps/restaurant` | `restaurant.menuz.co.in` (also `menuz-restaurant.onrender.com`) |
| **HQ app** | Menuz team (master admin) | `src/apps/hq` | `menuz-hq.onrender.com` |
| **Sync server** (optional, old) | HQ / customer sync | `server.js` | not deployed today |

The customer and restaurant apps use **Supabase** (database + live updates). The files in `supabase/`
are the database setup scripts.

## Run it on your computer

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). To run the old sync server:

```bash
HQ_ADMIN_PASSPHRASE=choose-one RESTAURANT_PARTNER_PIN=choose-one node server.js
```

## Check your work

```bash
npm run typecheck        # finds type mistakes
npm run lint             # finds React hook mistakes and unused code
npm test                 # runs the automatic tests
npm run test:separation  # builds everything and checks the apps stay separate (slower)
```

These run automatically on every pull request (see `.github/workflows/checks.yml`).

## Build each app

```bash
npm run build:customer    # -> dist-customer
npm run build:restaurant  # -> dist-restaurant
npm run build:hq          # -> dist-hq
npm run build:owner       # -> dist-owner
npm run build:all         # customer + owner + hq + combined
```

## Deploy (Render)

Each app is a Render **static site** that rebuilds when `main` changes. `render.yaml` describes them.

| Render service | Build command | Publish folder |
|---|---|---|
| Menuz (customer) | `npm install; npm run build:customer` | `dist-customer` |
| menuz-restaurant | `npm install && npm run build:restaurant` | `dist-restaurant` |
| menuz-hq | `npm install && npm run build:hq` | `dist-hq` |

Settings (names only, values live in the Render dashboard, never in Git):

- Restaurant app: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Customer app: `VITE_MAPBOX_TOKEN`
- Sync server (only if deployed): `HQ_ADMIN_PASSPHRASE`, `RESTAURANT_PARTNER_PIN`, `DATABASE_URL`,
  `EXTRA_ALLOWED_ORIGINS`, `TRUSTED_PROXY_HOPS`

## Rules for changes

- Work on a branch, open a pull request, wait for the **Checks** to pass, then merge.
- Never commit passwords, keys or customer data.
- The files in `backups/` are copies of real data. Do not delete them.
