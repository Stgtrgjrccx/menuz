-- ============================================================================
-- MENUZ SERVER SETUP, PART 6  (run AFTER menuz_server_5.sql)  -  safe to run more than once
-- Guest accounts, guest card for staff, prizes on the server, prize odds ("2 in 12"), nearby wins.
-- ============================================================================

-- ---------- where each restaurant is (for the nearby banner) ----------
alter table public.restaurants add column if not exists lat double precision;
alter table public.restaurants add column if not exists lng double precision;
update public.restaurants set lat = 18.5149, lng = 73.8783 where slug = 'kayani-bakery' and lat is null;
update public.restaurants set lat = 18.5166, lng = 73.838 where slug = 'le-plaisir' and lat is null;
update public.restaurants set lat = 18.5367, lng = 73.8937 where slug = 'toit-pune' and lat is null;
update public.restaurants set lat = 18.5233, lng = 73.8412 where slug = 'vaishali-restaurant' and lat is null;
update public.restaurants set lat = 18.5388, lng = 73.8918 where slug = 'blue-tokai-coffee-roasters-koregaon-park' and lat is null;
update public.restaurants set lat = 18.5335, lng = 73.8277 where slug = 'paasha-jw-marriott' and lat is null;
update public.restaurants set lat = 18.5162, lng = 73.8414 where slug = 'chitale-bandhu-mithaiwale' and lat is null;
update public.restaurants set lat = 18.5135, lng = 73.8353 where slug = 'hotel-dehaati' and lat is null;
update public.restaurants set lat = 18.5368, lng = 73.8913 where slug = 'effingut-brewerkz' and lat is null;
update public.restaurants set lat = 18.5594, lng = 73.7838 where slug = 'elephant-co-baner' and lat is null;
update public.restaurants set lat = 18.5679, lng = 73.9143 where slug = 'dohiti-art-cafe-patisserie' and lat is null;
update public.restaurants set lat = 18.5476, lng = 73.903 where slug = 'cafe-paashh' and lat is null;
update public.restaurants set lat = 18.5385, lng = 73.8918 where slug = 'malaka-spice' and lat is null;
update public.restaurants set lat = 18.553, lng = 73.887 where slug = 'ukiyo' and lat is null;
update public.restaurants set lat = 18.5722, lng = 73.7799 where slug = 'independence-brewing-company' and lat is null;

-- ---------- guests (a Menuz account; the sign-in itself is Supabase Auth) ----------
create table if not exists public.guests (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);
alter table public.guests enable row level security;
drop policy if exists "own guest" on public.guests;
create policy "own guest" on public.guests for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.guest_visits (
  id            uuid primary key default gen_random_uuid(),
  guest_id      uuid not null references auth.users(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  table_id      text,
  table_label   text,
  seen_at       timestamptz not null default now()
);
create index if not exists idx_guest_visits_rest  on public.guest_visits (restaurant_id, seen_at desc);
create index if not exists idx_guest_visits_guest on public.guest_visits (guest_id, restaurant_id);
alter table public.guest_visits enable row level security;   -- no direct access; only the functions below

alter table public.orders add column if not exists guest_id uuid references auth.users(id) on delete set null;
create index if not exists idx_orders_guest on public.orders (guest_id, restaurant_id, created_at desc);
alter table public.trivia_players add column if not exists guest_id uuid;

-- ---------- prizes ----------
create table if not exists public.prizes (
  id            uuid primary key default gen_random_uuid(),
  guest_id      uuid not null references auth.users(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  title         text not null,
  kind          text not null check (kind in ('scratch','wheel','quiz','free_meal')),
  status        text not null default 'pending' check (status in ('pending','used')),
  won_at        timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '10 days',
  used_at       timestamptz,
  used_by       uuid,
  source        jsonb not null default '{}'::jsonb
);
create index if not exists idx_prizes_guest on public.prizes (guest_id, status);
create index if not exists idx_prizes_rest  on public.prizes (restaurant_id, status, expires_at);
alter table public.prizes enable row level security;
drop policy if exists "own prizes" on public.prizes;
create policy "own prizes" on public.prizes for select to authenticated using (guest_id = auth.uid());
drop policy if exists "staff prizes" on public.prizes;
create policy "staff prizes" on public.prizes for select to authenticated using (public.is_staff(restaurant_id));

create table if not exists public.prize_plays (
  guest_id      uuid not null references auth.users(id) on delete cascade,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  kind          text not null,
  played_on     date not null,
  won           boolean not null default false,
  primary key (guest_id, restaurant_id, kind, played_on)
);
alter table public.prize_plays enable row level security;

create table if not exists public.prize_pool (
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  kind          text not null,
  slots         boolean[] not null default '{}',
  pos           int not null default 0,
  primary key (restaurant_id, kind)
);
alter table public.prize_pool enable row level security;

create table if not exists public.win_feed (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  text          text not null,
  created_at    timestamptz not null default now()
);
create index if not exists idx_win_feed on public.win_feed (created_at desc);
alter table public.win_feed enable row level security;

-- ---------- diner side ----------
create or replace function public.guest_ensure(p_name text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  insert into public.guests (user_id, name) values (auth.uid(), left(coalesce(nullif(trim(p_name), ''), 'Guest'), 60))
  on conflict (user_id) do update set name = excluded.name;
  return true;
end $$;

-- called when a signed-in guest opens a table's QR: lets the team greet them
create or replace function public.guest_checkin(p_slug text, p_token text) returns boolean language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; g uuid := auth.uid();
begin
  if g is null then return false; end if;
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return false; end if;
  if not exists (select 1 from public.guests where user_id = g) then return false; end if;
  update public.guest_visits set seen_at = now() where guest_id = g and table_id = t.id and seen_at > now() - interval '30 minutes';
  if not found then
    insert into public.guest_visits (guest_id, restaurant_id, table_id, table_label) values (g, p_slug, t.id, t.label);
  end if;
  return true;
end $$;

-- same as before, plus remembers WHO ordered (when signed in) so the team can see what they had last time
create or replace function public.place_order(p_slug text, p_token text, p_items jsonb, p_notes text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; oid uuid; lines jsonb; total numeric;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 60 then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.data->>'name', 'price', m.price, 'qty', q.qty)), '[]'::jsonb),
         coalesce(sum(m.price * q.qty), 0)
    into lines, total
  from (select (e->>'id') as id, greatest(1, least(50, coalesce((e->>'qty')::int, 1))) as qty
        from jsonb_array_elements(p_items) e) q
  join public.menu_items m on m.id = q.id and m.restaurant_id = p_slug and m.is_available;
  if total <= 0 then return null; end if;
  insert into public.orders (restaurant_id, table_id, table_label, items, subtotal, notes, guest_id)
    values (p_slug, t.id, t.label, lines, total, left(coalesce(p_notes, ''), 300),
            (select user_id from public.guests where user_id = auth.uid()))
    returning id into oid;
  update public.dining_tables set status = 'ordering' where id = t.id;
  return oid;
end $$;

-- ---------- the odds: "W winners in every N plays", drawn from a shuffled box so it is exact ----------
create or replace function public._draw(p_rid text, p_kind text) returns boolean language plpgsql security definer set search_path = public as $$
declare w int; n int; pool public.prize_pool; res boolean;
begin
  select coalesce((settings->'odds'->p_kind->>'win')::int, 2), coalesce((settings->'odds'->p_kind->>'of')::int, 12)
    into w, n from public.restaurants where id = p_rid;
  n := greatest(1, least(coalesce(n, 12), 200)); w := greatest(0, least(coalesce(w, 2), n));
  insert into public.prize_pool (restaurant_id, kind) values (p_rid, p_kind) on conflict do nothing;
  select * into pool from public.prize_pool where restaurant_id = p_rid and kind = p_kind for update;
  if coalesce(array_length(pool.slots, 1), 0) <> n
     or (select count(*) from unnest(pool.slots) s where s) <> w
     or pool.pos >= n then
    select array_agg(x order by random()) into pool.slots from (select i <= w as x from generate_series(1, n) i) q;
    pool.pos := 0;
  end if;
  res := pool.slots[pool.pos + 1];
  update public.prize_pool set slots = pool.slots, pos = pool.pos + 1 where restaurant_id = p_rid and kind = p_kind;
  return res;
end $$;

-- one scratch card / one wheel spin per guest per restaurant per day; the SERVER decides
create or replace function public.prize_play(p_slug text, p_kind text, p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare g uuid := auth.uid(); t public.dining_tables; v_won boolean; ttl text; pid uuid; s jsonb; day date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if g is null or not exists (select 1 from public.guests where user_id = g) then return jsonb_build_object('ok', false, 'reason', 'signin'); end if;
  if p_kind not in ('scratch', 'wheel') then return jsonb_build_object('ok', false, 'reason', 'kind'); end if;
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'table'); end if;
  begin
    insert into public.prize_plays (guest_id, restaurant_id, kind, played_on) values (g, p_slug, p_kind, day);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'done');
  end;
  v_won := public._draw(p_slug, p_kind);
  select settings into s from public.restaurants where id = p_slug;
  if p_kind = 'scratch' then
    ttl := coalesce(nullif(s->>'scratch_prize', ''), 'Free starter');
  else
    ttl := coalesce((select nullif(e->>'title', '') from jsonb_array_elements(case when jsonb_typeof(s->'challenges') = 'array' then s->'challenges' else '[]'::jsonb end) e
                     where coalesce((e->>'is_active')::boolean, true) limit 1), 'Free dessert');
  end if;
  if v_won then
    insert into public.prizes (guest_id, restaurant_id, title, kind, source) values (g, p_slug, ttl, p_kind, jsonb_build_object('table', t.label)) returning id into pid;
    update public.prize_plays set won = true where guest_id = g and restaurant_id = p_slug and kind = p_kind and played_on = day;
  end if;
  return jsonb_build_object('ok', true, 'won', v_won, 'title', ttl, 'prize', pid);
end $$;

create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'restaurant', r.name, 'slug', r.slug, 'title', p.title, 'kind', p.kind, 'status', p.status,
         'won_at', p.won_at, 'expires_at', p.expires_at, 'used_at', p.used_at) order by p.won_at desc), '[]'::jsonb)
  from public.prizes p join public.restaurants r on r.id = p.restaurant_id where p.guest_id = auth.uid()
$$;

-- ---------- quiz: guests who play are tracked, and winners get a real prize ----------
create or replace function public.trivia_join(p_slug text, p_token text, p_name text, p_player uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; r public.trivia_rounds; g uuid;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'table'); end if;
  select * into r from public.trivia_rounds where restaurant_id = p_slug and status in ('lobby','live') order by created_at desc limit 1;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'none'); end if;
  select user_id into g from public.guests where user_id = auth.uid();
  insert into public.trivia_players (round_id, player_id, table_id, table_label, name, guest_id)
  values (r.id, p_player, t.id, t.label, left(coalesce(nullif(trim(p_name), ''), 'Guest'), 30), g)
  on conflict (round_id, player_id) do update set name = excluded.name, guest_id = coalesce(excluded.guest_id, public.trivia_players.guest_id);
  return jsonb_build_object('ok', true, 'round', r.id, 'table', t.label);
end $$;

create or replace function public._quiz_finalize(p_round uuid) returns void language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds; res jsonb;
begin
  select * into r from public.trivia_rounds where id = p_round for update;
  if r.id is null or r.status <> 'live' or now() < public._quiz_end(r) then return; end if;
  with p as (
    select pl.table_id, pl.table_label, pl.player_id, pl.name,
           coalesce(sum(a.points), 0)::int as pts, coalesce(sum(a.ms), 0)::int as ms
    from public.trivia_players pl left join public.trivia_answers a on a.round_id = pl.round_id and a.player_id = pl.player_id
    where pl.round_id = p_round group by pl.table_id, pl.table_label, pl.player_id, pl.name
  ), t as (
    select table_id, table_label, round(avg(pts))::int as avg, sum(ms) as ms,
           jsonb_agg(jsonb_build_object('name', name, 'points', pts) order by pts desc) as players
    from p group by table_id, table_label
  ), ranked as (
    select *, row_number() over (order by avg desc, ms asc) as rank from t
  )
  select coalesce(jsonb_agg(jsonb_build_object('rank', rank, 'table_id', table_id, 'table', table_label, 'avg', avg, 'players', players,
           'code', upper(substr(md5(r.id::text || table_id), 1, 5)), 'won', rank <= r.winners_count, 'redeemed', false) order by rank), '[]'::jsonb)
    into res from ranked;
  update public.trivia_rounds set status = 'ended', ended_at = now(), result = jsonb_build_object('tables', res) where id = p_round;
  if coalesce(r.prize, '') <> '' then
    insert into public.prizes (guest_id, restaurant_id, title, kind, source)
    select pl.guest_id, r.restaurant_id, r.prize, 'quiz', jsonb_build_object('round', r.id, 'table', pl.table_label)
    from public.trivia_players pl
    where pl.round_id = p_round and pl.guest_id is not null
      and pl.table_id in (select w->>'table_id' from jsonb_array_elements(res) w where (w->>'won')::boolean);
    insert into public.win_feed (restaurant_id, text)
    select r.restaurant_id, (w->>'table') || ' just won ' || r.prize || '!' from jsonb_array_elements(res) w where (w->>'won')::boolean;
  end if;
end $$;

-- ---------- nearby wins (the banner) ----------
create or replace function public.nearby_wins(p_lat double precision, p_lng double precision, p_km double precision default 5) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(s.x order by s.at desc), '[]'::jsonb) from (
    select jsonb_build_object('slug', r.slug, 'restaurant', r.name, 'text', w.text, 'at', w.created_at, 'km', round(d.km::numeric, 1)) as x, w.created_at as at
    from public.win_feed w join public.restaurants r on r.id = w.restaurant_id,
    lateral (select 6371 * 2 * asin(sqrt(sin(radians(r.lat - p_lat) / 2) ^ 2 + cos(radians(p_lat)) * cos(radians(r.lat)) * sin(radians(r.lng - p_lng) / 2) ^ 2)) as km) d
    where r.lat is not null and r.lng is not null and w.created_at > now() - interval '3 hours' and d.km <= least(coalesce(p_km, 5), 25)
    order by w.created_at desc limit 5
  ) s
$$;

-- ---------- team side ----------
create or replace function public._guest_card(p_rid text, p_guest uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'guest_id', g.user_id, 'name', g.name,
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

-- guests who opened a table in the last 5 hours
create or replace function public.staff_guest_cards(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(p_slug) then raise exception 'Not allowed'; end if;
  return (select coalesce(jsonb_agg(q.c order by q.seen desc), '[]'::jsonb) from (
    select public._guest_card(p_slug, v.guest_id) || jsonb_build_object('table_id', v.table_id, 'table', v.table_label, 'seen_at', v.seen_at) as c, v.seen_at as seen
    from (select distinct on (guest_id) * from public.guest_visits where restaurant_id = p_slug and seen_at > now() - interval '5 hours' order by guest_id, seen_at desc) v
  ) q);
end $$;

-- look a guest up by name (they must have visited or won something here)
create or replace function public.staff_find_guests(p_slug text, p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(p_slug) then raise exception 'Not allowed'; end if;
  if length(trim(coalesce(p_q, ''))) < 2 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(public._guest_card(p_slug, g.user_id)), '[]'::jsonb) from (
    select gg.user_id from public.guests gg
    where gg.name ilike '%' || trim(p_q) || '%'
      and (exists (select 1 from public.guest_visits v where v.guest_id = gg.user_id and v.restaurant_id = p_slug)
        or exists (select 1 from public.prizes p where p.guest_id = gg.user_id and p.restaurant_id = p_slug))
    order by gg.name limit 15) g);
end $$;

-- every prize still waiting to be given at this restaurant
create or replace function public.staff_prizes(p_slug text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(p_slug) then raise exception 'Not allowed'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'guest', g.name, 'title', p.title, 'kind', p.kind, 'won_at', p.won_at, 'expires_at', p.expires_at) order by p.expires_at), '[]'::jsonb)
          from public.prizes p join public.guests g on g.user_id = p.guest_id
          where p.restaurant_id = p_slug and p.status = 'pending' and p.expires_at > now());
end $$;

-- the waiter taps "Used": reflects instantly on the guest's phone
create or replace function public.prize_use(p_prize uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare p public.prizes;
begin
  select * into p from public.prizes where id = p_prize for update;
  if p.id is null or not public.is_staff(p.restaurant_id) then return false; end if;
  if p.status <> 'pending' or p.expires_at <= now() then return false; end if;
  update public.prizes set status = 'used', used_at = now(), used_by = auth.uid() where id = p.id;
  return true;
end $$;

revoke all on function public.guest_ensure(text), public.guest_checkin(text, text), public.prize_play(text, text, text), public.my_prizes(),
  public.nearby_wins(double precision, double precision, double precision), public.staff_guest_cards(text), public.staff_find_guests(text, text),
  public.staff_prizes(text), public.prize_use(uuid), public._draw(text, text) from public;
revoke all on function public.trivia_join(text, text, text, uuid), public.place_order(text, text, jsonb, text) from public;
grant execute on function public.guest_ensure(text), public.guest_checkin(text, text), public.prize_play(text, text, text), public.my_prizes(),
  public.staff_guest_cards(text), public.staff_find_guests(text, text), public.staff_prizes(text), public.prize_use(uuid) to authenticated;
grant execute on function public.nearby_wins(double precision, double precision, double precision), public.trivia_join(text, text, text, uuid),
  public.place_order(text, text, jsonb, text) to anon, authenticated;
revoke all on function public._draw(text, text) from public, anon, authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.prizes; exception when others then null; end;
end $$;
