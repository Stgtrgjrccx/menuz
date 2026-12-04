-- ============================================================================
-- MENUZ SERVER SETUP, PART 3  (run AFTER menuz_server_2.sql)  -  safe to run more than once
-- 1) the table check also returns the seat count
-- 2) the three launch restaurants get Saरा AI; every restaurant has Table Order for now
-- ============================================================================
-- Only HQ may change paid features. The SQL Editor (you, as database owner) is allowed too; signed-in restaurants are not.
create or replace function public._guard_features() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.features is distinct from old.features and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only Menuz HQ can change paid features';
  end if;
  return new;
end $$;

create or replace function public.open_table(p_slug text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.dining_tables;
begin
  t := public._table_by_token(p_slug, p_token);
  if t.id is null then return null; end if;
  if t.status = 'free' then
    update public.dining_tables set status = 'seated', seated_at = now() where id = t.id;
  end if;
  return jsonb_build_object('table_id', t.id, 'label', t.label, 'section', t.section, 'capacity', t.capacity, 'restaurant_id', t.restaurant_id);
end $$;

update public.restaurants set features = '{"sara_ai": true, "table_order": true}'::jsonb
  where id in ('le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale');
update public.restaurants set features = '{"sara_ai": false, "table_order": true}'::jsonb
  where id not in ('le-plaisir', 'paasha-jw-marriott', 'chitale-bandhu-mithaiwale');
