# QR Work Station (restaurant app) — design

## Intent
Each restaurant makes its own table codes inside the restaurant app. Every table has its own code, always on the table. The code must not look like a generic QR, must stay perfectly scannable, and the process must feel simple and premium.

## Goals
- One design chosen per restaurant, applied to every table. Each table keeps its own token in the link.
- Restaurant logo in the centre.
- Every finished code is decoded with `jsqr` and must return that table's exact link. A code that fails cannot be finalised.
- Downloads: PNG and SVG per table, labelled with the table name, plus "download all".
- Link base comes from one setting (`VITE_CUSTOMER_URL`), so the new domain is a one-line change. Old onrender links keep working.

## Non-goals (now)
- Print / placement layouts (later, per user).
- Replacing the QR with a non-QR format (phones' cameras only open QR links; NFC tags were declined).
- Auto-calling a paid AI image API at launch.

## Anti-goals
- A pretty code that fails on a real phone.
- Dark-on-light inverted codes, logo above ~38% of width, missing quiet zone.

## Approaches
1. **Built-in styles only (free, instant).** Shapes (circle, hexagon, arch, octagon, leaf, ticket, shield, scalloped), picture-blended codes (the restaurant's own food/venue photo shows through the dots), logo badge. Always scannable. Still reads as a code.
2. **AI artwork codes (best look).** Open ControlNet QR models (Stable Diffusion) paint a scene around the code. Hosted options: Magic Hour API (credits), QR Code AI, Canva, Imagine.art, QRArt (from $15 per code). Needs a paid service or a GPU; ~1 in 3 outputs fails scanning, so each must be checked.
3. **Hybrid (recommended).** Approach 1 built in, plus "Upload your own art code" in the work station: the app shows the exact link for the table, the restaurant (or Menuz HQ) makes the artwork in any AI tool, uploads it, and the app decodes it and accepts it only if it returns that table's link. A direct API call can be added later without redesign.

## Decision
Hybrid (approach 3). Built-in styles ship at launch for free; AI art is an optional upgrade per restaurant.

## Left to the builder
Exact palette presets per style, SVG export of picture-blended codes, how uploaded art is stored (`restaurant-media` bucket), and the work station UI inside the Tables tab.

## Open item
Domain name (from the user) for the QR link base.
