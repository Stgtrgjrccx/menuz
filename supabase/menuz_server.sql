-- ============================================================================
-- MENUZ SERVER SETUP  (paste into Supabase > SQL Editor > Run)
-- Safe to run more than once.
--
-- What this builds
--   restaurants      one row per restaurant: profile (data), switches it controls (settings),
--                    paid features (features, only Menuz can change these)
--   menu_categories  / menu_items   the menu. Anyone can read; only that restaurant's staff can edit
--   dining_tables    each table, its secret QR/NFC token and live state. NOT readable by the public
--   orders           orders. NOT readable by the public
--   restaurant_staff which signed-in user belongs to which restaurant (only Menuz can edit)
--   functions        what the customer app is allowed to do: open_table, table_status,
--                    call_waiter, place_order
--   storage          a public "restaurant-media" bucket for logos and dish photos
-- ============================================================================

-- ---------- TABLES ----------------------------------------------------------
create table if not exists public.restaurants (
  id          text primary key,                    -- same as slug
  slug        text unique not null,
  name        text not null,
  data        jsonb not null default '{}'::jsonb,  -- profile: logo, about, story, people, hours, links ...
  settings    jsonb not null default '{}'::jsonb,  -- trivia_live, trivia_difficulty, prizes, offers ...
  features    jsonb not null default '{"sara_ai": false, "table_order": true}'::jsonb,  -- Menuz-only
  updated_at  timestamptz not null default now()
);

create table if not exists public.restaurant_staff (
  user_id        uuid not null references auth.users(id) on delete cascade,
  restaurant_id  text not null references public.restaurants(id) on delete cascade,
  role           text not null default 'owner' check (role in ('owner','manager','staff')),
  created_at     timestamptz not null default now(),
  primary key (user_id, restaurant_id)
);

create table if not exists public.menu_categories (
  id             text primary key,
  restaurant_id  text not null references public.restaurants(id) on delete cascade,
  sort_order     int  not null default 0,
  is_active      boolean not null default true,
  data           jsonb not null default '{}'::jsonb   -- name, category_type ...
);

create table if not exists public.menu_items (
  id             text primary key,
  restaurant_id  text not null references public.restaurants(id) on delete cascade,
  category_id    text not null,
  sort_order     int  not null default 0,
  is_available   boolean not null default true,       -- the "sold out" switch
  price          numeric(10,2) not null default 0,
  data           jsonb not null default '{}'::jsonb   -- name, photos, descriptions, flags ...
);

create table if not exists public.dining_tables (
  id               text primary key,
  restaurant_id    text not null references public.restaurants(id) on delete cascade,
  label            text not null,
  section          text not null default 'Main hall',
  capacity         int  not null default 4,
  sort_order       int  not null default 0,
  layout           jsonb not null default '{}'::jsonb,   -- {x,y} position on the floor plan (0-100)
  is_active        boolean not null default true,
  token            text not null unique default replace(gen_random_uuid()::text, '-', ''),
  status           text not null default 'free' check (status in ('free','seated','ordering','ready','bill')),
  waiter_called_at timestamptz,
  waiter_ack_at    timestamptz,
  bill_asked_at    timestamptz,
  seated_at        timestamptz
);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  text not null references public.restaurants(id) on delete cascade,
  table_id       text references public.dining_tables(id) on delete set null,
  table_label    text,
  status         text not null default 'received' check (status in ('received','preparing','ready','served','cancelled')),
  items          jsonb not null default '[]'::jsonb,   -- [{id,name,price,qty}]
  subtotal       numeric(10,2) not null default 0,
  notes          text not null default '',
  source         text not null default 'menuz',
  created_at     timestamptz not null default now()
);

create index if not exists idx_items_rest   on public.menu_items (restaurant_id, category_id, sort_order);
create index if not exists idx_cats_rest    on public.menu_categories (restaurant_id, sort_order);
create index if not exists idx_tables_rest  on public.dining_tables (restaurant_id, sort_order);
create index if not exists idx_orders_rest  on public.orders (restaurant_id, created_at desc);
create index if not exists idx_staff_user   on public.restaurant_staff (user_id);

-- ---------- WHO IS STAFF ----------------------------------------------------
create or replace function public.is_staff(rid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.restaurant_staff s where s.user_id = auth.uid() and s.restaurant_id = rid);
$$;

-- ---------- SECURITY (Row Level Security) -----------------------------------
alter table public.restaurants       enable row level security;
alter table public.restaurant_staff  enable row level security;
alter table public.menu_categories   enable row level security;
alter table public.menu_items        enable row level security;
alter table public.dining_tables     enable row level security;
alter table public.orders            enable row level security;

drop policy if exists "read restaurants"    on public.restaurants;
drop policy if exists "staff edit profile"  on public.restaurants;
drop policy if exists "read own staff rows" on public.restaurant_staff;
drop policy if exists "read categories"     on public.menu_categories;
drop policy if exists "staff edit cats"     on public.menu_categories;
drop policy if exists "read items"          on public.menu_items;
drop policy if exists "staff edit items"    on public.menu_items;
drop policy if exists "staff tables"        on public.dining_tables;
drop policy if exists "staff orders"        on public.orders;

create policy "read restaurants"    on public.restaurants      for select using (true);
create policy "staff edit profile"  on public.restaurants      for update to authenticated using (public.is_staff(id)) with check (public.is_staff(id));
create policy "read own staff rows" on public.restaurant_staff for select to authenticated using (user_id = auth.uid());
create policy "read categories"     on public.menu_categories  for select using (true);
create policy "staff edit cats"     on public.menu_categories  for all to authenticated using (public.is_staff(restaurant_id)) with check (public.is_staff(restaurant_id));
create policy "read items"          on public.menu_items       for select using (true);
create policy "staff edit items"    on public.menu_items       for all to authenticated using (public.is_staff(restaurant_id)) with check (public.is_staff(restaurant_id));
create policy "staff tables"        on public.dining_tables    for all to authenticated using (public.is_staff(restaurant_id)) with check (public.is_staff(restaurant_id));
create policy "staff orders"        on public.orders           for all to authenticated using (public.is_staff(restaurant_id)) with check (public.is_staff(restaurant_id));

-- ---------- PERMISSIONS (we turned off auto-grants, so say exactly what is allowed) ----
revoke all on public.restaurants, public.restaurant_staff, public.menu_categories, public.menu_items,
              public.dining_tables, public.orders from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.restaurants, public.menu_categories, public.menu_items to anon, authenticated;
grant select on public.restaurant_staff to authenticated;
-- staff may change a restaurant's name / profile / switches, but NOT its paid features
grant update (name, data, settings, updated_at) on public.restaurants to authenticated;
grant insert, update, delete on public.menu_categories, public.menu_items to authenticated;
grant select, insert, update, delete on public.dining_tables, public.orders to authenticated;

-- ---------- WHAT THE CUSTOMER APP MAY DO (no table list, no tokens leak) -----
-- Every function checks the table's secret token. A wrong token returns nothing.
create or replace function public._table_by_token(p_slug text, p_token text)
returns public.dining_tables language sql stable security definer set search_path = public as $$
  select t.* from public.dining_tables t
  where t.restaurant_id = p_slug and t.is_active and t.token = p_token limit 1;
$$;

create or replace function public.open_table(p_slug text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  if t.status = 'free' then
    update public.dining_tables set status = 'seated', seated_at = now() where id = t.id;
  end if;
  return jsonb_build_object('table_id', t.id, 'label', t.label, 'section', t.section, 'restaurant_id', t.restaurant_id);
end $$;

create or replace function public.table_status(p_slug text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  return jsonb_build_object('status', t.status, 'waiter_called_at', t.waiter_called_at, 'waiter_ack_at', t.waiter_ack_at);
end $$;

create or replace function public.call_waiter(p_slug text, p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return false; end if;
  -- one call per 20 seconds per table
  if t.waiter_called_at is not null and t.waiter_ack_at is null and t.waiter_called_at > now() - interval '20 seconds' then
    return true;
  end if;
  update public.dining_tables set waiter_called_at = now(), waiter_ack_at = null where id = t.id;
  return true;
end $$;

create or replace function public.place_order(p_slug text, p_token text, p_items jsonb, p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; oid uuid; lines jsonb; total numeric;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 60 then
    return null;
  end if;
  -- prices and names always come from the menu, never from the phone
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.data->>'name', 'price', m.price, 'qty', q.qty)), '[]'::jsonb),
         coalesce(sum(m.price * q.qty), 0)
    into lines, total
  from (select (e->>'id') as id, greatest(1, least(50, coalesce((e->>'qty')::int, 1))) as qty
        from jsonb_array_elements(p_items) e) q
  join public.menu_items m on m.id = q.id and m.restaurant_id = p_slug and m.is_available;
  if total <= 0 then return null; end if;
  insert into public.orders (restaurant_id, table_id, table_label, items, subtotal, notes)
    values (p_slug, t.id, t.label, lines, total, left(coalesce(p_notes, ''), 300)) returning id into oid;
  update public.dining_tables set status = 'ordering' where id = t.id;
  return oid;
end $$;

revoke all on function public._table_by_token(text, text) from public, anon, authenticated;
revoke all on function public.open_table(text, text), public.table_status(text, text),
                       public.call_waiter(text, text), public.place_order(text, text, jsonb, text) from public;
grant execute on function public.open_table(text, text), public.table_status(text, text),
                          public.call_waiter(text, text), public.place_order(text, text, jsonb, text) to anon, authenticated;
grant execute on function public.is_staff(text) to authenticated;

-- ---------- LIVE UPDATES -----------------------------------------------------
do $$ begin
  begin alter publication supabase_realtime add table public.dining_tables; exception when others then null; end;
  begin alter publication supabase_realtime add table public.orders;        exception when others then null; end;
  begin alter publication supabase_realtime add table public.restaurants;   exception when others then null; end;
  begin alter publication supabase_realtime add table public.menu_items;    exception when others then null; end;
  begin alter publication supabase_realtime add table public.menu_categories; exception when others then null; end;
end $$;
alter table public.dining_tables replica identity full;
alter table public.orders        replica identity full;

-- ---------- PHOTO STORAGE ------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('restaurant-media', 'restaurant-media', true, 5242880, array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 5242880;

drop policy if exists "media read"   on storage.objects;
drop policy if exists "media write"  on storage.objects;
drop policy if exists "media update" on storage.objects;
drop policy if exists "media delete" on storage.objects;
-- files live in a folder named after the restaurant:  le-plaisir/logo.png
create policy "media read"   on storage.objects for select using (bucket_id = 'restaurant-media');
create policy "media write"  on storage.objects for insert to authenticated with check (bucket_id = 'restaurant-media' and public.is_staff((storage.foldername(name))[1]));
create policy "media update" on storage.objects for update to authenticated using (bucket_id = 'restaurant-media' and public.is_staff((storage.foldername(name))[1]));
create policy "media delete" on storage.objects for delete to authenticated using (bucket_id = 'restaurant-media' and public.is_staff((storage.foldername(name))[1]));

-- ---------- LINK A LOGIN TO A RESTAURANT (run by you, in the SQL Editor only) ----------
create or replace function public.link_staff(p_email text, p_slug text, p_role text default 'owner')
returns text language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then return 'No user with that email. Create it first in Authentication > Users.'; end if;
  if not exists (select 1 from public.restaurants where id = p_slug) then return 'No such restaurant: ' || p_slug; end if;
  insert into public.restaurant_staff (user_id, restaurant_id, role) values (uid, p_slug, p_role)
    on conflict (user_id, restaurant_id) do update set role = excluded.role;
  return 'Linked ' || p_email || ' to ' || p_slug;
end $$;
revoke all on function public.link_staff(text, text, text) from public, anon, authenticated;
