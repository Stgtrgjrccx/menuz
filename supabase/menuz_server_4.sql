-- ============================================================================
-- MENUZ SERVER SETUP, PART 4  (run AFTER menuz_server_3.sql)  -  safe to run more than once
-- 1) reviews: diners' star ratings now reach the restaurant app
-- 2) team: a restaurant can see who has a login and remove a login (owners only)
-- 3) the three launch restaurants keep Live Trivia switched on (it is now a switch in the restaurant app)
-- ============================================================================
create table if not exists public.reviews (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  text not null references public.restaurants(id) on delete cascade,
  rating         int  not null check (rating between 1 and 5),
  comment        text not null default '',
  customer_name  text not null default 'Diner',
  source         text not null default 'menuz',
  created_at     timestamptz not null default now()
);
create index if not exists idx_reviews_rest on public.reviews (restaurant_id, created_at desc);
alter table public.reviews enable row level security;
drop policy if exists "staff read reviews" on public.reviews;
create policy "staff read reviews" on public.reviews for select to authenticated
  using (public.is_staff(restaurant_id) or public.is_admin());

-- The customer app may only add a rating through this function.
create or replace function public.submit_review(p_slug text, p_rating int, p_comment text default '', p_name text default 'Diner')
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then return false; end if;
  if not exists (select 1 from public.restaurants where id = p_slug) then return false; end if;
  insert into public.reviews (restaurant_id, rating, comment, customer_name)
  values (p_slug, p_rating, left(coalesce(p_comment, ''), 500), left(coalesce(nullif(trim(p_name), ''), 'Diner'), 60));
  return true;
end $$;
grant execute on function public.submit_review(text, int, text, text) to anon, authenticated;

do $$ begin alter publication supabase_realtime add table public.reviews; exception when others then null; end $$;

-- Team: who has a login for this restaurant
create or replace function public.team_list(p_slug text)
returns table (user_id uuid, email text, role text) language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_staff(p_slug) then return; end if;
  return query select s.user_id, u.email::text, s.role from public.restaurant_staff s join auth.users u on u.id = s.user_id
    where s.restaurant_id = p_slug order by s.created_at;
end $$;
grant execute on function public.team_list(text) to authenticated;

create or replace function public.team_remove(p_slug text, p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.restaurant_staff where user_id = auth.uid() and restaurant_id = p_slug and role = 'owner') then return false; end if;
  if p_user = auth.uid() then return false; end if;
  delete from public.restaurant_staff where user_id = p_user and restaurant_id = p_slug;
  return true;
end $$;
grant execute on function public.team_remove(text, uuid) to authenticated;

-- Live Trivia stays on for the launch restaurants (they can now switch it off themselves)
update public.restaurants set settings = settings || '{"trivia_live": true}'::jsonb
  where id in ('le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale');
