-- ============================================================================
-- MENUZ SERVER SETUP, PART 2  (run AFTER menuz_server.sql)  -  safe to run more than once
-- Adds: HQ admin role, change history (audit log), "guests want the bill", replace a table's code,
--       and the rule that only HQ can change paid features or add/remove restaurants.
-- ============================================================================

create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

-- HQ counts as staff of every restaurant, so every "staff" rule already covers HQ.
create or replace function public.is_staff(rid text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.restaurant_staff s where s.user_id = auth.uid() and s.restaurant_id = rid);
$$;

-- HQ only: add / remove restaurants, manage who works where
drop policy if exists "hq adds restaurants"    on public.restaurants;
drop policy if exists "hq removes restaurants" on public.restaurants;
drop policy if exists "hq manages staff"       on public.restaurant_staff;
create policy "hq adds restaurants"    on public.restaurants      for insert to authenticated with check (public.is_admin());
create policy "hq removes restaurants" on public.restaurants      for delete to authenticated using (public.is_admin());
create policy "hq manages staff"       on public.restaurant_staff for all    to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert, delete on public.restaurants to authenticated;
grant insert, update, delete on public.restaurant_staff to authenticated;
grant update (features) on public.restaurants to authenticated;
grant select on public.platform_admins to authenticated;
drop policy if exists "read own admin row" on public.platform_admins;
create policy "read own admin row" on public.platform_admins for select to authenticated using (user_id = auth.uid());

-- Only HQ may change paid features
create or replace function public._guard_features() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.features is distinct from old.features and not public.is_admin() then
    raise exception 'Only Menuz HQ can change paid features';
  end if;
  return new;
end $$;
drop trigger if exists guard_features on public.restaurants;
create trigger guard_features before update on public.restaurants for each row execute function public._guard_features();

-- ---------- CHANGE HISTORY (who changed what) ----------
create table if not exists public.audit_log (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  user_id    uuid,
  email      text,
  table_name text not null,
  row_id     text,
  restaurant_id text,
  action     text not null,
  old        jsonb,
  new        jsonb
);
create index if not exists idx_audit_rest on public.audit_log (restaurant_id, at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
drop policy if exists "hq reads audit" on public.audit_log;
create policy "hq reads audit" on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public._audit() returns trigger language plpgsql security definer set search_path = public, auth as $$
declare rid text; rowid text; o jsonb; n jsonb; em text;
begin
  if auth.uid() is null then return coalesce(new, old); end if;   -- guests (via functions) are not audited here
  o := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  n := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  rowid := coalesce(n->>'id', o->>'id');
  rid   := coalesce(n->>'restaurant_id', o->>'restaurant_id', case when tg_table_name = 'restaurants' then rowid end);
  select email into em from auth.users where id = auth.uid();
  insert into public.audit_log (user_id, email, table_name, row_id, restaurant_id, action, old, new)
    values (auth.uid(), em, tg_table_name, rowid, rid, tg_op, o, n);
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['restaurants','menu_categories','menu_items','dining_tables','restaurant_staff'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public._audit()', t);
  end loop;
end $$;

-- ---------- GUEST: ask for the bill ----------
create or replace function public.ask_bill(p_slug text, p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return false; end if;
  update public.dining_tables set status = 'bill', bill_asked_at = now() where id = t.id;
  return true;
end $$;
revoke all on function public.ask_bill(text, text) from public;
grant execute on function public.ask_bill(text, text) to anon, authenticated;

-- ---------- STAFF / HQ: replace a table's secret code (lost, leaked, reprinted) ----------
create or replace function public.rotate_table_token(p_table_id text)
returns text language plpgsql security definer set search_path = public as $$
declare rid text; tok text;
begin
  select restaurant_id into rid from public.dining_tables where id = p_table_id;
  if rid is null or not public.is_staff(rid) then raise exception 'Not allowed'; end if;
  tok := replace(gen_random_uuid()::text, '-', '');
  update public.dining_tables set token = tok where id = p_table_id;
  return tok;
end $$;
revoke all on function public.rotate_table_token(text) from public, anon;
grant execute on function public.rotate_table_token(text) to authenticated;

-- ---------- make someone HQ (run by you in the SQL Editor only) ----------
create or replace function public.make_admin(p_email text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then return 'No user with that email.'; end if;
  insert into public.platform_admins (user_id) values (uid) on conflict do nothing;
  return p_email || ' is now Menuz HQ';
end $$;
revoke all on function public.make_admin(text) from public, anon, authenticated;
