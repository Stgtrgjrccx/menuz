# Sara AI — Design

Status: reviewed against the code on 2026-12-23, awaiting owner approval. Date: 2026-12-03.

## 1. Goal

Sara is a paid "AI mode plan" digital host for diners at a restaurant. She answers basic restaurant questions from restaurant-supplied information and gently upsells pairings and accompaniments. Target: at least 6 in 10 conversations add items because of Sara. Diners only meet her when the restaurant has subscribed (`hasSaraAi`). The plan sits on top of Menuz Order, which integrates with the restaurant's POS, so order status (placed, served) is known.

## 2. Hard rules (never broken)

- No discounts, no price changes. "Combos" only means pairings and accompaniments.
- Answers only from the restaurant's blueprint and menu. Basic questions only, nothing in detail.
- At even ~10% doubt (allergens, ingredients not in the blueprint, special requests, anything off-script) she shows the call-waiter popup inside the chat; the chat stays open.
- Honest identity: she is "Sara". If sincerely asked whether she is a bot: "I'm Sara, the restaurant's digital host." She never claims to be human.
- A declined item is never offered again in that meal. After a "no" she may try one different item per meal by default (restaurant-configurable), then stops.
- English only in v1.

## 3. Voice

Soft, warm, professional, personal. Short messages, no lists of bullet points in speech, no "As an AI". Uses the diner's name (when known) and table number. Reasons for a pairing are one human sentence ("The Butter Chicken is rich, so a cold Masala Chaas cuts through it").

### Look: the mascot

Sara has a mascot, chosen by the owner: a mint-green translucent jelly dome with large glossy eyes, lashes, blush and a small smile (`docs/sara-mascot/sara-final.png`). It is one character with one look in every restaurant, so diners recognise her everywhere (her memory of a diner spans restaurants). It appears as the chat avatar, the greeting, and above the call-waiter popup. Mockup: `docs/sara-mascot/chat-mockup.png`. Transparent version: `docs/sara-mascot/sara-transparent.png`. Motion prototype (approved by owner 2026-12-23): `docs/sara-mascot/animation/`, with six states tied to the chat: resting, hello, thinking (reply loading), talking (reply appearing), item added, call the waiter. She holds still for diners who have reduced motion switched on.

## 4. Reply format

Every reply is structured: `{text, cards[{dishId, reason}], callWaiter, suggestedChips}`.
Cards are swipeable photo cards: photo, name, price, one-line reason, one-tap **Add**. Add puts the item straight in the cart and Sara confirms ("Done, added!"). Image plus text is the default for anything about food.

## 5. Suggestion box

A row of tappable question chips sits directly above the text input, always visible. It starts with generic questions ("What's popular?", "Something not spicy?", "What goes with this?", "Vegetarian options?") and adapts: chips come from the restaurant's most frequently asked questions (learned, see 8) and from cart context. Tapping a chip sends it as a message.

## 6. When she upsells (timing)

Sara knows order status from the POS, so timing is event-driven:

| Trigger | Offer |
|---|---|
| Diner asks her something at the start | Starter or drink, never in her first message unprompted |
| Main added to cart with no drink/side | Restaurant's top-ranked pairing, then an accompaniment |
| Right after any Add | A "goes well with this" card |
| Order placed, mid-meal | Gentle drink re-offer if the diner opens chat |
| Main course marked **served** in POS + restaurant-set delay (default ~15–20 min) | Gentle nudge: "How is everything? Shall I show you dessert?" with one named dish |
| Before checkout | One last "anything to go with that?" |

Rules: never more than one proactive nudge per trigger; no nudge while the diner is mid-typing; respect declines (section 2). Items offered are chosen by the restaurant-supplied ranking first, then learned patterns.

Evidence behind this is directional only (see section 12).

## 7. Diner profiling

Sara knows who she is talking to. A profile is built over time from real interactions, **across all restaurants on the plan**: stated and observed preferences, likes, dislikes (e.g. veg/non-veg, spice level, Jain, favourite cuisines, declined items, accepted pairings). Used to personalise greetings and suggestions ("Your usual Masala Chaas?").

Owner decision: profile memory spans all restaurants on the plan. Sara may say "Last time at X you had Y; here we have something similar, would you like to try it?" Owner's instruction: do what is best and keep Sara looking professional. My calls: only taste tags (veg, spice level, liked dishes) go to the free LLM, never names or phone numbers; diners get a short notice in their first chat.

Privacy requirements (to confirm before launch, not optional): disclose profiling in the privacy policy and at first chat; diner can view and delete their profile; guests (no login) get only in-session personalisation; no sharing of one diner's profile with a restaurant beyond aggregate stats; allergy data is advisory only and never a substitute for the waiter (existing disclaimer stays).

## 8. Learning (patterns per restaurant)

Sara learns from every conversation, but safely: learning changes **rankings and suggestions, not rules**. Mechanism: log suggestion and outcome events; a periodic job computes per-restaurant stats (which pairing, moment and phrasing convert); the blueprint's "learned layer" re-ranks upsell candidates within the restaurant-provided list and adjusts chip order. Learned items never override the restaurant's ranking constraints, and never include anything outside the restaurant's menu. The restaurant sees what she learned on the dashboard.

## 9. Restaurant blueprint

Per-restaurant JSON built from an MCQ questionnaire generated from the restaurant's uploaded menu (no recipes needed). Covers: pairing rankings and accompaniments, upsell priority, spice/allergen/diet rules, dish descriptions Sara may use, serving times, tone preferences, things she must not say, nudge delay, escalation rules. Unclear items get follow-up questions. This is built after the chat (build order below).

## 10. Dashboard

Top row: revenue Sara generated; items she pushed; acceptance rate (marker at 60%); average extra spend per table. Below: best-performing pairings; breakdown by moment (starter, main, dessert, checkout); what Sara has learned.

Attribution: an item counts as Sara's when added from a Sara card, or suggested in chat and added within a few minutes, and the order was actually placed. Items the diner adds on their own are not counted.

## 11. Architecture

- Server endpoint in `server.js` (Render) holds the LLM API key, injects menu, blueprint, profile and cart state into the prompt, and returns the structured reply. Provider-agnostic; start on a free hosted model, switch to paid when multiple restaurants are onboarded. Note: free tiers have rate limits and some may use prompts for improvement; the profile data question (section 7) must be settled before sending real diner data to a free provider.
- Client: rework `src/components/AiAssistantDrawer.tsx` (card replies, suggestion chips, call-waiter popup, greeting). The existing keyword fallback remains as a degraded mode.
- Supabase tables (to be designed in the plan): blueprints, diner_profiles, sara_events (suggested/added/placed), learned_rankings.
- Events from Menuz Order/POS feed order status. Owner decision: integrate directly with Petpooja (many target restaurants use it); do not replace the POS. Menuz pushes orders into Petpooja and receives status callbacks. This is a separate project with its own design. Menuz must apply for Petpooja partner access first (draft email in `docs/petpooja-partner-email-draft.md`). Today the Petpooja push in `src/services/petpoojaService.ts` is simulated and nothing comes back. If Petpooja has no "served" status, use "ready" plus the restaurant's delay.
- Feature flag by restaurant slug stays, to be replaced by the plan flag.

## 12. Market research notes (honest limits)

Sources agree on the general order: drinks and starters early, add-ons with the main, dessert once the table is cleared, a last prompt at checkout. Naming a specific dish beats asking generically; prompts work best when the suggestion complements the chosen main. Larger groups add shared starters, drinks and desserts. Cart/checkout prompts are claimed to convert best. Pune-specific data is thin: mastani is a strong local dessert culture; veg and Jain thali restaurants are common (Jain thalis without onion/garlic, upwas items), so diet filters matter; weekend and holiday dinner peaks. No independent study of timing or Pune attach rates was found, and most figures are vendor claims. Treat timings as hypotheses; Sara's own events data (section 8, 10) is the real source and the nudge delay is configurable for that reason.

## 13. What the code does today (review, 2026-12-23)

- **Orders stay on the diner's phone.** `placeOrder` (`src/store/restaurantStore.ts`) only updates local state. The sync payload (`src/lib/cloudSyncManager.ts`) carries restaurants, menus, tables and categories, not orders. The kitchen screen on another device never receives them.
- **Waiter calls stay on the diner's phone.** `callWaiter` only adds a local notification. Sara's call-waiter popup would tell the diner help is coming when nobody was told.
- **Diner accounts are per phone** (`src/utils/dinerProfile.ts`). Memory cannot follow a diner to a new phone.
- **All POS pushes are simulated** (Petpooja, RoyalPOS, Recaho, RanceLab).
- **Security: `POST /api/state` in `server.js` has no login check**, so anyone who knows the address can change restaurants, menus and prices.
- The current drawer calls a Supabase function that is not in the repo, and falls back to keyword matching.

Useful things already there: menu items carry `allergens`, `dietary_flags`, `spice_level`, `pairing_item_ids`, `pairing_reason` and `item_type`; orders carry `diner_id`.

## 14. Build order (proposed)

1. **Sara's chat, trial version.** One restaurant, hand-written blueprint, cards, chips, call-waiter popup, voice, animated mascot. For the owner to judge how human she sounds. Not shown to real diners.
2. **Live link.** Orders, order status, waiter calls and diner accounts go through the server to the restaurant's screen; `/api/state` requires a login. Required before any real diner uses Sara, and required by Petpooja too.
3. **Questionnaire** generated from an uploaded menu.
4. **Petpooja**, once partner access is granted (own design).
5. **Memory across restaurants, tracking, learning, dashboard.**

Reviewer's calls, open to correction:
- The model never sees the diner's name. It writes a placeholder and our server fills the name in. Past dishes are sent without identity.
- The server checks every reply before showing it: only dishes on this menu, menu prices only, nothing previously declined. A reply that fails becomes a call-waiter popup.
- Allergy questions always go to the waiter, whatever the model says.
- A nudge while the chat is closed appears as a small bubble beside Sara, never a full-screen interruption.
- If the AI service is down or over its free limit, Sara still offers the restaurant's own pairings and the call-waiter button.

## 15. Open items

- Privacy and consent wording for cross-restaurant profiling.
- Which free LLM, once data sensitivity is settled.
- POS "served" event name and delivery path.
- Default nudge delay (proposed 15–20 min after main served).
