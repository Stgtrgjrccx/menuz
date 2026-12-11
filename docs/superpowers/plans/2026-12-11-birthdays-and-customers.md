# Birthdays and Customers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests give a phone number (required) and birthday (optional) when they create an account (no opt-in or opt-out choices anywhere); owners and managers see a Customers screen with today's and tomorrow's birthdays and send the preset birthday message from their own WhatsApp in one tap each; the birthday reward lands in the guest's Prizes for that day only.

**Architecture:** One new SQL file (`supabase/menuz_server_8.sql`, run by the owner in the Supabase SQL Editor) adds guest profile columns, per-restaurant birthday settings, a send log, and security-definer RPCs. A small pure helper module holds phone, date and message logic shared by both apps. The customer app collects the details at sign-up; the restaurant app gets a Customers screen (owner/manager only) and a two-tap birthday add on the waiter's guest card. Sending is a `https://wa.me/<phone>?text=<message>` link opened from the owner's phone; automatic sending is out of scope.

**Tech Stack:** React 18 + TypeScript + Vite, Supabase (Postgres RPCs, RLS), supabase-js, lucide-react, existing Liquid Glass CSS classes, the repo's plain-`assert` test files in `src/tests`.

**Spec:** `docs/superpowers/specs/2026-12-11-birthdays-and-wallet-design.md`

## Global Constraints

- Phone number is required at account creation; birthday (day and month, no year) is optional. There is NO opt-in or opt-out tick box and no setting for guests to turn messages off. Create-account shows one plain line: "By creating an account you agree to receive offers and birthday wishes from restaurants on Menuz."
- Google and Apple sign-in cannot reliably give phone or birthday (Apple gives neither; Google gives birthday only with a restricted permission and only if the guest made it visible). So after a Google/Apple sign-in the guest sees one extra "One more step" screen asking for phone (required) and birthday (optional). Those buttons are still "coming soon" until the last step before launch; build the screen as a shared component so it is ready.
- Phone numbers are not verified (no SMS check). Stored as digits with country code, `91XXXXXXXXXX`.
- The owner writes one message with `{name}` replaced by the guest's first name; the owner picks `day_before` or `day_of`.
- The reward is free text typed by the owner, valid for the birthday date only (to 23:59:59 IST of that date). It appears in the guest's Prizes; the waiter marks it used with the existing `prize_use`.
- Customers screen: owner and manager only (`restaurant_staff.role in ('owner','manager')`, plus HQ admin). A waiter ("staff") never sees phone numbers.
- Offer a send only for guests with a birthday and a valid phone.
- All dates and "today" are Asia/Kolkata.
- Everything in this plan is free to run. Wallet cards are dropped for now; automatic WhatsApp sending and SMS verification are later.
- Follow existing patterns: Liquid Glass classes, `rs-btn`, `PageTitle`/`Card` from `src/apps/restaurant/ui.tsx`, `sb.rpc(...)` from `src/apps/restaurant/server.ts`, `sbc` from `src/lib/guestClient.ts` in the customer app.
- Commit messages end with the two attribution lines from the session reminder.

## Review Focus

- A guest born on 29 February in a year that is not a leap year counts as 28 February (shows on 28 Feb, not never). Pinned in Task 1 and Task 3.
- A guest with no birthday or no valid phone never appears in the send queue; a waiter (non-manager) never receives phone numbers. Pinned in Task 3.
- Tapping Send twice (or two managers at once) creates one prize and one send record per guest per year. Pinned in Task 3.
- Phone formats guests actually type: `+91 98765 43210`, `098765-43210`, `9876543210`, `98765 4321` (too short), `abcdefghij`. Pinned in Task 1.
- A guest only appears in the Customers list of a restaurant where they have visited or ordered; another restaurant's owner must not see them. Pinned in Task 3.

---

### Task 1: Pure helpers (phone, birthday dates, message, WhatsApp link)

**Files:**
- Create: `src/utils/birthday.ts`
- Create: `src/tests/birthday.test.ts` (same `check(desc, fn)` + exported `runBirthdayTests()` pattern as `src/tests/applicationSeparation.test.ts`, including its self-run block at the bottom)

**Interfaces:**
- Produces:
  - `export const DEFAULT_BIRTHDAY_MESSAGE: string` — `'Happy birthday, {name}! Come and celebrate with us today.'`
  - `export function normalizeIndianPhone(raw: string): string | null` — digits with `91` prefix, or `null` if not a valid Indian mobile.
  - `export function isValidBirthday(day: number, month: number): boolean` — 29 Feb allowed.
  - `export function istDate(now: Date): { y: number; m: number; d: number }` — calendar date in Asia/Kolkata.
  - `export function daysUntilBirthday(day: number, month: number, from: { y: number; m: number; d: number }): number` — 0 if today, never negative (rolls to next year).
  - `export function fillBirthdayMessage(template: string, guestName: string): string`
  - `export function whatsappLink(phone91: string, text: string): string`

- [ ] **Step 1: Write the failing tests** in `src/tests/birthday.test.ts`:
  - `normalizeIndianPhone('+91 98765 43210') === '919876543210'`, `'098765-43210'` → `'919876543210'`, `'9876543210'` → `'919876543210'`, `'919876543210'` → `'919876543210'`.
  - `normalizeIndianPhone('98765 4321') === null`, `'abcdefghij' === null`, `'5876543210' === null` (Indian mobiles start 6–9), `'' === null`.
  - `isValidBirthday(29, 2) === true`, `(30, 2) === false`, `(31, 4) === false`, `(31, 12) === true`, `(0, 1) === false`, `(1, 13) === false`.
  - `daysUntilBirthday(15, 6, {y:2026,m:6,d:15}) === 0`, `(16, 6, {y:2026,m:6,d:15}) === 1`, `(14, 6, {y:2026,m:6,d:15}) === 364`.
  - Leap rule: `daysUntilBirthday(29, 2, {y:2027,m:2,d:27}) === 1` (counts as 28 Feb in 2027); `daysUntilBirthday(29, 2, {y:2028,m:2,d:28}) === 1` (real 29 Feb in 2028).
  - `fillBirthdayMessage('Happy birthday {name}! {name}!', 'Tom Hardy') === 'Happy birthday Tom! Tom!'`; with an empty template returns the default with the name filled; a name of `'   '` fills `there`.
  - `whatsappLink('919876543210', 'Hi & bye 🎂') === 'https://wa.me/919876543210?text=Hi%20%26%20bye%20%F0%9F%8E%82'`.
  - `istDate(new Date('2026-12-31T20:00:00Z'))` is `{ y: 2027, m: 1, d: 1 }` (IST is already the next day).
- [ ] **Step 2: Run to verify failure:** `npx tsx src/tests/birthday.test.ts` — Expected: FAIL (module `../utils/birthday` not found).
- [ ] **Step 3: Implement the module.** Phone: strip non-digits, drop a leading `91` or `0` when the remainder is 10 digits, require `/^[6-9]\d{9}$/`. `istDate`: use `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })` parts. `daysUntilBirthday`: build UTC midnight dates; for 29 Feb in a non-leap target year use 28 Feb.
- [ ] **Step 4: Run tests:** `npx tsx src/tests/birthday.test.ts` — Expected: all PASS, `0 failed`.
- [ ] **Step 5: Commit** (`feat: birthday helpers (phone, dates, message, WhatsApp link)`).

---

### Task 2: SQL part 8a — guest profile fields and waiter birthday add

**Files:**
- Create: `supabase/menuz_server_8.sql` (this task writes the first half; Task 3 appends the second half; the file is idempotent: `if not exists`, `create or replace`, `drop ... if exists`)
- Local verification only: the local Postgres test DB described in the repo notes (data dir `/tmp/pgt/d`, port 5544, `auth.uid()` shim reads `request.uid`).

**Interfaces:**
- Produces (SQL):
  - Columns on `public.guests`: `phone text`, `birth_day smallint`, `birth_month smallint`.
  - `public.guest_update_profile(p_phone text, p_birth_day int, p_birth_month int) returns boolean` — own row only (`auth.uid()`); raises `'Enter a valid mobile number'` when the phone does not normalise to `91[6-9]\d{9}`; both birthday parts null or both valid (29 Feb valid).
  - `public.staff_set_birthday(p_slug text, p_guest uuid, p_day int, p_month int) returns boolean` — `is_staff(p_slug)` only; guest must appear in `guest_visits` or `orders` for `p_slug`; validates the date; returns false when not allowed.
  - `public._days_until_birthday(p_day int, p_month int, p_from date) returns int` — same rule as the TypeScript helper (29 Feb → 28 Feb in non-leap years); internal, revoked from public.
  - `_guest_card` extended to include `'birth_day'`, `'birth_month'` (no phone).
- Consumes: `public.guests`, `public.is_staff(text)`, `public._guest_card(text, uuid)` from part 6.

- [ ] **Step 1: Write the SQL assertions first** in a scratch file under `/tmp/pgt/` (not committed): a DO block that, with `request.uid` set to a test guest, expects `guest_update_profile('abc',null,null)` to raise, `('+91 98765 43210', 29, 2)` to store `919876543210`, and `('9876543210', 30, 2)` to raise; `_days_until_birthday(29, 2, date '2027-02-27') = 1`; `staff_set_birthday` returns false for a non-staff uid and for a guest who never visited, true otherwise.
- [ ] **Step 2: Run against the local DB** after loading parts 1–7 and a minimal `restaurants`/`guest_visits` fixture — Expected: FAIL (functions missing).
- [ ] **Step 3: Write the SQL** in `supabase/menuz_server_8.sql` (header comment in the same style as part 7, "run once in the SQL Editor"). Grants: `guest_update_profile` to `authenticated`; `staff_set_birthday` to `authenticated`; revoke `_days_until_birthday` from public/anon/authenticated.
- [ ] **Step 4: Re-run the assertions** — Expected: all pass, no output errors.
- [ ] **Step 5: Commit** (`feat(sql): guest phone and birthday, waiter birthday add (part 8a)`).

---

### Task 3: SQL part 8b — owner settings, customers list, birthday queue, send log, birthday prize

**Files:**
- Modify: `supabase/menuz_server_8.sql` (append)

**Interfaces:**
- Produces (SQL):
  - Columns on `public.restaurants`: `birthday_on boolean not null default false`, `birthday_message text not null default 'Happy birthday, {name}! Come and celebrate with us today.'`, `birthday_reward text not null default ''`, `birthday_when text not null default 'day_of' check (birthday_when in ('day_before','day_of'))`.
  - `public.prizes.kind` check widened to include `'birthday'`.
  - Table `public.birthday_sends (restaurant_id text, guest_id uuid, year int, sent_at timestamptz default now(), sent_by uuid, primary key (restaurant_id, guest_id, year))`, RLS enabled, no policies (functions only).
  - `public.is_manager(rid text) returns boolean` — HQ admin, or `restaurant_staff.role in ('owner','manager')` for `rid`.
  - `public.staff_birthday_settings(p_slug text) returns jsonb` → `{on, message, reward, when}`; manager only.
  - `public.set_birthday_settings(p_slug text, p_on boolean, p_message text, p_reward text, p_when text) returns boolean`; manager only; message trimmed to 1–600 characters (empty → default), reward 0–120 characters, `p_when` in the two values.
  - `public.staff_customers(p_slug text) returns jsonb` — array of `{guest_id, name, phone, visits, last_visit, birth_day, birth_month, days_to_birthday}` for guests with a `guest_visits` or `orders` row at `p_slug` only; manager only.
  - `public.birthday_queue(p_slug text) returns jsonb` → `{ "items": [{guest_id, name, phone, birth_day, birth_month, days, sent}]}`; items are guests of this restaurant with a birthday and a valid phone whose `days_until_birthday` equals `0` for `day_of` or `1` for `day_before`; `sent` true when a `birthday_sends` row exists for this year; manager only; returns empty when `birthday_on` is false.
  - `public.birthday_mark_sent(p_slug text, p_guest uuid) returns boolean` — manager only; inserts the `birthday_sends` row (`on conflict do nothing`); when newly inserted and `birthday_reward <> ''`, inserts one `prizes` row (`kind 'birthday'`, `title` = reward, `expires_at` = 23:59:59 IST of the birthday date: today for `day_of`, tomorrow for `day_before`); returns true only when newly marked.
- Consumes: Task 2 columns and `_days_until_birthday`.

- [ ] **Step 1: Extend the scratch assertions:** manager vs waiter vs other-restaurant owner on every function (waiter gets exception `'Not allowed'`); a guest with no birthday is absent from `birthday_queue.items`; a guest who visited only restaurant B is absent from restaurant A's `staff_customers`; calling `birthday_mark_sent` twice returns true then false and leaves exactly one `prizes` row; 29 Feb guest appears in the queue on 28 Feb of a non-leap year (use a `p_from`-style test hook by temporarily setting `request.today` in the test shim, or assert via `_days_until_birthday` directly if `now()` cannot be shifted); reward expiry equals end of the correct IST date.
- [ ] **Step 2: Run — Expected: FAIL** (functions missing).
- [ ] **Step 3: Append the SQL.** All functions `security definer set search_path = public`; compute "today" as `(now() at time zone 'Asia/Kolkata')::date`; grants to `authenticated`.
- [ ] **Step 4: Re-run all scratch assertions (Task 2 and 3)** — Expected: all pass.
- [ ] **Step 5: Commit** (`feat(sql): birthday settings, customers list, queue, send log and prize (part 8b)`).

---

### Task 4: Customer app — phone and birthday at account creation, a post-Google/Apple step, and profile

**Files:**
- Modify: `src/utils/dinerProfile.ts` (`signUpDiner` signature and call to the new RPC)
- Modify: `src/components/home/AuthCard.tsx` (new fields on the sign-up tab)
- Modify: `src/components/home/EditProfileSheet.tsx` (edit phone and birthday later)
- Modify: `src/components/home/ProfilePanel.tsx` (show a prize with kind `birthday` with the label "Birthday treat")
- Modify: `src/lib/guest.ts` (the `Prize` mapping for kind `birthday`, if the type is declared there)

**Interfaces:**
- Consumes: `normalizeIndianPhone`, `isValidBirthday` from `src/utils/birthday.ts`; RPC `guest_update_profile`.
- Produces: `signUpDiner(name: string, email: string, password: string, extra: { phone: string; birthDay?: number; birthMonth?: number}): Promise<AuthResult>`.

- [ ] **Step 1: Write a failing test** in `src/tests/birthday.test.ts` (or a new `src/tests/signupFields.test.ts` if the helpers file would grow): `signUpDiner` is not callable without network, so test a pure validator `validateSignupExtra(extra)` added to `src/utils/birthday.ts` (`export function validateSignupExtra(e: { phone: string; birthDay?: number; birthMonth?: number }): string | null` returning an error message or `null`): empty phone → `'Enter your mobile number.'`; bad phone → `'Enter a valid 10-digit mobile number.'`; day without month → `'Pick both the day and the month, or leave birthday blank.'`; `(30, 2)` → `'That date does not exist.'`; valid → `null`.
- [ ] **Step 2: Run to verify failure** (`npx tsx src/tests/birthday.test.ts`).
- [ ] **Step 3: Implement** `validateSignupExtra`; in `signUpDiner` validate first (return `{ ok: false, error }`), then after `guest_ensure` call `sbc.rpc('guest_update_profile', ...)` with the normalised phone; if that RPC errors, return `{ ok: false, error: <friendly message> }` without leaving the guest half-created (the account exists, so the message tells them to sign in and add their number in Profile). `AuthCard.tsx` sign-up tab: mobile number input (`inputMode="tel"`, label "Mobile number"), birthday (two selects, "Birthday (optional)", help text "For a birthday treat"), and the single agreement line from Global Constraints under the button (no checkbox). New `src/components/home/OneMoreStep.tsx` (phone required, birthday optional, same validation) shown after any Google/Apple sign-in whose guest has no phone yet. `EditProfileSheet.tsx`: same two controls reading and writing via a new `sbc.rpc('guest_update_profile')`. Prize label for `birthday`.
- [ ] **Step 4: Run tests and typecheck:** `npx tsx src/tests/birthday.test.ts && npx tsc -b` — Expected: pass, no type errors.
- [ ] **Step 5: Visual check** with Playwright against `vite` on a spare port using a throwaway `zz-` harness (deleted afterwards): sign-up form at 390px width shows the three new controls without overflow; a bad phone shows the error text. Screenshot saved to the scratchpad, not committed.
- [ ] **Step 6: Commit** (`feat(customer): phone and birthday at account creation, a post-Google/Apple step, and profile`).

---

### Task 5: Restaurant app — Customers screen with birthdays, one-tap WhatsApp and settings

**Files:**
- Create: `src/apps/restaurant/useCustomers.ts`
- Create: `src/apps/restaurant/CustomersScreen.tsx`
- Modify: `src/apps/restaurant/RestaurantApp.tsx` (new `'customers'` entry in the `Tab` type and in the owner/manager-only navigation, following how `'team'` is gated; render `<CustomersScreen>` when active)

**Interfaces:**
- Consumes: RPCs `staff_customers`, `birthday_queue`, `birthday_mark_sent`, `staff_birthday_settings`, `set_birthday_settings`; `fillBirthdayMessage`, `whatsappLink`, `DEFAULT_BIRTHDAY_MESSAGE` from `src/utils/birthday.ts`; `sb` from `./server`.
- Produces:
  - `export interface Customer { guest_id: string; name: string; phone: string | null; visits: number; last_visit: string | null; birth_day: number | null; birth_month: number | null; days_to_birthday: number | null }`
  - `export interface BirthdayItem { guest_id: string; name: string; phone: string; birth_day: number; birth_month: number; days: 0 | 1; sent: boolean }`
  - `export interface BirthdaySettings { on: boolean; message: string; reward: string; when: 'day_before' | 'day_of' }`
  - `export function useCustomers(slug: string, enabled: boolean): { customers: Customer[]; queue: BirthdayItem[]; skipped: number; settings: BirthdaySettings | null; error: string; loaded: boolean; reload: () => Promise<void>; saveSettings: (s: BirthdaySettings) => Promise<boolean>; markSent: (guestId: string) => Promise<boolean> }` — loads on mount and every 60 s while visible; `error === 'setup'` when the functions do not exist yet (same convention as `useGuests`).

- [ ] **Step 1: Failing test** for the one piece of logic that is not UI: add `export function nextToSend(queue: BirthdayItem[]): BirthdayItem | null` (first item with `sent === false`, else `null`) to `useCustomers.ts` and test it in `src/tests/birthday.test.ts` with three cases (empty → null; all sent → null; second unsent returned).
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement** the hook and screen. Screen layout, top to bottom: (a) "Birthdays" card: title shows "Today" / "Tomorrow" per the restaurant's setting; list with a **Send on WhatsApp** button per guest (opens `whatsappLink(phone, fillBirthdayMessage(settings.message, name))` via `window.open(url, '_blank')`, then calls `markSent`), a **Send to next guest** button on top that does the same for `nextToSend(queue)`, sent rows greyed with a check; (b) "Birthday message" settings card: on/off toggle, message textarea with helper "{name} becomes the guest's first name", reward text input ("What do you give? Valid on the birthday only"), When = day before / day of, Save with the existing `Saved` indicator from `ui.tsx`; (c) "Customers" list: name, visits, last visit, birthday (day and month) or "—". Empty and `setup` states match `GuestsScreen`.
- [ ] **Step 4: Run tests and typecheck:** `npx tsx src/tests/birthday.test.ts && npx tsc -b`.
- [ ] **Step 5: Visual check** with a throwaway `zz-` Playwright harness and a mocked `sb.rpc`: queue of three guests (one sent), message preview, settings saved, 390px width, no horizontal overflow, buttons at least 44px tall. Harness deleted afterwards.
- [ ] **Step 6: Commit** (`feat(restaurant): Customers screen with birthday queue, one-tap WhatsApp and settings`).

---

### Task 6: Restaurant app — waiter adds a missing birthday from the guest card

**Files:**
- Modify: `src/apps/restaurant/useGuests.ts` (`GuestCard` gains `birth_day?: number | null; birth_month?: number | null`; new `setBirthday(guestId: string, day: number, month: number): Promise<boolean>` calling `staff_set_birthday`)
- Modify: `src/apps/restaurant/GuestCardView.tsx` (a line "Birthday: 15 Jun" or a small "Add birthday" control with day and month selects and a Save button)
- Modify: `src/apps/restaurant/GuestsScreen.tsx` and `TableSheet.tsx` (pass `onBirthday` through where `GuestCardView` is rendered)

**Interfaces:**
- Consumes: `staff_set_birthday` (Task 2), `isValidBirthday` (Task 1), `_guest_card` extension (Task 2).

- [ ] **Step 1: Failing test:** in `src/tests/birthday.test.ts` add `formatBirthday(day: number | null | undefined, month: number | null | undefined): string` to `src/utils/birthday.ts` and test `formatBirthday(15, 6) === '15 Jun'`, `formatBirthday(null, null) === ''`, `formatBirthday(29, 2) === '29 Feb'`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement** the helper, hook method and card UI (two selects, 1–31 and months, Save disabled until both chosen and valid; success replaces the control with the birthday line).
- [ ] **Step 4: Run tests and typecheck:** `npx tsx src/tests/birthday.test.ts && npx tsc -b`.
- [ ] **Step 5: Commit** (`feat(restaurant): waiter can add a guest's birthday from the guest card`).

---

### Task 7: Whole-feature verification and handover note

**Files:**
- Create: `docs/superpowers/plans/2026-12-11-birthdays-handover.md` (short: the one SQL file to run, in what order, what to click to test)

- [ ] **Step 1: Run everything:** `npx tsx src/tests/birthday.test.ts && npx tsc -b && npm run build:customer && npm run build:restaurant` — Expected: all pass and both builds succeed.
- [ ] **Step 2: Run the full local-DB assertions** from Tasks 2 and 3 once more against a database freshly loaded with parts 1–8.
- [ ] **Step 3: Write the handover note:** (1) open Supabase → SQL Editor → New snippet (blank) → paste `supabase/menuz_server_8.sql` → Run; (2) in the restaurant app turn on Birthday message in Customers and save a message and a reward; (3) sign up a test guest with phone, birthday set to tomorrow; (4) scan a table so the guest counts as a visitor; (5) Customers shows the guest under Birthdays; tap Send and confirm WhatsApp opens with the name filled in; (6) the reward appears in the guest's Prizes and the waiter can mark it used.
- [ ] **Step 4: Commit** (`docs: birthday feature handover`).

---

## Not in this plan (second plan)

Google Wallet and Apple Wallet cards (guest name, places visited, badge). Needs a free Google Wallet issuer account first; Apple Wallet waits for the Apple Developer account. Automatic WhatsApp sending and SMS verification are later.
