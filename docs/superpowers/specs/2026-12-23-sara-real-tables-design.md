# Sara at real tables: design

Approved by the owner 2026-12-23. Stage 2 of `2026-12-03-sara-ai-design.md`.

**Why:** in the trial, Sara's orders and waiter calls were pretend. The restaurant app already receives real ones, so she should use the same path.

**Rules**
- Only a phone that has opened the trial link sees her. The phone remembers it (`sara=off` ends it).
- Real mode needs a table the server has confirmed. Otherwise she practises with a pretend order.
- "Add" uses the same table order as the menu. The guest checks it and sends it with the usual button. Sara never sends it.
- She says someone is coming only after the server accepted the waiter call.
- Dessert: 15 minutes after staff mark an order with a main course as served, one suggestion. Not while anything is still cooking, once the bill is asked for, after the party has left, or while the guest is typing. If staff do not mark it, she stays quiet.
- The normal "Call waiter" button also waits for the server before it says "alerted".

**Approaches considered**
- *Guest taps send (chosen):* the full order and price are seen first, so a misunderstanding is never cooked.
- *Sara sends from the chat:* one step fewer, but a wrong dish could reach the kitchen.

**Not included:** other restaurants, Petpooja, memory between visits, showing her to real diners.

**Parts**
1. Database part 10: `orders.served_at`, and `my_orders(ids)`, which tells a phone the status of orders whose unguessable id it holds. Nothing about other people's orders.
2. Orders remember the server's id once sent.
3. `saraSession.ts`: one place that decides between the pretend and the real order.
4. Sara's server: told which dishes are already sent; stays silent about dessert when no main course was served.
5. Browser tests against a stand-in for the database.
