# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Menuz has two apps that must never be confused:

1. **Menuz customer app (diners).** Pune diners scan a table QR or tap an NFC tag to open a restaurant's menu, order, win prizes, share photos and leave honest ratings. Phone-first.
2. **Menuz restaurant app (restaurants).** Owners and managers of partner restaurants. They use it on a phone from anywhere and on a tablet at the counter. Their job: run the floor live (tables, waiter calls, orders) and control everything the diner sees for their own restaurant.

## Product Purpose

**The restaurant app is the backend of the Menuz customer app.** Everything a diner sees for a restaurant (menu, dishes, photos, prices, sold-out items, prizes and offers, live trivia and its difficulty, About/Story, owner and chef portraits, logo, Google review link, table QR/NFC codes) is created and switched on here by that restaurant. Nothing in the customer app is hard-coded once this exists.

The restaurant app and the customer app are two separate sites with two separate addresses, two builds and two Render services. Opening one must never open the other.

## Positioning

A restaurant gets a discounts-and-honest-ratings hub for its diners, and one control panel that runs both the live floor and the diner experience.

## Operating Context

- Restaurant staff are busy and often standing; the live floor must be readable at arm's length on a counter tablet.
- Sign-in for now: pick your restaurant, then a demo PIN. Real accounts come with the Menuz server.
- No real server yet: data lives in the browser store. Anything needing a server (real signed table codes, real subscriptions, real orders across devices) is shown honestly as pending.
- Paid features (Saरा AI, Table Order) are switched on by Menuz, not by the restaurant; the restaurant sees their status.

## Capabilities and Constraints

Restaurant app, first version, all confirmed by the owner:
- Live floor: every table at a glance (empty, ordering, food ready, waiter called, bill asked), waiter calls on top with one tap "on my way", today's numbers, kitchen order queue.
- Full menu control: dishes, categories, photos, prices, veg/non-veg, sold-out, hide, reorder.
- Live Trivia on/off plus Easy/Medium/Hard; wheel prizes, scratch-card offers, daily limits.
- Profile and story: logo, About, owner and head chef names and photos, story, hours, Google review link.
- Table QR and NFC codes: see, print, add and remove tables.
- Paid-feature status; reviews and ratings view.
- Customer app work and restaurant app work stay separate; the customer app is not changed by this work except through shared data.
- Launch restaurants for trials: Le Plaisir, Paasha (JW Marriott), Chitale Bandhu Mithaiwale.

## Brand Commitments

Menuz orange (#F4511E) is the brand colour. The customer app uses an Apple-style Liquid Glass look; the restaurant app follows the same guidelines.

## Evidence on Hand

Logos for 8 partners in `public/logos/`. Existing restaurant dashboard code in `src/pages/ManagerDashboard.tsx` and `src/pages/KitchenKDS.tsx` (to be replaced). No real restaurant staff accounts, no real order traffic yet.

## Product Principles

1. The restaurant is in control; the diner app is a view of what the restaurant set here.
2. Live floor first: urgent things (waiter calls, ready food) can never be missed.
3. Two apps, two addresses, no mix-ups.
4. Be honest about what needs the server; never fake live data as real.
5. Simple enough for a busy owner, powerful enough to customise everything.

## Accessibility & Inclusion

Large touch targets for counter tablets, readable at arm's length, no meaning by colour alone, respect reduced motion and reduced transparency.
