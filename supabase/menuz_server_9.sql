-- ============================================================================
-- MENUZ SERVER SETUP, PART 9  (run AFTER menuz_server_8.sql)  -  safe to run more than once
-- Live floor plan:
--   * each restaurant's real floor plan (walls, zones, fixtures, settings)
--   * new table states: reserved and cleaning
--   * the first order of a table's visit waits for a waiter to approve it (stops prank orders);
--     scanning the QR alone only opens the menu and never changes the table
--   * the waiter who approves is linked to the table ("served by")
--   * move a party to another table, join tables for a big party, close a table into cleaning
-- ============================================================================

-- ---------- tables: new states and links ----------
alter table public.dining_tables drop constraint if exists dining_tables_status_check;
alter table public.dining_tables add constraint dining_tables_status_check
  check (status in ('free','reserved','seated','ordering','ready','bill','cleaning'));

alter table public.dining_tables add column if not exists approved_at   timestamptz;  -- this visit is approved
alter table public.dining_tables add column if not exists served_by     uuid references auth.users(id) on delete set null;
alter table public.dining_tables add column if not exists reserved_name text;
alter table public.dining_tables add column if not exists reserved_for  timestamptz;
alter table public.dining_tables add column if not exists joined_to     text references public.dining_tables(id) on delete set null;

-- ---------- orders: 'awaiting' = sent by a guest, not yet approved by a waiter ----------
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('awaiting','received','preparing','ready','served','cancelled'));
alter table public.orders add column if not exists approved_by uuid references auth.users(id) on delete set null;

-- ---------- the floor plan itself ----------
-- plan: { width, height (metres), walls[], zones[], fixtures[], settings{ alertMin, sectionsOn }, source }
-- each table's own position lives in dining_tables.layout { x, y, w, h, rot, shape } (metres, centre)
create table if not exists public.floor_plans (
  restaurant_id text primary key references public.restaurants(id) on delete cascade,
  plan          jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id) on delete set null
);
alter table public.floor_plans enable row level security;
drop policy if exists "staff read plan"   on public.floor_plans;
drop policy if exists "manager edit plan" on public.floor_plans;
create policy "staff read plan"   on public.floor_plans for select to authenticated using (public.is_staff(restaurant_id));
create policy "manager edit plan" on public.floor_plans for all    to authenticated using (public.is_manager(restaurant_id)) with check (public.is_manager(restaurant_id));

do $$ begin
  begin alter publication supabase_realtime add table public.floor_plans; exception when others then null; end;
end $$;

-- ---------- a joined table answers for its lead table ----------
-- Scanning the QR of a table that was joined to another one reaches the lead table,
-- so the whole party shares one bill, one approval and one waiter.
create or replace function public._table_by_token(p_slug text, p_token text)
returns public.dining_tables language plpgsql stable security definer set search_path = public as $$
declare t public.dining_tables; lead public.dining_tables;
begin
  select * into t from public.dining_tables
   where restaurant_id = p_slug and is_active and token = p_token limit 1;
  if t.id is null or t.joined_to is null then return t; end if;
  select * into lead from public.dining_tables where id = t.joined_to and is_active;
  if lead.id is null then return t; end if;
  return lead;
end $$;
revoke all on function public._table_by_token(text, text) from public, anon, authenticated;

-- ---------- guest: scanning only opens the menu ----------
create or replace function public.open_table(p_slug text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  return jsonb_build_object('table_id', t.id, 'label', t.label, 'section', t.section, 'capacity', t.capacity, 'restaurant_id', t.restaurant_id);
end $$;

-- ---------- guest: what the phone may know about its table ----------
create or replace function public.table_status(p_slug text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  return jsonb_build_object('status', t.status, 'waiter_called_at', t.waiter_called_at, 'waiter_ack_at', t.waiter_ack_at,
                            'approved', t.approved_at is not null);
end $$;

-- ---------- guest: place an order ----------
-- The first order of a visit is held as 'awaiting' until a waiter approves the table.
-- After that, the same visit's orders go straight to the kitchen.
create or replace function public.place_order(p_slug text, p_token text, p_items jsonb, p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; oid uuid; lines jsonb; total numeric; ok boolean;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 60 then
    return null;
  end if;
  ok := t.approved_at is not null;
  -- a table that is not approved can hold at most 5 waiting orders (stops flooding)
  if not ok and (select count(*) from public.orders where table_id = t.id and status = 'awaiting') >= 5 then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.data->>'name', 'price', m.price, 'qty', q.qty)), '[]'::jsonb),
         coalesce(sum(m.price * q.qty), 0)
    into lines, total
  from (select (e->>'id') as id, greatest(1, least(50, coalesce((e->>'qty')::int, 1))) as qty
        from jsonb_array_elements(p_items) e) q
  join public.menu_items m on m.id = q.id and m.restaurant_id = p_slug and m.is_available;
  if total <= 0 then return null; end if;
  insert into public.orders (restaurant_id, table_id, table_label, items, subtotal, notes, guest_id, status)
    values (p_slug, t.id, t.label, lines, total, left(coalesce(p_notes, ''), 300),
            (select user_id from public.guests where user_id = auth.uid()),
            case when ok then 'received' else 'awaiting' end)
    returning id into oid;
  if ok then
    update public.dining_tables set status = case when status in ('bill','ready') then status else 'ordering' end where id = t.id;
  elsif t.status in ('free','reserved','cleaning') then
    update public.dining_tables set status = 'seated', seated_at = now(), reserved_name = null, reserved_for = null where id = t.id;
  end if;
  return oid;
end $$;

-- ---------- guest: the bill can only be asked at an approved table ----------
create or replace function public.ask_bill(p_slug text, p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null or t.approved_at is null then return false; end if;
  update public.dining_tables set status = 'bill', bill_asked_at = now() where id = t.id;
  return true;
end $$;

-- ---------- staff: approve a table's visit ----------
create or replace function public.staff_approve_table(p_table text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  select * into t from public.dining_tables where id = p_table;
  if t.id is null or not public.is_staff(t.restaurant_id) then return false; end if;
  update public.orders set status = 'received', approved_by = auth.uid() where table_id = t.id and status = 'awaiting';
  update public.dining_tables
     set approved_at = now(),
         served_by   = coalesce(served_by, auth.uid()),
         seated_at   = coalesce(seated_at, now()),
         status      = case when exists (select 1 from public.orders o where o.table_id = t.id and o.status in ('received','preparing'))
                            then 'ordering' when status in ('free','reserved','cleaning') then 'seated' else status end
   where id = t.id;
  return true;
end $$;

-- ---------- staff: the order was not genuine ----------
create or replace function public.staff_decline_table(p_table text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  select * into t from public.dining_tables where id = p_table;
  if t.id is null or not public.is_staff(t.restaurant_id) then return false; end if;
  update public.orders set status = 'cancelled', approved_by = auth.uid() where table_id = t.id and status = 'awaiting';
  if t.approved_at is null and not exists (select 1 from public.orders o where o.table_id = t.id and o.status in ('received','preparing','ready')) then
    update public.dining_tables set status = 'free', seated_at = null, waiter_called_at = null, waiter_ack_at = null where id = t.id;
  end if;
  return true;
end $$;

-- ---------- staff: change who serves a table ----------
create or replace function public.staff_set_waiter(p_table text, p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  select * into t from public.dining_tables where id = p_table;
  if t.id is null or not public.is_staff(t.restaurant_id) then return false; end if;
  if p_user is not null and not exists (select 1 from public.restaurant_staff s where s.user_id = p_user and s.restaurant_id = t.restaurant_id) then
    return false;
  end if;
  update public.dining_tables set served_by = p_user where id = t.id;
  return true;
end $$;

-- ---------- staff: move a party (and this visit's orders) to another table ----------
create or replace function public.staff_move_party(p_from text, p_to text)
returns boolean language plpgsql security definer set search_path = public as $$
declare a public.dining_tables; b public.dining_tables;
begin
  select * into a from public.dining_tables where id = p_from;
  select * into b from public.dining_tables where id = p_to;
  if a.id is null or b.id is null or a.id = b.id or a.restaurant_id <> b.restaurant_id then return false; end if;
  if not public.is_staff(a.restaurant_id) then return false; end if;
  if a.status in ('free','reserved','cleaning') or b.status not in ('free','reserved') or b.joined_to is not null then return false; end if;

  update public.orders set table_id = b.id, table_label = b.label
   where table_id = a.id and status <> 'cancelled'
     and (a.seated_at is null or created_at >= a.seated_at - interval '1 minute');
  update public.guest_visits set table_id = b.id, table_label = b.label
   where table_id = a.id and seen_at > now() - interval '6 hours';
  update public.dining_tables
     set status = a.status, seated_at = a.seated_at, approved_at = a.approved_at, served_by = a.served_by,
         waiter_called_at = a.waiter_called_at, waiter_ack_at = a.waiter_ack_at, bill_asked_at = a.bill_asked_at,
         reserved_name = null, reserved_for = null
   where id = b.id;
  update public.dining_tables set joined_to = b.id where joined_to = a.id;
  update public.dining_tables
     set status = 'cleaning', seated_at = null, approved_at = null, served_by = null,
         waiter_called_at = null, waiter_ack_at = null, bill_asked_at = null
   where id = a.id;
  return true;
end $$;

-- ---------- staff: join a free table to a seated (or about to be seated) lead table ----------
create or replace function public.staff_join_tables(p_lead text, p_other text)
returns boolean language plpgsql security definer set search_path = public as $$
declare a public.dining_tables; b public.dining_tables;
begin
  select * into a from public.dining_tables where id = p_lead;
  select * into b from public.dining_tables where id = p_other;
  if a.id is null or b.id is null or a.id = b.id or a.restaurant_id <> b.restaurant_id then return false; end if;
  if not public.is_staff(a.restaurant_id) then return false; end if;
  if a.joined_to is not null or b.joined_to is not null or b.status not in ('free','reserved') then return false; end if;
  if exists (select 1 from public.dining_tables where joined_to = b.id) then return false; end if;
  update public.dining_tables set joined_to = a.id, status = 'free', reserved_name = null, reserved_for = null where id = b.id;
  return true;
end $$;

create or replace function public.staff_split_table(p_table text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  select * into t from public.dining_tables where id = p_table;
  if t.id is null or not public.is_staff(t.restaurant_id) or t.joined_to is null then return false; end if;
  update public.dining_tables set joined_to = null, status = 'free' where id = t.id;
  return true;
end $$;

-- ---------- staff: the party has paid and left -> cleaning (joined tables too) ----------
create or replace function public.staff_close_table(p_table text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  select * into t from public.dining_tables where id = p_table;
  if t.id is null or not public.is_staff(t.restaurant_id) then return false; end if;
  update public.orders set status = 'served' where table_id = t.id and status in ('received','preparing','ready');
  update public.orders set status = 'cancelled' where table_id = t.id and status = 'awaiting';
  update public.dining_tables
     set status = 'cleaning', joined_to = null, seated_at = null, approved_at = null, served_by = null,
         waiter_called_at = null, waiter_ack_at = null, bill_asked_at = null
   where id = t.id or joined_to = t.id;
  return true;
end $$;

-- ---------- staff: save the whole plan and every table position in one go ----------
create or replace function public.staff_save_floor(p_slug text, p_plan jsonb, p_positions jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare e jsonb;
begin
  if not public.is_manager(p_slug) then return false; end if;
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' then return false; end if;
  insert into public.floor_plans (restaurant_id, plan, updated_at, updated_by) values (p_slug, p_plan, now(), auth.uid())
    on conflict (restaurant_id) do update set plan = excluded.plan, updated_at = now(), updated_by = auth.uid();
  if p_positions is not null and jsonb_typeof(p_positions) = 'array' then
    for e in select * from jsonb_array_elements(p_positions) loop
      update public.dining_tables set layout = coalesce(e->'layout', '{}'::jsonb)
       where id = e->>'id' and restaurant_id = p_slug;
    end loop;
  end if;
  return true;
end $$;

revoke all on function public.staff_approve_table(text), public.staff_decline_table(text), public.staff_set_waiter(text, uuid),
  public.staff_move_party(text, text), public.staff_join_tables(text, text), public.staff_split_table(text),
  public.staff_close_table(text), public.staff_save_floor(text, jsonb, jsonb) from public, anon;
grant execute on function public.staff_approve_table(text), public.staff_decline_table(text), public.staff_set_waiter(text, uuid),
  public.staff_move_party(text, text), public.staff_join_tables(text, text), public.staff_split_table(text),
  public.staff_close_table(text), public.staff_save_floor(text, jsonb, jsonb) to authenticated;
grant execute on function public.open_table(text, text), public.table_status(text, text),
  public.place_order(text, text, jsonb, text), public.ask_bill(text, text) to anon, authenticated;
