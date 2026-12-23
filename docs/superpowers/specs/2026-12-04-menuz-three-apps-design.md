# Menuz: three apps on one server (design)

Approved by the owner with "lets go" (2026-12-04).

## Intent
One shared server is the single source of truth. Three apps are windows onto it:
- **HQ app** (owner only): onboard restaurants, create their logins, switch paid features, fix anything remotely from a phone or computer, see numbers. Designed AFTER the restaurant app.
- **Restaurant app** (each restaurant): runs the live floor and controls everything its diners see.
- **Customer app** (diners): views menus, scans, orders, plays, rates; features depend on the restaurant's subscription.

A change by a restaurant shows in the customer app and in HQ within seconds. A change by HQ applies to the restaurant and customer apps where relevant.

## Goals
- HQ can fix any restaurant's problem remotely: edit any menu, table, setting, order, login, and see what changed and who changed it.
- Security enforced by the server (row-level security), never only by the screens.
- The apps are separate sites with separate addresses.

## Non-goals / anti-goals
- No fake "live" data. Anything not backed by the server is labelled as preview.
- Nothing is removed or switched off in an app without telling the owner first.

## Approach (decided)
Supabase (free) as the server. Apps talk to it directly; roles and rules decide access:
| Role | Can |
|---|---|
| HQ admin (`platform_admins`) | everything; create restaurants and logins; change paid features; read the audit log |
| Restaurant staff (`restaurant_staff`) | their own restaurant only: menu, page, switches, tables, orders |
| Diner (anonymous) | read menus and profiles; act at a table only with its secret token (open_table, call_waiter, ask_bill, place_order) |

Paid features (Saरा AI, Table Order) live in `restaurants.features`; only HQ can change them (database trigger).
Every change to restaurants, menu and tables is written to `audit_log`; only HQ can read it.

## Build order
1. Base: HQ role + audit log + ask_bill + rotate code (server); customer app reads from the server and sends guest actions; restaurant app gets full navigation, premium floor, tables and codes, redeem prize code.
2. Menu editor. 3. Restaurant page + play and rewards. 4. Reviews and numbers. 5. Staff and settings. 6. HQ app on the same server.

## Constraints
Free Supabase tier (project may pause after a week of inactivity: keep-alive later). Customer app keeps a saved copy so it still opens if the server is unreachable.
