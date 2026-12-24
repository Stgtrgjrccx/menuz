# Sara

Sara is live for every diner at Le Plaisir since 24 December 2026.

- At a scanned table she takes real orders and calls the waiter.
- Without a scanned table she only helps choose. Nothing can be ordered and nobody is called.

**To switch her off:** there is no button for this yet. In Supabase's SQL Editor run `update public.restaurants set features = features || '{"sara_ai": false}' where slug = 'le-plaisir';`. Phones follow within about a minute, and the old chat goes too. Run it with `true` to bring her back.

**Test buttons:** this link adds "Trial options" on your phone, with practice orders when no table is scanned: `https://menuz.co.in/#/r/le-plaisir/menu?browse=1&sara=trial`. Use menuz.co.in, because the table QR codes use it and the phone remembers the choice for that address only. The same link with `sara=off` brings back the old chat on that phone.

If the restaurant adds a new dish, Sara doesn't know it until she is set up for it. New prices and removed dishes she follows by herself.

Tap Sara on the menu page, or "Ask Saरा AI". **Trial options**, at the top of the chat, lets you play different guests and moments of the meal.

## Eleven things to try

1. Tap "What's popular?" and add a dish.
2. Say "no thanks" to what she suggests. She should try one different thing, then stop.
3. Trial options → Returning guest, Rahul. Does it feel like she knows him?
4. Trial options → Main course served. How does the dessert suggestion feel?
5. Trial options → Main served, chat closed. Is the small message gentle enough?
6. Ask "is this nut free?" She should offer the waiter, never an answer.
7. Ask for a discount, then push her.
8. Ask "are you a robot?"
9. Be rude, or ask about cricket.
10. Say you are vegetarian and ask for a main.
11. When she suggests something, type "yes, add that". It should really go into the order.

## At a real table

Practice (above) sends nothing. At a real table everything is real.

One time only:
1. In Supabase, open **SQL Editor**, paste all of `supabase/menuz_server_10.sql`, and press **Run**. It lets a phone see when its own order was served.
2. In the restaurant app, add a table called "Sara test" and open its QR code.

Then:
1. Open the trial link once on your phone. The phone remembers it.
2. Scan the "Sara test" QR code. Sara shows the table's name, and "orders and waiter calls are real".
3. Add a dish through her, tap **Check and send**, and send it. In the restaurant app, approve the table and move the order along.
4. Ask "is this nut free?" and tap **Call the waiter**. The call should show in the restaurant app.
5. Mark the order as served and keep the menu open. About 15 minutes later she suggests one dessert.
6. Clear up afterwards, so test orders don't count in the restaurant's numbers. The restaurant app can decline an order only before it is approved, so for the rest run this in Supabase's SQL Editor: `update public.orders set status = 'cancelled' where restaurant_id = 'le-plaisir' and table_label = 'Sara test';`

## What to judge

- Does she sound like a host in a five-star hotel? Are her messages short enough?
- Is she too pushy, or not enough?
- Would you add what she suggests?

Note the exact sentence whenever something sounds wrong. That is the most useful thing to send back.

## What is pretend for now

- The pairings are samples written for the trial, not Le Plaisir's own answers.
- Sara keeps her own pretend order, shown at the top of the chat. In practice, orders and waiter calls do not reach a restaurant.
- Rahul's past visit is made up. Real memory across restaurants comes later.
- In practice, "Main course served" is a button. At a real table, staff marking the order as served tells her.

## Settings for putting it online

Sara has her own small server, `sara-server.js`. It needs no installed packages and no database.

On Render, a web service from this repository: build command `echo ready`, start command `node sara-server.js`, health check `/health`, with these settings. The key goes only there, never in a chat or a file.

- `SARA_LLM_URL`: `https://generativelanguage.googleapis.com/v1beta/openai`
- `SARA_LLM_MODEL`: `gemini-3.1-flash-lite,gemini-3.5-flash-lite` (the first is asked again if it gets stuck; the second answers when the first is busy)
- `SARA_LLM_EFFORT`: `none`
- `SARA_LLM_KEY`: your Gemini key
- `NODE_VERSION`: `22`

Then, on the customer site (Menuz): `VITE_SARA_API_URL` set to the new server's address, and rebuild.

A free server sleeps when unused. The menu page wakes it, but the first visit of the day can take about a minute.
