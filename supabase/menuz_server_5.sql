-- ============================================================================
-- MENUZ SERVER SETUP, PART 5  (run AFTER menuz_server_4.sql)  -  safe to run more than once
-- Live Quiz: rounds, players, answers, no-repeat memory, and the functions that run a round.
-- ============================================================================
create table if not exists public.trivia_rounds (
  id               uuid primary key default gen_random_uuid(),
  restaurant_id    text not null references public.restaurants(id) on delete cascade,
  status           text not null default 'draft' check (status in ('draft','lobby','live','ended','cancelled')),
  topics           text[] not null default '{}',
  difficulty       text not null default 'easy' check (difficulty in ('easy','medium','hard')),
  seconds_per_q    int  not null default 10,
  questions        jsonb not null default '[]'::jsonb,     -- [{q, options[4], correct, topic, image?}]
  prize            text not null default '',
  winners_count    int  not null default 1,
  lobby_opened_at  timestamptz,
  started_at       timestamptz,
  ended_at         timestamptz,
  result           jsonb,
  created_at       timestamptz not null default now()
);
create table if not exists public.trivia_players (
  round_id     uuid not null references public.trivia_rounds(id) on delete cascade,
  player_id    uuid not null,
  table_id     text not null,
  table_label  text not null,
  name         text not null,
  joined_at    timestamptz not null default now(),
  primary key (round_id, player_id)
);
create table if not exists public.trivia_answers (
  round_id   uuid not null references public.trivia_rounds(id) on delete cascade,
  player_id  uuid not null,
  q_index    int  not null,
  choice     int  not null,
  correct    boolean not null,
  points     int  not null,
  ms         int  not null,
  primary key (round_id, player_id, q_index)
);
create table if not exists public.trivia_used_questions (
  restaurant_id text not null references public.restaurants(id) on delete cascade,
  hash          text not null,
  used_on       date not null default current_date,
  primary key (restaurant_id, hash, used_on)
);
create index if not exists idx_trivia_rounds_rest on public.trivia_rounds (restaurant_id, created_at desc);

alter table public.trivia_rounds        enable row level security;
alter table public.trivia_players       enable row level security;
alter table public.trivia_answers       enable row level security;
alter table public.trivia_used_questions enable row level security;
drop policy if exists "staff rounds"  on public.trivia_rounds;
drop policy if exists "staff players" on public.trivia_players;
drop policy if exists "staff answers" on public.trivia_answers;
drop policy if exists "staff used"    on public.trivia_used_questions;
create policy "staff rounds"  on public.trivia_rounds         for all to authenticated using (public.is_staff(restaurant_id) or public.is_admin()) with check (public.is_staff(restaurant_id));
create policy "staff players" on public.trivia_players        for select to authenticated using (exists (select 1 from public.trivia_rounds r where r.id = round_id and (public.is_staff(r.restaurant_id) or public.is_admin())));
create policy "staff answers" on public.trivia_answers        for select to authenticated using (exists (select 1 from public.trivia_rounds r where r.id = round_id and (public.is_staff(r.restaurant_id) or public.is_admin())));
create policy "staff used"    on public.trivia_used_questions for all to authenticated using (public.is_staff(restaurant_id)) with check (public.is_staff(restaurant_id));

-- ---------- timing: 4 s lead-in, then each question has a 10 s answer window + 2 s reveal ----------
create or replace function public._quiz_slot(r public.trivia_rounds) returns int language sql immutable as $$ select r.seconds_per_q + 2 $$;
create or replace function public._quiz_end(r public.trivia_rounds) returns timestamptz language sql immutable as $$
  select r.started_at + make_interval(secs => 4 + jsonb_array_length(r.questions) * (r.seconds_per_q + 2))
$$;
create or replace function public._quiz_index(r public.trivia_rounds) returns int language sql stable as $$
  select case when r.started_at is null or now() < r.started_at + interval '4 seconds' then -1
              else floor(extract(epoch from (now() - r.started_at - interval '4 seconds')) / (r.seconds_per_q + 2))::int end
$$;

-- ---------- work out the result (safe to call many times) ----------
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
end $$;

-- ---------- diner side ----------
create or replace function public.trivia_current(p_slug text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds;
begin
  update public.trivia_rounds set status = 'cancelled' where restaurant_id = p_slug and status = 'lobby' and lobby_opened_at < now() - interval '3 hours';
  for r in select * from public.trivia_rounds where restaurant_id = p_slug and status = 'live' loop perform public._quiz_finalize(r.id); end loop;
  select * into r from public.trivia_rounds where restaurant_id = p_slug and status in ('lobby','live') order by created_at desc limit 1;
  if r.id is null then return null; end if;
  return jsonb_build_object('id', r.id, 'status', r.status, 'prize', r.prize, 'q_count', jsonb_array_length(r.questions));
end $$;

create or replace function public.trivia_join(p_slug text, p_token text, p_name text, p_player uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables; r public.trivia_rounds;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return jsonb_build_object('ok', false, 'reason', 'table'); end if;
  select * into r from public.trivia_rounds where restaurant_id = p_slug and status in ('lobby','live') order by created_at desc limit 1;
  if r.id is null then return jsonb_build_object('ok', false, 'reason', 'none'); end if;
  insert into public.trivia_players (round_id, player_id, table_id, table_label, name)
  values (r.id, p_player, t.id, t.label, left(coalesce(nullif(trim(p_name), ''), 'Guest'), 30))
  on conflict (round_id, player_id) do update set name = excluded.name;
  return jsonb_build_object('ok', true, 'round', r.id, 'table', t.label);
end $$;

create or replace function public.trivia_state(p_round uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds; qs jsonb;
begin
  perform public._quiz_finalize(p_round);
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null then return null; end if;
  select coalesce(jsonb_agg(q - 'correct'), '[]'::jsonb) into qs from jsonb_array_elements(r.questions) q;
  return jsonb_build_object('id', r.id, 'restaurant_id', r.restaurant_id, 'status', r.status, 'now', now(), 'started_at', r.started_at,
    'seconds', r.seconds_per_q, 'q_count', jsonb_array_length(r.questions), 'index', public._quiz_index(r), 'questions', qs,
    'prize', r.prize, 'players', (select count(*) from public.trivia_players where round_id = r.id),
    'result', case when r.status = 'ended' then r.result else null end);
end $$;

create or replace function public.trivia_answer(p_round uuid, p_player uuid, p_q int, p_choice int) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds; idx int; into_slot numeric; q jsonb; ok boolean; pts int; left_s numeric;
begin
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or r.status <> 'live' then return jsonb_build_object('ok', false); end if;
  if not exists (select 1 from public.trivia_players where round_id = p_round and player_id = p_player) then return jsonb_build_object('ok', false); end if;
  idx := public._quiz_index(r);
  if idx <> p_q then return jsonb_build_object('ok', false, 'late', true); end if;
  into_slot := extract(epoch from (now() - r.started_at - interval '4 seconds')) - idx * (r.seconds_per_q + 2);
  if into_slot > r.seconds_per_q + 0.5 then return jsonb_build_object('ok', false, 'late', true); end if;
  if exists (select 1 from public.trivia_answers where round_id = p_round and player_id = p_player and q_index = p_q) then return jsonb_build_object('ok', false, 'dup', true); end if;
  q := r.questions -> p_q;
  ok := (p_choice = (q ->> 'correct')::int);
  left_s := greatest(0, r.seconds_per_q - into_slot);
  pts := case when ok then 100 + round(50 * left_s / r.seconds_per_q)::int else 0 end;
  insert into public.trivia_answers (round_id, player_id, q_index, choice, correct, points, ms)
  values (p_round, p_player, p_q, p_choice, ok, pts, round(into_slot * 1000)::int) on conflict do nothing;
  return jsonb_build_object('ok', true, 'correct', ok, 'points', pts, 'answer', (q ->> 'correct')::int);
end $$;

-- ---------- owner side ----------
create or replace function public.trivia_open_lobby(p_round uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds; q jsonb;
begin
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or not public.is_staff(r.restaurant_id) then return jsonb_build_object('ok', false, 'reason', 'denied'); end if;
  if jsonb_array_length(r.questions) = 0 then return jsonb_build_object('ok', false, 'reason', 'no questions'); end if;
  if exists (select 1 from public.trivia_rounds where restaurant_id = r.restaurant_id and status in ('lobby','live') and id <> r.id) then
    return jsonb_build_object('ok', false, 'reason', 'another round is open');
  end if;
  update public.trivia_rounds set status = 'lobby', lobby_opened_at = now() where id = r.id and status = 'draft';
  for q in select * from jsonb_array_elements(r.questions) loop
    insert into public.trivia_used_questions (restaurant_id, hash) values (r.restaurant_id, coalesce(q ->> 'key', lower(q ->> 'q'))) on conflict do nothing;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.trivia_start(p_round uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds;
begin
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or not public.is_staff(r.restaurant_id) then return jsonb_build_object('ok', false, 'reason', 'denied'); end if;
  if r.status <> 'lobby' then return jsonb_build_object('ok', false, 'reason', 'not in lobby'); end if;
  if not exists (select 1 from public.trivia_players where round_id = r.id) then return jsonb_build_object('ok', false, 'reason', 'no players yet'); end if;
  update public.trivia_rounds set status = 'live', started_at = now() where id = r.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.trivia_cancel(p_round uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds;
begin
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or not public.is_staff(r.restaurant_id) then return false; end if;
  update public.trivia_rounds set status = 'cancelled', ended_at = now() where id = r.id and status in ('draft','lobby','live');
  return true;
end $$;

create or replace function public.trivia_redeem(p_round uuid, p_table text) returns boolean language plpgsql security definer set search_path = public as $$
declare r public.trivia_rounds; res jsonb;
begin
  select * into r from public.trivia_rounds where id = p_round;
  if r.id is null or not public.is_staff(r.restaurant_id) or r.result is null then return false; end if;
  select jsonb_build_object('tables', jsonb_agg(case when t ->> 'table_id' = p_table then t || '{"redeemed": true}'::jsonb else t end order by (t ->> 'rank')::int))
    into res from jsonb_array_elements(r.result -> 'tables') t;
  update public.trivia_rounds set result = res where id = r.id;
  return true;
end $$;

revoke all on function public.trivia_current(text), public.trivia_join(text, text, text, uuid), public.trivia_state(uuid), public.trivia_answer(uuid, uuid, int, int),
  public.trivia_open_lobby(uuid), public.trivia_start(uuid), public.trivia_cancel(uuid), public.trivia_redeem(uuid, text) from public;
grant execute on function public.trivia_current(text), public.trivia_join(text, text, text, uuid), public.trivia_state(uuid), public.trivia_answer(uuid, uuid, int, int) to anon, authenticated;
grant execute on function public.trivia_open_lobby(uuid), public.trivia_start(uuid), public.trivia_cancel(uuid), public.trivia_redeem(uuid, text) to authenticated;
revoke all on function public._quiz_finalize(uuid) from public, anon, authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.trivia_rounds;  exception when others then null; end;
  begin alter publication supabase_realtime add table public.trivia_players; exception when others then null; end;
end $$;
