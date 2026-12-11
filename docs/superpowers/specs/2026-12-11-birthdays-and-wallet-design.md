# Birthday messages, customer list and wallet card — design

## Intent
Restaurants greet guests on their birthday from the restaurant's own WhatsApp number, with a same-day reward, and guests can keep a small Menuz card in their phone wallet so their phone can remind them when they pass a restaurant they know.

## Decisions made by the owner
- Phone number is required at sign-up. Birthday (day and month) is optional; a waiter can add it in two taps from the guest card.
- Phone numbers are not verified by SMS yet (later).
- Birthday message: the owner writes it once per restaurant, with the guest's name filled in. The owner chooses to send it the day before or on the day.
- Reward: the owner types any reward. It is valid for the birthday date only. It appears in the guest's Prizes and the waiter marks it used (existing prize flow).
- Sending: Approach A, always available. The Customers screen shows today's and tomorrow's birthdays and opens the owner's own WhatsApp with the message ready, one guest at a time. Offered both as a per-guest Send button and a "Send to next guest" button. Full automation per restaurant comes later through a WhatsApp business provider; the data and screens stay the same.
- Access: owner and managers.
- Customers screen also shows visit count and last visit.
- Wallet card shows only: guest name, number of places visited, and a badge if the guest has one. No other text. Card levels come later.
- Wallet: only Apple's own Wallet and Google's own Wallet; no third-party pass services. Google Wallet first (free). The Apple Wallet button is shown as "coming soon" and turns on when the owner buys the Apple Developer account. Only free parts are built now.
- The wallet card is a separate second plan; this design's first plan covers birthdays and the Customers screen.

## Goals
- Birthday greeting is one tap per guest from the restaurant's own number.
- No guest is contacted without a clear opt-in tick at sign-up.
- Everything in the first release runs free.

## Non-goals (now)
- Automatic WhatsApp sending, SMS verification, card levels, the passing-by reminder on Apple until signing is available.

## Anti-goals
- Messaging guests who did not opt in. Showing a guest's phone number on the wallet card. Claiming Apple Wallet works before it does.

## Approaches
A) One-tap sending only. B) Automatic WhatsApp sending from day one. C) A now, B per restaurant later. Owner chose A, with B left open.

## Constraints
- WhatsApp's own link opens one chat at a time, so there is no true "send to everyone at once" without the paid automatic route.
- Apple passes list at most 10 locations. Each guest's card lists up to 10 restaurants: the ones they have visited plus the nearest. Menuz refreshes the list when the guest visits somewhere new.
- Existing guest record holds name and email only. New: phone, birthday, opt-in, plus owner message and reward text per restaurant.

## Left to the builder
Exact table and function names, daily birthday query in India time, Google Wallet issuer setup steps, how the opt-in is recorded and shown, and how the card is refreshed.
