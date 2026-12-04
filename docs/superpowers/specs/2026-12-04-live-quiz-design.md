# Live Quiz (Trivia) – design

## Intent
Restaurants run a live quiz 2–4 times a day to bring diners in. Owner setup must take under 5 minutes, with as much automated as possible. Diners play from the table. Winners get the prize the owner set.

## Goals
- Owner picks topics (General knowledge, Guess the logo, Sports & Cricket, Geography & Travel, Movies/Bollywood/Music, Food & Drink), questions are written by AI, owner previews/edits/regenerates one or all, sets prize, goes live, ends the round.
- A table's score = average of its players' scores. Highest-average table wins (tie: faster). Owner sets the number of winning tables and the prize. A one-player table is just that player.
- No question repeats the same day for a restaurant; a question may return after 2 days.
- History tab: every past round with topics, all questions and answers, winning table(s), prize, scores, redeemed or not.
- Winner announcement to nearby diners.
- "Run again" repeats the last round's setup with fresh questions.

## Round rules (owner decisions, 2026-12-04)
- 10 questions by default; the owner sets how many.
- 10 seconds per question; an unanswered question moves on by itself.
- Everyone plays the same question at the same time (server clock). When the last question ends, the round ends by itself and every phone playing shows the Top 3 (name and table number). No End button needed; the owner can still stop a round early.
- Questions: one short, simple line each (max ~15 words); language difficulty follows Easy/Medium/Hard.
- Diners join with a name (pre-filled from their Menuz profile), so Top 3 shows name and table number. The nearby banner outside the restaurant shows table number only.
- Start: owner opens the lobby first (diners see a "Join the quiz" banner and join); after announcing it, the owner taps Start the quiz. Late joiners score nothing for missed questions.

## Non-goals (this build)
- The "2 in 12 tables" odds for scratch card and Win review (separate next step).
- Phone push notifications outside the app (later; needs opt-in and, on iPhone, home-screen install).
- Sara AI (reuses the same Gemini key and server function later).

## Anti-goals
- A quiz that cannot go live because the AI is down: a small built-in question set is the fallback.
- Questions going live unseen: the owner must preview before Go live.
- Naming or tracking diners without consent: announcements show the table number only.

## Constraints
- Server: Supabase. AI key (Gemini) lives only as a server secret in a Supabase Edge Function; never in the apps.
- Owner decisions: AI = Google Gemini; model name is a server setting so it can be swapped. Search grounding for fresh current affairs.
- Guess the logo uses the 8 partner restaurant logos in `public/logos/` (AI cannot draw logos).
- No horizontal scrolling on phone; four-section phone nav stays (quiz lives under Play).

## Approaches considered
A. Bank first, AI later – works without a key, but repeats and needs a second build. B. AI first via Edge Function with small built-in fallback (**chosen**, per owner). C. Bank only – rejected (repeats).

## Design
Data (new SQL part 5): `trivia_rounds` (restaurant, topics, difficulty, questions, prize, winners_count, status draft/live/ended, started/ends/ended, result), `trivia_answers` (round, table, player, score, time), `trivia_used_questions` (restaurant, question hash, used_on).
Server: Edge Function `generate-quiz` (staff-only, calls Gemini, drops questions used in the last 2 days, falls back to built-in set); RPCs `trivia_start`, `trivia_submit` (diner, by table token), `trivia_end` (computes winners), `trivia_nearby_feed` (recent wins near a location).
Restaurant app (Play → Quiz): Start a quiz → topics → preview/edit/regenerate → prize and winners → Go live → live scoreboard by table → End round → winners + History tab; owner marks a quiz prize as redeemed (delivers the deferred redeem for quiz prizes).
Customer app: quiz button on live restaurants; one player per phone; table grouping from the table token; result screen. Home/menu banner "Trivia live at X. Table 5 won a free dessert!" for restaurants near the diner (uses location only if the diner allows it).

## My calls (owner can change)
- Announcement: in-app banner (option A), table number only.
- Round defaults: 10 questions, 1 winning table, owner-controlled lobby.
- Setup defaults come from the last round.
- Prize is picked from the restaurant's prize list or typed in.
- Winners are decided automatically when the last question ends.

## Build order
1. SQL part 5 + restaurant Quiz setup/preview/edit/go-live/end/history with built-in questions (works end to end without AI).
2. Customer quiz play + table averages + winner screen + redeem.
3. Edge Function + Gemini key: AI questions, web grounding, no-repeat rule.
4. Nearby winner banner.
