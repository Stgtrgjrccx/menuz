-- ============================================================================
-- MENUZ SERVER SETUP, PART 10  (run AFTER menuz_server_9.sql)  -  safe to run more than once
-- A guest's phone can see how far its own orders are:
--   * remembers when an order was marked served
--   * my_orders(): status of orders whose id the phone already holds. It gives out no dishes, tables or names.
-- ============================================================================

alter table public.orders add column if not exists served_at timestamptz;

create or replace function public._order_served_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'served' and old.status is distinct from 'served' then new.served_at := now();
  elsif new.status <> 'served' then new.served_at := null;
  end if;
  return new;
end $$;
drop trigger if exists order_served_at on public.orders;
create trigger order_served_at before update of status on public.orders
  for each row execute function public._order_served_at();

-- here:   the same party is still at the table
-- billed: they have asked for the bill
create or replace function public.my_orders(p_ids uuid[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', o.id,
           'status', o.status,
           'served_ago', case when o.served_at is null then null else floor(extract(epoch from now() - o.served_at))::int end,
           'here', coalesce(t.seated_at is not null and t.status not in ('free','reserved','cleaning')
                            and o.created_at >= t.seated_at - interval '1 minute', false),
           'billed', coalesce(t.status = 'bill', false))), '[]'::jsonb)
    from public.orders o
    left join public.dining_tables t on t.id = o.table_id
   where o.id = any ((p_ids)[1:20]);
$$;
revoke all on function public.my_orders(uuid[]) from public;
grant execute on function public.my_orders(uuid[]) to anon, authenticated;
