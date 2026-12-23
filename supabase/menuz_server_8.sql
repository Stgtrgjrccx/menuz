-- ============================================================================
-- MENUZ SERVER SETUP, PART 8  (run AFTER menuz_server_7.sql)  -  safe to run more than once
-- Guest phone + birthday, birthday message & reward per restaurant, Customers list, birthday queue.
-- ============================================================================

-- ---------- what we know about a guest ----------
alter table public.guests add column if not exists phone       text;
alter table public.guests add column if not exists birth_day   smallint;
alter table public.guests add column if not exists birth_month smallint;

-- ---------- per-restaurant birthday settings (owner / managers) ----------
alter table public.restaurants add column if not exists birthday_on      boolean not null default false;
alter table public.restaurants add column if not exists birthday_message text    not null default 'Happy birthday, {name}! Come and celebrate with us today.';
alter table public.restaurants add column if not exists birthday_reward  text    not null default '';
alter table public.restaurants add column if not exists birthday_when    text    not null default 'day_of';
do $$ begin
  begin alter table public.restaurants add constraint restaurants_birthday_when_check check (birthday_when in ('day_before','day_of')); exception when duplicate_object then null; end;
end $$;

-- birthday rewards show up in the guest's Prizes like any other
alter table public.prizes drop constraint if exists prizes_kind_check;
alter table public.prizes add constraint prizes_kind_check check (kind in ('scratch','wheel','quiz','free_meal','birthday'));

-- one row per guest per year, so a birthday is never sent (or rewarded) twice
create table if not exists public.birthday_sends (
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  guest_id      uuid not null references auth.users(id) on delete cascade,
  year          int  not null,
  sent_at       timestamptz not null default now(),
  sent_by       uuid,
  primary key (restaurant_id, guest_id, year)
);
alter table public.birthday_sends enable row level security;   -- no direct access; only the functions below

-- ---------- helpers ----------
create or replace function public.is_manager(rid text) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.restaurant_staff s where s.user_id = auth.uid() and s.restaurant_id = rid and s.role in ('owner','manager'));
$$;

-- days from p_from to the next birthday (0 = today). 29 Feb counts as 28 Feb in years that have no 29 Feb.
create or replace function public._days_until_birthday(p_day int, p_month int, p_from date) returns int language plpgsql immutable as $$
declare y int := extract(year from p_from)::int; t date; leap boolean;
begin
  for i in 0..1 loop
    leap := ((y + i) % 4 = 0 and (y + i) % 100 <> 0) or (y + i) % 400 = 0;
    t := make_date(y + i, p_month, case when p_month = 2 and p_day = 29 and not leap then 28 else p_day end);
    if t >= p_from then return t - p_from; end if;
  end loop;
  return null;
end $$;
revoke all on function public._days_until_birthday(int, int, date) from public, anon, authenticated;

create or replace function public._valid_birthday(p_day int, p_month int) returns boolean language sql immutable as $$
  select p_month between 1 and 12 and p_day >= 1
     and p_day <= (array[31,29,31,30,31,30,31,31,30,31,30,31])[p_month]
$$;
revoke all on function public._valid_birthday(int, int) from public, anon, authenticated;

-- "9876543210" / "+91 98765 43210" / "098765-43210"  ->  "919876543210", or null
create or replace function public._norm_phone(p text) returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if length(d) = 12 and left(d, 2) = '91' then d := substr(d, 3);
  elsif length(d) = 11 and left(d, 1) = '0' then d := substr(d, 2);
  end if;
  if d ~ '^[6-9][0-9]{9}$' then return '91' || d; end if;
  return null;
end $$;
revoke all on function public._norm_phone(text) from public, anon, authenticated;

-- ---------- diner side: save my phone + birthday ----------
create or replace function public.guest_update_profile(p_phone text, p_birth_day int, p_birth_month int) returns boolean language plpgsql security definer set search_path = public as $$
declare ph text := public._norm_phone(p_phone);
begin
  if auth.uid() is null then return false; end if;
  if ph is null then raise exception 'Enter a valid mobile number'; end if;
  if (p_birth_day is null) <> (p_birth_month is null) then raise exception 'Pick both the day and the month'; end if;
  if p_birth_day is not null and not public._valid_birthday(p_birth_day, p_birth_month) then raise exception 'That date does not exist'; end if;
  update public.guests set phone = ph, birth_day = p_birth_day, birth_month = p_birth_month where user_id = auth.uid();
  return found;
end $$;

-- my own phone + birthday (for the edit screen and the "one more step" check)
create or replace function public.guest_my_profile() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('phone', g.phone, 'birth_day', g.birth_day, 'birth_month', g.birth_month) from public.guests g where g.user_id = auth.uid()), '{}'::jsonb)
$$;

-- ---------- team side ----------
-- the waiter adds a birthday (day + month only) for a guest who has been here
create or replace function public.staff_set_birthday(p_slug text, p_guest uuid, p_day int, p_month int) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff(p_slug) then return false; end if;
  if not public._valid_birthday(p_day, p_month) then return false; end if;
  if not (exists (select 1 from public.guest_visits v where v.guest_id = p_guest and v.restaurant_id = p_slug)
       or exists (select 1 from public.orders o where o.guest_id = p_guest and o.restaurant_id = p_slug)) then return false; end if;
  update public.guests set birth_day = p_day, birth_month = p_month where user_id = p_guest;
  return found;
end $$;

-- the guest card the team sees now also carries the birthday (never the phone)
create or replace function public._guest_card(p_rid text, p_guest uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'guest_id', g.user_id, 'name', g.name, 'birth_day', g.birth_day, 'birth_month', g.birth_month,
    'visits', (select count(distinct (v.seen_at at time zone 'Asia/Kolkata')::date) from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_rid),
    'last_visit', (select max(v.seen_at) from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_rid
                   and (v.seen_at at time zone 'Asia/Kolkata')::date < (now() at time zone 'Asia/Kolkata')::date),
    'last_items', (select (select jsonb_agg(i->>'name') from jsonb_array_elements(o.items) i) from public.orders o
                   where o.guest_id = g.user_id and o.restaurant_id = p_rid and o.status <> 'cancelled'
                     and (o.created_at at time zone 'Asia/Kolkata')::date < (now() at time zone 'Asia/Kolkata')::date
                   order by o.created_at desc limit 1),
    'prizes', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'kind', p.kind, 'won_at', p.won_at, 'expires_at', p.expires_at) order by p.expires_at), '[]'::jsonb)
               from public.prizes p where p.guest_id = g.user_id and p.restaurant_id = p_rid and p.status = 'pending' and p.expires_at > now())
  ) from public.guests g where g.user_id = p_guest
$$;
revoke all on function public._guest_card(text, uuid) from public, anon, authenticated;

create or replace function public.staff_birthday_settings(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_manager(p_slug) then raise exception 'Not allowed'; end if;
  return (select jsonb_build_object('on', r.birthday_on, 'message', r.birthday_message, 'reward', r.birthday_reward, 'when', r.birthday_when)
          from public.restaurants r where r.id = p_slug);
end $$;

create or replace function public.set_birthday_settings(p_slug text, p_on boolean, p_message text, p_reward text, p_when text) returns boolean language plpgsql security definer set search_path = public as $$
declare m text := left(trim(coalesce(p_message, '')), 600);
begin
  if not public.is_manager(p_slug) then raise exception 'Not allowed'; end if;
  if p_when not in ('day_before','day_of') then raise exception 'Choose day before or day of'; end if;
  if m = '' then m := 'Happy birthday, {name}! Come and celebrate with us today.'; end if;
  update public.restaurants set birthday_on = coalesce(p_on, false), birthday_message = m,
         birthday_reward = left(trim(coalesce(p_reward, '')), 120), birthday_when = p_when where id = p_slug;
  return found;
end $$;

-- everyone who has been here, with visits, last visit and birthday (owner / managers only)
create or replace function public.staff_customers(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_manager(p_slug) then raise exception 'Not allowed'; end if;
  return (select coalesce(jsonb_agg(x.j order by x.last desc nulls last), '[]'::jsonb) from (
    select jsonb_build_object('guest_id', g.user_id, 'name', g.name, 'phone', g.phone,
             'visits', (select count(distinct (v.seen_at at time zone 'Asia/Kolkata')::date) from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_slug),
             'last_visit', (select max(v.seen_at) from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_slug),
             'birth_day', g.birth_day, 'birth_month', g.birth_month,
             'days_to_birthday', case when g.birth_day is null then null else public._days_until_birthday(g.birth_day, g.birth_month, today) end) as j,
           (select max(v.seen_at) from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_slug) as last
    from public.guests g
    where exists (select 1 from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_slug)
       or exists (select 1 from public.orders o where o.guest_id = g.user_id and o.restaurant_id = p_slug)
  ) x);
end $$;

-- guests to message now: birthday today (or tomorrow, per the setting) and a valid phone
create or replace function public.birthday_queue(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.restaurants; today date := (now() at time zone 'Asia/Kolkata')::date; want int;
begin
  if not public.is_manager(p_slug) then raise exception 'Not allowed'; end if;
  select * into r from public.restaurants where id = p_slug;
  if r.id is null or not r.birthday_on then return jsonb_build_object('items', '[]'::jsonb); end if;
  want := case when r.birthday_when = 'day_before' then 1 else 0 end;
  return jsonb_build_object('items', (select coalesce(jsonb_agg(jsonb_build_object(
      'guest_id', g.user_id, 'name', g.name, 'phone', g.phone, 'birth_day', g.birth_day, 'birth_month', g.birth_month, 'days', want,
      'sent', exists (select 1 from public.birthday_sends s where s.restaurant_id = p_slug and s.guest_id = g.user_id
                      and s.year = extract(year from today + want)::int)) order by g.name), '[]'::jsonb)
    from public.guests g
    where g.birth_day is not null and g.phone is not null
      and public._days_until_birthday(g.birth_day, g.birth_month, today) = want
      and (exists (select 1 from public.guest_visits v where v.guest_id = g.user_id and v.restaurant_id = p_slug)
        or exists (select 1 from public.orders o where o.guest_id = g.user_id and o.restaurant_id = p_slug))));
end $$;

-- the owner tapped Send: remember it, and give the guest the birthday reward for that day only
create or replace function public.birthday_mark_sent(p_slug text, p_guest uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare r public.restaurants; g public.guests; today date := (now() at time zone 'Asia/Kolkata')::date; bday date; n int;
begin
  if not public.is_manager(p_slug) then raise exception 'Not allowed'; end if;
  select * into r from public.restaurants where id = p_slug;
  select * into g from public.guests where user_id = p_guest;
  if r.id is null or g.user_id is null or g.birth_day is null then return false; end if;
  if not (exists (select 1 from public.guest_visits v where v.guest_id = p_guest and v.restaurant_id = p_slug)
       or exists (select 1 from public.orders o where o.guest_id = p_guest and o.restaurant_id = p_slug)) then return false; end if;
  bday := today + public._days_until_birthday(g.birth_day, g.birth_month, today);
  insert into public.birthday_sends (restaurant_id, guest_id, year, sent_by)
    values (p_slug, p_guest, extract(year from bday)::int, auth.uid()) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  if r.birthday_reward <> '' then
    insert into public.prizes (guest_id, restaurant_id, title, kind, won_at, expires_at)
      values (p_guest, p_slug, r.birthday_reward, 'birthday', now(), ((bday + 1)::timestamp at time zone 'Asia/Kolkata') - interval '1 second');
  end if;
  return true;
end $$;

revoke all on function public.is_manager(text), public.guest_update_profile(text, int, int), public.guest_my_profile(), public.staff_set_birthday(text, uuid, int, int),
  public.staff_birthday_settings(text), public.set_birthday_settings(text, boolean, text, text, text), public.staff_customers(text),
  public.birthday_queue(text), public.birthday_mark_sent(text, uuid) from public, anon;
grant execute on function public.is_manager(text), public.guest_update_profile(text, int, int), public.guest_my_profile(), public.staff_set_birthday(text, uuid, int, int),
  public.staff_birthday_settings(text), public.set_birthday_settings(text, boolean, text, text, text), public.staff_customers(text),
  public.birthday_queue(text), public.birthday_mark_sent(text, uuid) to authenticated;
