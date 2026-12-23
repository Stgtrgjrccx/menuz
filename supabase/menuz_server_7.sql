-- ============================================================================
-- MENUZ SERVER SETUP, PART 7  (run AFTER menuz_server_6.sql)  -  safe to run more than once
-- One winner per table per sitting, "sign in to claim" for quiz winners, preloaded restaurant locations.
-- ============================================================================

-- ---------- one table, one winner (per sitting) ----------
-- "2 in 12" now counts TABLES. Every guest at a table may play, but a table can win at most once until
-- the table is freed and the next party sits down (the sitting changes).
create table if not exists public.prize_table_draws (
  table_id      text not null,
  sitting       timestamptz not null,
  kind          text not null,
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  table_win     boolean,
  win_index     int,
  plays         int not null default 0,
  primary key (table_id, sitting, kind)
);
alter table public.prize_table_draws enable row level security;

create or replace function public.prize_play(p_slug text, p_kind text, p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare g uuid := auth.uid(); t public.dining_tables; v_won boolean := false; ttl text; pid uuid; s jsonb;
        day date := (now() at time zone 'Asia/Kolkata')::date; d public.prize_table_draws; sit timestamptz; here int;
begin
  if g is null or not exists (select 1 from public.guests where user_id = g) then return jsonb_build_object('ok', false, 'reason', 'signin'); end if;
  if p_kind not in ('scratch', 'wheel') then return jsonb_build_object('ok', false, 'reason', 'kind'); end if;
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'table'); end if;
  sit := coalesce(t.seated_at, date_trunc('hour', now()));
  begin
    insert into public.prize_plays (guest_id, restaurant_id, kind, played_on) values (g, p_slug, p_kind, day);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'done');
  end;
  insert into public.prize_table_draws (table_id, sitting, kind, restaurant_id) values (t.id, sit, p_kind, p_slug) on conflict do nothing;
  select * into d from public.prize_table_draws where table_id = t.id and sitting = sit and kind = p_kind for update;
  if d.table_win is null then
    -- first play of this sitting: is this a winning TABLE (exact N in M), and which player's turn wins
    select greatest(1, least(8, count(distinct guest_id))) into here from public.guest_visits where table_id = t.id and seen_at >= sit - interval '5 minutes';
    d.table_win := public._draw(p_slug, p_kind);
    d.win_index := 1 + floor(random() * coalesce(here, 1))::int;
  end if;
  d.plays := d.plays + 1;
  update public.prize_table_draws set table_win = d.table_win, win_index = d.win_index, plays = d.plays where table_id = t.id and sitting = sit and kind = p_kind;
  v_won := coalesce(d.table_win, false) and d.plays = d.win_index
           and not exists (select 1 from public.prizes pz where pz.source->>'table_id' = t.id and pz.source->>'sitting' = sit::text);
  select settings into s from public.restaurants where id = p_slug;
  if p_kind = 'scratch' then
    ttl := coalesce(nullif(s->>'scratch_prize', ''), 'Free starter');
  else
    ttl := coalesce((select nullif(e->>'title', '') from jsonb_array_elements(case when jsonb_typeof(s->'challenges') = 'array' then s->'challenges' else '[]'::jsonb end) e
                     where coalesce((e->>'is_active')::boolean, true) limit 1), 'Free dessert');
  end if;
  if v_won then
    insert into public.prizes (guest_id, restaurant_id, title, kind, source)
    values (g, p_slug, ttl, p_kind, jsonb_build_object('table', t.label, 'table_id', t.id, 'sitting', sit::text)) returning id into pid;
    update public.prize_plays set won = true where guest_id = g and restaurant_id = p_slug and kind = p_kind and played_on = day;
  end if;
  return jsonb_build_object('ok', true, 'won', v_won, 'title', ttl, 'prize', pid);
end $$;
revoke all on function public.prize_play(text, text, text) from public;
grant execute on function public.prize_play(text, text, text) to authenticated;

-- ---------- quiz winners who were not signed in can sign in afterwards and claim ----------
create or replace function public.quiz_claim(p_round uuid, p_player uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g uuid := auth.uid(); r public.trivia_rounds; pl public.trivia_players; pid uuid;
begin
  if g is null or not exists (select 1 from public.guests where user_id = g) then return jsonb_build_object('ok', false, 'reason', 'signin'); end if;
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or r.status <> 'ended' or r.result is null then return jsonb_build_object('ok', false, 'reason', 'not ended'); end if;
  select * into pl from public.trivia_players where round_id = p_round and player_id = p_player;
  if pl.round_id is null then return jsonb_build_object('ok', false, 'reason', 'not a player'); end if;
  if pl.guest_id is not null and pl.guest_id <> g then return jsonb_build_object('ok', false, 'reason', 'taken'); end if;
  if not exists (select 1 from jsonb_array_elements(r.result->'tables') w where w->>'table_id' = pl.table_id and (w->>'won')::boolean) then
    return jsonb_build_object('ok', false, 'reason', 'no prize');
  end if;
  update public.trivia_players set guest_id = g where round_id = p_round and player_id = p_player;
  if coalesce(r.prize, '') = '' then return jsonb_build_object('ok', true, 'title', ''); end if;
  if not exists (select 1 from public.prizes where guest_id = g and kind = 'quiz' and source->>'round' = r.id::text) then
    insert into public.prizes (guest_id, restaurant_id, title, kind, source)
    values (g, r.restaurant_id, r.prize, 'quiz', jsonb_build_object('round', r.id, 'table', pl.table_label)) returning id into pid;
  end if;
  return jsonb_build_object('ok', true, 'title', r.prize);
end $$;
revoke all on function public.quiz_claim(uuid, uuid) from public;
grant execute on function public.quiz_claim(uuid, uuid) to authenticated;

-- ---------- restaurant locations, preloaded (approximate to the neighbourhood; the owner can set the exact spot) ----------
create table if not exists public.place_seed (slug text primary key, lat double precision not null, lng double precision not null);
insert into public.place_seed (slug, lat, lng) values
  ('kayani-bakery', 18.5149, 73.8783),
  ('le-plaisir', 18.5166, 73.838),
  ('toit-pune', 18.5367, 73.8937),
  ('vaishali-restaurant', 18.5233, 73.8412),
  ('blue-tokai-coffee-roasters-koregaon-park', 18.5388, 73.8918),
  ('paasha-jw-marriott', 18.5335, 73.8277),
  ('chitale-bandhu-mithaiwale', 18.5162, 73.8414),
  ('hotel-dehaati', 18.5135, 73.8353),
  ('effingut-brewerkz', 18.5368, 73.8913),
  ('elephant-co-baner', 18.5594, 73.7838),
  ('dohiti-art-cafe-patisserie', 18.5679, 73.9143),
  ('cafe-paashh', 18.5476, 73.903),
  ('malaka-spice', 18.5385, 73.8918),
  ('ukiyo', 18.553, 73.887),
  ('independence-brewing-company', 18.5722, 73.7799)
on conflict (slug) do nothing;
update public.restaurants r set lat = p.lat, lng = p.lng from public.place_seed p where p.slug = r.slug and r.lat is null;

create or replace function public._seed_place() returns trigger language plpgsql as $$
begin
  if new.lat is null then
    select p.lat, p.lng into new.lat, new.lng from public.place_seed p where p.slug = new.slug;
  end if;
  return new;
end $$;
drop trigger if exists trg_seed_place on public.restaurants;
create trigger trg_seed_place before insert on public.restaurants for each row execute function public._seed_place();
