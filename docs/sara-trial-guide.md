# Trying Sara

Sara's trial chat is at Le Plaisir only. Diners cannot see it: it opens only with this ending on the menu link, `/#/r/le-plaisir/menu?sara=trial`. Opening the same link with `?sara=off` hides it again.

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

## What to judge

- Does she sound like a warm person who works there, or like a machine?
- Is she too pushy, or not enough?
- Would you add what she suggests?

Note the exact sentence whenever something sounds wrong. That is the most useful thing to send back.

## What is pretend for now

- The pairings are samples written for the trial, not Le Plaisir's own answers.
- Orders and waiter calls do not reach a restaurant.
- Rahul's past visit is made up. Real memory across restaurants comes later.
- "Main course served" is a button. Later the billing system will tell her.

## Settings for putting it online

These go on `menuz-api` in Render. The key goes only there, never in a chat or a file.

- `SARA_LLM_URL`: `https://generativelanguage.googleapis.com/v1beta/openai`
- `SARA_LLM_MODEL`: `gemini-3.1-flash-lite,gemini-3.5-flash-lite` (the second answers when the first is busy)
- `SARA_LLM_EFFORT`: `none`
- `SARA_LLM_KEY`: your Gemini key
