// Runs every Menuz server part on an in-memory Postgres with small stand-ins for Supabase,
// then exercises the floor functions (part 9) and the guest's own order status (part 10) end to end.
// Run: npm i --no-save @electric-sql/pglite && node supabase/floor_test.mjs supabase
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const dir = process.argv[2];
const db = new PGlite();
const q = (s, p) => db.query(s, p);
const ex = (s) => db.exec(s);

await ex(`
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select 'authenticated' $$;
create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
create or replace function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
create publication supabase_realtime;
`);

const files = ['menuz_server.sql', 'menuz_server_2.sql', 'menuz_server_3.sql', 'menuz_server_4.sql', 'menuz_server_5.sql',
  'menuz_server_6.sql', 'menuz_server_7.sql', 'menuz_server_8.sql', 'menuz_server_9.sql', 'menuz_server_10.sql'];
for (const f of files) {
  try { await ex(fs.readFileSync(`${dir}/${f}`, 'utf8')); console.log('ran', f); }
  catch (e) { console.log('FAILED', f, e.message); if (/_(9|10)\.sql$/.test(f)) process.exit(1); }
}
// part 9 must also be safe to run twice
await ex(fs.readFileSync(`${dir}/menuz_server_9.sql`, 'utf8')); console.log('ran part 9 again: ok');
await ex(fs.readFileSync(`${dir}/menuz_server_10.sql`, 'utf8')); console.log('ran part 10 again: ok');

const W = '11111111-1111-1111-1111-111111111111', G = '22222222-2222-2222-2222-222222222222', X = '33333333-3333-3333-3333-333333333333';
const as = (u) => ex(`select set_config('test.uid', '${u || ''}', false)`);
await ex(`
insert into auth.users (id, email) values ('${W}', 'ravi@cafe.in'), ('${G}', 'guest@x.in'), ('${X}', 'stranger@x.in');
insert into public.restaurants (id, slug, name) values ('cafe', 'cafe', 'Cafe');
insert into public.restaurant_staff (user_id, restaurant_id, role) values ('${W}', 'cafe', 'manager');
insert into public.guests (user_id, name) values ('${G}', 'Asha');
insert into public.menu_items (id, restaurant_id, category_id, price, data) values ('m1', 'cafe', 'c', 200, '{"name":"Dosa"}');
insert into public.dining_tables (id, restaurant_id, label, token) values
 ('t1','cafe','T1','tok1'), ('t2','cafe','T2','tok2'), ('t3','cafe','T3','tok3'), ('t4','cafe','T4','tok4');
`);
let fails = 0;
const ok = (c, m) => { console.log(c ? '  PASS' : '  FAIL', m); if (!c) fails++; };
const tbl = async (id) => (await q(`select * from public.dining_tables where id = $1`, [id])).rows[0];
const one = async (s, p) => Object.values((await q(s, p)).rows[0])[0];

// 1. scanning opens the menu and leaves the table alone
await as(null);
await q(`select public.open_table('cafe','tok1')`);
ok((await tbl('t1')).status === 'free', 'scan alone keeps the table free');

// 2. first order waits for a waiter
await as(G);
const o1 = await one(`select public.place_order('cafe','tok1','[{"id":"m1","qty":2}]'::jsonb,'')`);
let o = (await q(`select status, guest_id from public.orders where id = $1`, [o1])).rows[0];
ok(o.status === 'awaiting', 'first order is held as awaiting');
ok((await tbl('t1')).status === 'seated', 'table shows someone is there');
ok((await one(`select public.table_status('cafe','tok1')->>'approved'`)) === 'false', 'phone sees not approved yet');
ok((await one(`select public.ask_bill('cafe','tok1')`)) === false, 'bill cannot be asked before approval');

// 3. a stranger cannot approve
await as(X);
ok((await one(`select public.staff_approve_table('t1')`)) === false, 'non-staff cannot approve');

// 4. waiter approves: order goes to the kitchen, waiter is linked
await as(W);
ok((await one(`select public.staff_approve_table('t1')`)) === true, 'staff approves');
o = (await q(`select status, approved_by from public.orders where id = $1`, [o1])).rows[0];
let t1 = await tbl('t1');
ok(o.status === 'received' && o.approved_by === W, 'order released to the kitchen, approver recorded');
ok(t1.served_by === W && t1.approved_at && t1.status === 'ordering', 'table linked to waiter and ordering');

// 5. second order of the same visit goes straight through
await as(G);
const o2 = await one(`select public.place_order('cafe','tok1','[{"id":"m1","qty":1}]'::jsonb,'')`);
ok((await one(`select status from public.orders where id = $1`, [o2])) === 'received', 'second order skips approval');

// 6. move the party to T2
await as(W);
ok((await one(`select public.staff_move_party('t1','t2')`)) === true, 'move party');
ok((await one(`select count(*)::int from public.orders where table_id = 't2'`)) === 2, 'orders moved with the party');
ok((await tbl('t2')).served_by === W && (await tbl('t2')).approved_at, 'approval and waiter moved');
ok((await tbl('t1')).status === 'cleaning', 'old table goes to cleaning');

// 7. join T3 to T2: a scan of T3 reaches T2
ok((await one(`select public.staff_join_tables('t2','t3')`)) === true, 'join tables');
await as(G);
const o3 = await one(`select public.place_order('cafe','tok3','[{"id":"m1","qty":1}]'::jsonb,'')`);
ok((await one(`select table_id from public.orders where id = $1`, [o3])) === 't2', 'joined table orders land on the lead table, no new approval');
ok((await one(`select status from public.orders where id = $1`, [o3])) === 'received', 'joined party already approved');

// 8. close: everything to cleaning, joined table released
await as(W);
ok((await one(`select public.staff_close_table('t2')`)) === true, 'close table');
const t2 = await tbl('t2'), t3 = await tbl('t3');
ok(t2.status === 'cleaning' && !t2.approved_at && !t2.served_by, 'closed table cleaning and approval cleared');
ok(t3.status === 'cleaning' && !t3.joined_to, 'joined table released');

// 9. next visit at T2 needs approval again
await ex(`update public.dining_tables set status = 'free' where id = 't2'`);
await as(G);
const o4 = await one(`select public.place_order('cafe','tok2','[{"id":"m1","qty":1}]'::jsonb,'')`);
ok((await one(`select status from public.orders where id = $1`, [o4])) === 'awaiting', 'new visit needs approval again');

// 10. decline a prank
await as(W);
ok((await one(`select public.staff_decline_table('t2')`)) === true, 'decline');
ok((await one(`select status from public.orders where id = $1`, [o4])) === 'cancelled', 'prank order cancelled');
ok((await tbl('t2')).status === 'free', 'table back to free');

// 11. flood guard: max 5 waiting orders
await as(G);
for (let i = 0; i < 6; i++) await q(`select public.place_order('cafe','tok4','[{"id":"m1","qty":1}]'::jsonb,'')`);
ok((await one(`select count(*)::int from public.orders where table_id = 't4' and status = 'awaiting'`)) === 5, 'at most 5 waiting orders per table');

// 12. save plan
await as(W);
ok((await one(`select public.staff_save_floor('cafe','{"width":12,"height":8}'::jsonb,'[{"id":"t1","layout":{"x":2,"y":3}}]'::jsonb)`)) === true, 'manager saves plan');
ok((await tbl('t1')).layout.x === 2, 'table position saved');
await as(X);
ok((await one(`select public.staff_save_floor('cafe','{}'::jsonb,null)`)) === false, 'stranger cannot save plan');

// 13. a phone sees how far its own orders are, and nothing else
await ex(`insert into public.dining_tables (id, restaurant_id, label, token) values ('t5','cafe','T5','tok5'), ('t6','cafe','T6','tok6')`);
const place = (tok) => one(`select public.place_order('cafe','${tok}','[{"id":"m1","qty":1}]'::jsonb,'')`);
const mine = async (...ids) => one(`select public.my_orders($1::uuid[])`, [ids]);
await as(null);
const p1 = await place('tok5');
let [m] = await mine(p1);
ok(m.status === 'awaiting' && m.here && !m.billed && m.served_ago === null, 'own order: waiting, party is here');
ok(!('items' in m) && !('table_id' in m) && !('notes' in m), 'nothing about the table or the dishes is given out');
ok((await mine('99999999-9999-9999-9999-999999999999')).length === 0, 'an unknown id gives nothing');
ok((await one(`select public.my_orders(null)`)).length === 0, 'no ids gives nothing');
await as(W);
await q(`select public.staff_approve_table('t5')`);
await q(`update public.orders set status = 'served' where id = $1`, [p1]);
await q(`update public.orders set served_at = now() - interval '16 minutes' where id = $1`, [p1]);
await q(`update public.orders set notes = 'x' where id = $1`, [p1]);
await as(null);
[m] = await mine(p1);
ok(m.status === 'served' && m.served_ago >= 960 && m.served_ago < 965, 'served time is kept and counted in seconds');
await as(W);
await q(`update public.orders set status = 'preparing' where id = $1`, [p1]);
ok((await mine(p1))[0].served_ago === null, 'marked served by mistake: the clock is cleared');
await q(`update public.orders set status = 'served' where id = $1`, [p1]);
await q(`select public.staff_move_party('t5','t6')`);
ok((await mine(p1))[0].here === true, 'moving the party keeps them here');
await q(`select public.ask_bill('cafe','tok6')`);
ok((await mine(p1))[0].billed === true, 'bill asked is known');
await q(`select public.staff_close_table('t6')`);
ok((await mine(p1))[0].here === false, 'after the party has left it is over');
await q(`update public.dining_tables set status = 'free' where id = 't6'`);
await as(null);
const p2 = await place('tok6');
await q(`update public.orders set created_at = now() - interval '2 hours' where id = $1`, [p1]);
const both = await mine(p1, p2);
ok(both.find((x) => x.id === p1).here === false && both.find((x) => x.id === p2).here === true, 'the next party does not bring the old order back');
await ex(`set role anon`);
ok((await mine(p2)).length === 1, 'a guest who is not signed in may ask');
let blocked = false; try { await q(`select * from public.orders`); } catch { blocked = true; }
ok(blocked, 'but still cannot read the orders themselves');
await ex(`reset role`);

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
