import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, ClipboardList, QrCode, UtensilsCrossed, Store, Gamepad2, Star, BarChart3, Settings, UserRound, ChevronRight, LogOut, Volume2, VolumeX, ChevronDown, Loader2, WifiOff, Cake } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { sb, MyRestaurant, DiningTable, FloorOrder, OrderStatus } from './server';
import { SignIn } from './SignIn';
import { useFloor } from './useFloor';
import { floorStates, slowApprovals } from './floorLogic';
import { readPlan, DEFAULT_SETTINGS } from './floorPlan';
import { TableGrid, FloorPick } from './TableGrid';
import { sizeOf, shapeOf } from './tableLook';
import { OrdersView } from './OrdersView';
import { TableSheet } from './TableSheet';
import { MenuScreen } from './MenuScreen';
import { EditSheet, CodeSheet, AddTablesSheet, PrintSheet } from './TablesScreen';
import { PageScreen } from './PageScreen';
import { PlayScreen } from './PlayScreen';
import { ReviewsScreen } from './ReviewsScreen';
import { NumbersScreen } from './NumbersScreen';
import { TeamScreen } from './TeamScreen';
import { ZoneSheet } from './ZoneSheet';
import { GuestsScreen } from './GuestsScreen';
import { useGuests } from './useGuests';
import { CustomersScreen } from './CustomersScreen';

type Tab = 'floor' | 'orders' | 'guests' | 'menu' | 'page' | 'play' | 'reviews' | 'numbers' | 'team' | 'customers' | 'profile';

const META: Record<string, { label: string; Icon: any; blurb?: string }> = {
  menu: { label: 'Menu', Icon: UtensilsCrossed },
  page: { label: 'My page', Icon: Store, blurb: 'Logo, story, people, details' },
  play: { label: 'Play & rewards', Icon: Gamepad2 },
  reviews: { label: 'Reviews', Icon: Star, blurb: 'What diners say about you' },
  customers: { label: 'Customers', Icon: Cake, blurb: 'Birthdays and regulars' },
  numbers: { label: 'Numbers', Icon: BarChart3, blurb: 'Sales, orders, best sellers' },
  team: { label: 'Team & settings', Icon: Settings, blurb: 'Logins, plan, alerts' },
};
/** Phone bottom bar: four sections. Each holds related screens. */
const GROUP: Record<Tab, 'floor' | 'menu' | 'play' | 'profile'> = { floor: 'floor', orders: 'floor', guests: 'floor', menu: 'menu', play: 'play', page: 'profile', reviews: 'profile', numbers: 'profile', team: 'profile', customers: 'profile', profile: 'profile' };
const PROFILE_ITEMS: Tab[] = ['page', 'reviews', 'numbers', 'customers', 'team'];
/** Only the owner and managers see customers' details. */
const canSeeCustomers = (role?: string) => role !== 'staff';

function chime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.4);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.45);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch { /* sound is optional */ }
}

export default function RestaurantApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [mine, setMine] = useState<MyRestaurant[] | null>(null);
  const [slug, setSlug] = useState<string | null>(() => localStorage.getItem('menuz_restaurant_slug'));
  const [loadErr, setLoadErr] = useState('');

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setMine(null); return; }
    (async () => {
      setLoadErr('');
      const staff = await sb.from('restaurant_staff').select('restaurant_id, role');
      if (staff.error) { setLoadErr(staff.error.message); setMine([]); return; }
      const ids = (staff.data || []).map((r: any) => r.restaurant_id);
      if (!ids.length) { setMine([]); return; }
      const rs = await sb.from('restaurants').select('id, slug, name, data').in('id', ids);
      if (rs.error) { setLoadErr(rs.error.message); setMine([]); return; }
      const roles = Object.fromEntries((staff.data || []).map((r: any) => [r.restaurant_id, r.role]));
      const list = ((rs.data || []) as any[]).map((r) => ({ id: r.id, slug: r.slug, name: r.name, role: roles[r.id], logo: r.data?.brand_logo_url })).sort((a, b) => a.name.localeCompare(b.name));
      setMine(list);
      setSlug((cur) => (cur && list.some((x) => x.slug === cur) ? cur : list[0]?.slug ?? null));
    })();
  }, [session]);

  useEffect(() => { if (slug) localStorage.setItem('menuz_restaurant_slug', slug); }, [slug]);

  if (session === undefined) return <div className="rs-bg flex items-center justify-center" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (!session) return <SignIn />;
  if (mine === null) return <div className="rs-bg flex items-center justify-center" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (!mine.length) {
    return (
      <div className="rs-bg flex items-center justify-center px-5">
        <div className="glass-strong rounded-[28px] p-8 max-w-[420px] w-full text-center">
          <h1 className="text-[24px] font-bold">This login isn’t linked to a restaurant yet</h1>
          <p className="mt-3 text-[15px] text-[#555]">{loadErr || 'Ask your Menuz contact to link your email to your restaurant, then sign in again.'}</p>
          <button onClick={() => sb.auth.signOut()} className="rs-btn glass-strong w-full mt-6">Sign out</button>
        </div>
      </div>
    );
  }
  const current = mine.find((r) => r.slug === slug) || mine[0];
  return <Shell key={current.slug} restaurants={mine} current={current} onSwitch={setSlug} />;
}

function Shell({ restaurants, current, onSwitch }: { restaurants: MyRestaurant[]; current: MyRestaurant; onSwitch: (s: string) => void }) {
  const f = useFloor(current.slug);
  const guests = useGuests(current.slug);
  const guestBadge = guests.waiting.length;
  const [tab, setTab] = useState<Tab>('floor');
  const [openId, setOpenId] = useState<string | null>(null);
  const [sound, setSound] = useState(() => localStorage.getItem('menuz_restaurant_sound') !== 'off');
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [tableUi, setTableUi] = useState<{ kind: 'add'; zone?: string } | { kind: 'bulk' } | { kind: 'print' } | { kind: 'edit' | 'code'; id: string } | { kind: 'zone'; zone: string } | null>(null);

  const states = useMemo(() => floorStates(f.tables, f.orders), [f.tables, f.orders]);
  const rows = useMemo(() => f.tables.filter((t) => !t.joined_to).map((t) => ({ t, s: states[t.id] })), [f.tables, states]);
  const alertMin = (readPlan(f.plan)?.settings || DEFAULT_SETTINGS).alertMin;
  const slow = useMemo(() => slowApprovals(f.tables, f.orders, f.now, alertMin), [f.tables, f.orders, f.now, alertMin]);
  const [pick, setPick] = useState<FloorPick | null>(null);
  // a new call, a new first order or an approval that has waited too long all chime
  const calling = rows.filter((r) => r.s === 'calling' || r.s === 'pending').length + slow.length;
  const newOrders = f.orders.filter((o) => o.status === 'received').length;
  const urgentCount = rows.filter((r) => r.s === 'calling' || r.s === 'pending' || r.s === 'ready' || r.s === 'bill').length;

  // a soft two-note chime when a NEW call arrives; never on first load
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (f.loading) return;
    if (prev.current !== null && calling > prev.current && sound) chime();
    prev.current = calling;
  }, [calling, f.loading, sound]);

  useEffect(() => { document.title = (urgentCount ? `(${urgentCount}) ` : '') + `${current.name} · Menuz Restaurant`; }, [urgentCount, current.name]);

  const flash = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2600); };
  const openTable = f.tables.find((t) => t.id === openId) || null;

  const serveReady = async (t: DiningTable) => {
    const ready = f.orders.filter((o) => o.table_id === t.id && o.status === 'ready');
    for (const o of ready) await f.moveOrder(o, 'served');
  };

  const testCall = async (t: DiningTable) => {
    const { error } = await sb.rpc('call_waiter', { p_slug: current.slug, p_token: t.token });
    flash(error ? 'Test call failed: ' + error.message : `Test guest at ${t.label} called the waiter`);
    f.reload();
  };
  const testOrder = async (t: DiningTable) => {
    const { data: items } = await sb.from('menu_items').select('id').eq('restaurant_id', current.slug).eq('is_available', true).limit(12);
    const pick = (items || []).sort(() => Math.random() - 0.5).slice(0, 2).map((i: any, n: number) => ({ id: i.id, qty: n + 1 }));
    if (!pick.length) { flash('This restaurant has no available dishes yet.'); return; }
    await sb.rpc('open_table', { p_slug: current.slug, p_token: t.token });
    const { data, error } = await sb.rpc('place_order', { p_slug: current.slug, p_token: t.token, p_items: pick, p_notes: 'Test order' });
    flash(error || !data ? 'Test order failed' : `Test guest at ${t.label} placed an order`);
    f.reload();
  };

  const actions = {
    ackWaiter: f.ackWaiter, seat: f.seat, askBill: f.askBill, closeTable: f.closeTable, tableReady: f.tableReady,
    approve: (t: DiningTable) => { f.approve(t); flash(`${t.label} approved. The order is with the kitchen.`); },
    decline: (t: DiningTable) => { f.decline(t); flash(`${t.label}'s order was cancelled.`); },
    reserve: f.reserve, unreserve: f.unreserve, setWaiter: f.setWaiter, splitTable: f.splitTable,
    startMove: (t: DiningTable) => { setOpenId(null); setTab('floor'); setPick({ mode: 'move', from: t }); },
    startJoin: (t: DiningTable) => { setOpenId(null); setTab('floor'); setPick({ mode: 'join', from: t }); },
    moveOrder: (o: FloorOrder, s: OrderStatus) => { f.moveOrder(o, s); }, testCall, testOrder,
  };
  const onPicked = async (to: DiningTable) => {
    if (!pick) return;
    const p = pick; setPick(null);
    const ok = p.mode === 'move' ? await f.moveParty(p.from, to) : await f.joinTables(p.from, to);
    if (ok) flash(p.mode === 'move' ? `${p.from.label}'s party moved to ${to.label}. ${p.from.label} is now Cleaning.` : `${to.label} joined to ${p.from.label}.`);
  };

  const nav: { key: Tab; label: string; Icon: any; badge: number }[] = [
    { key: 'floor', label: 'Tables', Icon: LayoutGrid, badge: urgentCount },
    { key: 'orders', label: 'Orders', Icon: ClipboardList, badge: newOrders },
    { key: 'guests', label: 'Guests', Icon: UserRound, badge: guestBadge },
    ...(['menu', 'page', 'play', 'reviews', 'numbers', ...(canSeeCustomers(current.role) ? ['customers'] : []), 'team'] as Tab[]).map((k) => ({ key: k, label: META[k].label, Icon: META[k].Icon, badge: 0 })),
  ];
  const group = GROUP[tab];
  const toProfile = () => go('profile');
  const bar: { g: 'floor' | 'menu' | 'play' | 'profile'; label: string; Icon: any; badge: number; to: Tab }[] = [
    { g: 'floor', label: 'Tables', Icon: LayoutGrid, badge: urgentCount + newOrders, to: 'floor' },
    { g: 'menu', label: 'Menu', Icon: UtensilsCrossed, badge: 0, to: 'menu' },
    { g: 'play', label: 'Play', Icon: Gamepad2, badge: 0, to: 'play' },
    { g: 'profile', label: 'Profile', Icon: UserRound, badge: 0, to: 'profile' },
  ];
  const go = (k: Tab) => { setTab(k); window.scrollTo({ top: 0 }); };

  return (
    <div className="rs-bg overflow-x-hidden">
      {/* tablet / desktop rail */}
      <nav aria-label="Main" className="hidden md:flex fixed left-3 top-3 bottom-3 w-[88px] glass-strong rounded-[30px] flex-col items-center py-5 gap-1.5 z-30 overflow-y-auto">
        <img src="./brand/menuz-mark.png" alt="Menuz" className="w-8 h-8 md:w-9 md:h-9 mb-2 md:mb-3 shrink-0" />
        {nav.map(({ key, label, Icon, badge }) => (
          <button key={key} onClick={() => go(key)} aria-current={tab === key ? 'page' : undefined}
            className={`relative w-[58px] md:w-[72px] py-2 shrink-0 rounded-[20px] flex flex-col items-center gap-1 text-[10.5px] md:text-[11.5px] leading-tight text-center font-semibold ${tab === key ? 'glass-lens text-[#B33A12]' : 'text-[#333]'}`}>
            <Icon className="w-[22px] h-[22px]" />{label}
            {badge > 0 && <span className="absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4511E] text-white text-[11px] flex items-center justify-center rs-num">{badge}</span>}
          </button>
        ))}
      </nav>

      <div className="md:pl-[112px]">
        <header className="sticky top-0 z-20 px-3 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3">
          <div className="glass-strong rounded-[24px] px-4 py-2.5 flex items-center gap-3 max-w-[1280px] mx-auto">
            <div className="relative min-w-0 flex-1">
              <button onClick={() => restaurants.length > 1 && setMenuOpen((v) => !v)} className="flex items-center gap-2.5 min-w-0 text-left min-h-[44px]" aria-haspopup={restaurants.length > 1 ? 'listbox' : undefined}>
                {current.logo && <img src={current.logo} alt="" className="w-9 h-9 rounded-xl object-contain bg-white/70 p-0.5" />}
                <span className="min-w-0">
                  <span className="block text-[17px] font-bold leading-tight truncate">{current.name}</span>
                  <span className="flex items-center gap-1.5 text-[12px] text-[#555]">
                    {f.error ? <><WifiOff className="w-3 h-3" /> Offline, retrying</> : <><span className={`w-2 h-2 rounded-full ${f.live ? 'bg-[#2E9B57]' : 'bg-[#E0A21B]'}`} /> {f.live ? 'Live' : 'Auto-refresh'}</>}
                  </span>
                </span>
                {restaurants.length > 1 && <ChevronDown className="w-4 h-4 shrink-0" />}
              </button>
              {menuOpen && (
                <ul role="listbox" className="absolute left-0 top-full mt-2 glass-sheet rounded-2xl p-2 min-w-[240px] z-40">
                  {restaurants.map((r) => (
                    <li key={r.slug}><button role="option" aria-selected={r.slug === current.slug} onClick={() => { setMenuOpen(false); onSwitch(r.slug); }} className="w-full text-left px-3 min-h-[44px] rounded-xl hover:bg-black/5 text-[15px] font-medium">{r.name}</button></li>
                  ))}
                </ul>
              )}
            </div>
            <button onClick={() => { const v = !sound; setSound(v); localStorage.setItem('menuz_restaurant_sound', v ? 'on' : 'off'); if (v) chime(); }} aria-label={sound ? 'Turn call sound off' : 'Turn call sound on'} className="w-11 h-11 rounded-full glass flex items-center justify-center">
              {sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button onClick={() => sb.auth.signOut()} aria-label="Sign out" className="w-11 h-11 rounded-full glass flex items-center justify-center"><LogOut className="w-5 h-5" /></button>
          </div>
        </header>

        <main className="px-4 md:px-8 pb-36 md:pb-10 min-w-0 max-w-[1280px] mx-auto">
          {f.error && <p role="alert" className="mb-3 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">Couldn’t reach the server: {f.error}</p>}
          {GROUP[tab] === 'floor' && (
            <div role="tablist" aria-label="Floor sections" className="md:hidden mt-1 mb-3 glass rounded-full p-1 grid grid-cols-3 gap-1">
              {(['floor', 'orders', 'guests'] as Tab[]).map((k) => { const n = nav.find((x) => x.key === k)!; return (
                <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)} className={`relative min-h-[44px] rounded-full text-[14px] font-semibold ${tab === k ? 'glass-brand' : 'text-[#333]'}`}>{n.label}
                  {n.badge > 0 && <span className="ml-1.5 inline-flex min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4511E] text-white text-[11px] items-center justify-center rs-num align-middle">{n.badge}</span>}</button>); })}
            </div>)}
          {tab === 'floor' && <TableGrid tables={f.tables} orders={f.orders} now={f.now} loading={f.loading} team={f.team} guests={guests.cards} alertMin={alertMin}
            canEdit={canSeeCustomers(current.role)}
            onOpen={(t) => setOpenId(t.id)} onAck={f.ackWaiter} onServeReady={serveReady} onApprove={actions.approve}
            onAddTables={() => setTableUi({ kind: 'bulk' })} onEditTable={(t) => setTableUi({ kind: 'code', id: t.id })} onPrint={() => setTableUi({ kind: 'print' })}
            onZone={(zone) => setTableUi({ kind: 'zone', zone })}
            pick={pick} onPicked={onPicked} onCancelPick={() => setPick(null)} />}
          {tab === 'orders' && <OrdersView orders={f.orders} now={f.now} onMove={(o, s) => f.moveOrder(o, s)} />}
          {tab === 'guests' && <GuestsScreen g={guests} />}
          {tab === 'menu' && <MenuScreen slug={current.slug} />}
          {tab === 'play' && <PlayScreen slug={current.slug} />}
          {tab === 'page' && <PageScreen slug={current.slug} back={toProfile} />}
          {tab === 'reviews' && <ReviewsScreen slug={current.slug} back={toProfile} />}
          {tab === 'numbers' && <NumbersScreen slug={current.slug} back={toProfile} />}
          {tab === 'customers' && canSeeCustomers(current.role) && <CustomersScreen slug={current.slug} />}
          {tab === 'team' && <TeamScreen me={current} sound={sound} setSound={(v) => { setSound(v); localStorage.setItem('menuz_restaurant_sound', v ? 'on' : 'off'); if (v) chime(); }} back={toProfile} />}
          {tab === 'profile' && (
            <div className="mt-2">
              <h2 className="text-[22px] font-bold tracking-tight">Profile</h2>
              <p className="text-[14px] text-[#555] mt-1">{current.name}</p>
              <ul className="mt-4 space-y-3">
                {PROFILE_ITEMS.filter((k) => k !== 'customers' || canSeeCustomers(current.role)).map((k) => { const M = META[k]; return (
                  <li key={k}><button onClick={() => go(k)} className="w-full min-h-[68px] glass rounded-[22px] px-4 flex items-center gap-3 text-left"><span className="w-11 h-11 rounded-2xl glass-strong flex items-center justify-center shrink-0"><M.Icon className="w-5 h-5 text-[#B33A12]" /></span><span className="flex-1 min-w-0"><span className="block text-[16px] font-semibold">{M.label}</span><span className="block text-[13px] text-[#666]">{M.blurb}</span></span><ChevronRight className="w-5 h-5 text-[#999] shrink-0" /></button></li>); })}
              </ul>
              <button onClick={() => sb.auth.signOut()} className="rs-btn glass w-full mt-5 text-[15px] flex items-center justify-center gap-2"><LogOut className="w-4 h-4" /> Sign out</button>
            </div>
          )}
        </main>
      </div>

      {/* phone bottom bar: four sections */}
      <nav aria-label="Main" className="md:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+14px)] z-30 glass-dock p-1.5 flex gap-1 w-[min(92vw,380px)]">
        {bar.map(({ g, label, Icon, badge, to }) => (
          <button key={g} onClick={() => go(to)} aria-current={group === g ? 'page' : undefined}
            className={`relative flex-1 min-h-[56px] rounded-[26px] flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${group === g ? 'glass-lens text-[#B33A12]' : 'text-[#333]'}`}>
            <Icon className="w-[22px] h-[22px]" />{label}
            {badge > 0 && <span className="absolute top-1.5 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4511E] text-white text-[11px] flex items-center justify-center rs-num">{badge}</span>}
          </button>
        ))}
      </nav>

      {openTable && <TableSheet guests={guests.cards} t={openTable} state={states[openTable.id] || 'free'} orders={f.orders} tables={f.tables} team={f.team} now={f.now}
        onClose={() => setOpenId(null)} onOpenTable={(t) => setOpenId(t.id)} onSettings={() => { setTableUi({ kind: 'code', id: openTable.id }); setOpenId(null); }} actions={actions} />}
      {tableUi && (() => {
        const zones = [...new Set(f.tables.map((x) => x.section))];
        const T = tableUi.kind === 'add' || tableUi.kind === 'bulk' || tableUi.kind === 'print' || tableUi.kind === 'zone' ? null : f.tables.find((x) => x.id === tableUi.id) || null;
        if (tableUi.kind === 'zone') { const z = tableUi.zone; return <ZoneSheet zone={z} count={f.tables.filter((x) => x.section === z).length} onRename={(n) => f.renameZone(z, n)} onDelete={() => f.deleteZone(z)} onClose={() => setTableUi(null)} />; }
        if (tableUi.kind === 'bulk') return <AddTablesSheet zones={zones} startAt={f.tables.length + 1} onSave={(n, d) => f.addTables(n, d)} onClose={() => setTableUi(null)} />;
        if (tableUi.kind === 'print') return <PrintSheet slug={current.slug} name={current.name} tables={f.tables} onClose={() => setTableUi(null)} />;
        if (tableUi.kind === 'add') return <EditSheet title="Add a table" initial={{ label: `Table ${f.tables.length + 1}`, section: tableUi.zone || zones[0] || 'Indoor Dining', capacity: 4 }} zones={zones} onSave={f.addTable} onClose={() => setTableUi(null)} />;
        if (!T) return null;
        if (tableUi.kind === 'edit') return <EditSheet title={`Edit ${T.label}`} initial={{ label: T.label, section: T.section, capacity: T.capacity, shape: shapeOf(T), size: T.layout?.size || 'auto' }} zones={zones} onSave={(d) => f.saveTable(T.id, d)} onClose={() => setTableUi(null)} />;
        return <CodeSheet slug={current.slug} name={current.name} t={T} onClose={() => setTableUi(null)} onRotate={() => f.rotateCode(T.id)} onDelete={() => f.deleteTable(T.id)} onEdit={() => setTableUi({ kind: 'edit', id: T.id })} />;
      })()}
      {toast && <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+104px)] bottom-6 md:bottom-8 z-[60] glass-dark rounded-full px-5 py-3 text-[14px] font-medium max-w-[90vw]">{toast}</div>}
    </div>
  );
}
