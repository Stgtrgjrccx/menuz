import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, ClipboardList, QrCode, UtensilsCrossed, Store, Gamepad2, Star, BarChart3, Settings, MoreHorizontal, X, LogOut, Volume2, VolumeX, ChevronDown, Loader2, WifiOff } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { sb, MyRestaurant, DiningTable, FloorOrder, OrderStatus } from './server';
import { SignIn } from './SignIn';
import { useFloor } from './useFloor';
import { stateOf } from './floorLogic';
import { FloorView } from './FloorView';
import { OrdersView } from './OrdersView';
import { TableSheet } from './TableSheet';
import { TablesScreen } from './TablesScreen';
import { SoonScreen, SoonInfo } from './SoonScreen';

type Tab = 'floor' | 'orders' | 'tables' | 'menu' | 'page' | 'play' | 'reviews' | 'numbers' | 'team';

const SOON: Record<string, SoonInfo & { Icon: any; label: string }> = {
  menu: { label: 'Menu', Icon: UtensilsCrossed, title: 'Menu', intro: 'Everything a diner sees on your menu is controlled here.', items: ['Add, edit and remove dishes and categories', 'Photos, prices, veg / non-veg, spice level', 'Mark a dish sold out or hide it in one tap', 'Reorder dishes by dragging', 'A Publish step so half-finished edits never reach diners'] },
  page: { label: 'My page', Icon: Store, title: 'My restaurant page', intro: 'The page diners see when they open your restaurant.', items: ['Logo, cover photo and About text', 'Owner and head chef names and photos', 'Your story, opening hours and Google review link'] },
  play: { label: 'Play & rewards', Icon: Gamepad2, title: 'Play & rewards', intro: 'Trivia, the prize wheel and offers for your diners.', items: ['Turn Live Trivia on or off and choose Easy, Medium or Hard', 'Choose the prizes and offers diners can win', 'Daily limits per diner', 'Redeem a prize: enter the code a diner shows you'] },
  reviews: { label: 'Reviews', Icon: Star, title: 'Reviews', intro: 'What diners say about you.', items: ['All ratings and comments in one list', 'Average rating over time', 'Reply to a review'] },
  numbers: { label: 'Numbers', Icon: BarChart3, title: 'Numbers', intro: 'How your restaurant is doing.', items: ['Orders and sales by day and week', 'Busiest hours and best-selling dishes', 'Scans, plays and prizes won'] },
  team: { label: 'Team & settings', Icon: Settings, title: 'Team & settings', intro: 'Who can sign in and how the app behaves.', items: ['Add or remove staff logins and choose what each can do', 'Opening hours and notification sounds', 'Your paid features and their status'] },
};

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
  const [tab, setTab] = useState<Tab>('floor');
  const [openId, setOpenId] = useState<string | null>(null);
  const [sound, setSound] = useState(() => localStorage.getItem('menuz_restaurant_sound') !== 'off');
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [more, setMore] = useState(false);

  const rows = useMemo(() => f.tables.map((t) => ({ t, s: stateOf(t, f.orders) })), [f.tables, f.orders]);
  const calling = rows.filter((r) => r.s === 'calling').length;
  const newOrders = f.orders.filter((o) => o.status === 'received').length;
  const urgentCount = rows.filter((r) => r.s === 'calling' || r.s === 'ready' || r.s === 'bill').length;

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

  const actions = { ackWaiter: f.ackWaiter, seat: f.seat, askBill: f.askBill, freeTable: f.freeTable, moveOrder: (o: FloorOrder, s: OrderStatus) => { f.moveOrder(o, s); }, testCall, testOrder };

  const nav: { key: Tab; label: string; Icon: any; badge: number; soon?: boolean }[] = [
    { key: 'floor', label: 'Floor', Icon: LayoutGrid, badge: urgentCount },
    { key: 'orders', label: 'Orders', Icon: ClipboardList, badge: newOrders },
    { key: 'tables', label: 'Tables', Icon: QrCode, badge: 0 },
    ...(['menu', 'page', 'play', 'reviews', 'numbers', 'team'] as Tab[]).map((k) => ({ key: k, label: SOON[k].label, Icon: SOON[k].Icon, badge: 0, soon: true })),
  ];
  const dock = nav.slice(0, 3);
  const moreActive = nav.slice(3).some((n) => n.key === tab);
  const go = (k: Tab) => { setTab(k); setMore(false); window.scrollTo({ top: 0 }); };

  return (
    <div className="rs-bg">
      {/* tablet / desktop rail */}
      <nav aria-label="Main" className="hidden md:flex fixed left-3 top-3 bottom-3 w-[88px] glass-strong rounded-[30px] flex-col items-center py-5 gap-1.5 z-30 overflow-y-auto">
        <img src="./brand/menuz-mark.png" alt="Menuz" className="w-9 h-9 mb-3" />
        {nav.map(({ key, label, Icon, badge, soon }) => (
          <button key={key} onClick={() => go(key)} aria-current={tab === key ? 'page' : undefined}
            className={`relative w-[72px] py-2 shrink-0 rounded-[20px] flex flex-col items-center gap-1 text-[11.5px] leading-tight text-center font-semibold ${tab === key ? 'glass-lens text-[#B33A12]' : soon ? 'text-[#666]' : 'text-[#333]'}`}>
            <Icon className="w-[22px] h-[22px]" />{label}
            {badge > 0 && <span className="absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4511E] text-white text-[11px] flex items-center justify-center rs-num">{badge}</span>}
          </button>
        ))}
      </nav>

      <div className="md:pl-[112px]">
        <header className="sticky top-0 z-20 px-4 md:px-8 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3">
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

        <main className="px-4 md:px-8 pb-36 md:pb-10 max-w-[1280px] mx-auto">
          {f.error && <p role="alert" className="mb-3 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">Couldn’t reach the server: {f.error}</p>}
          {tab === 'floor' && <FloorView tables={f.tables} orders={f.orders} now={f.now} loading={f.loading} onOpen={(t) => setOpenId(t.id)} onAck={f.ackWaiter} onServeReady={serveReady} />}
          {tab === 'orders' && <OrdersView orders={f.orders} now={f.now} onMove={(o, s) => f.moveOrder(o, s)} />}
          {tab === 'tables' && <TablesScreen slug={current.slug} name={current.name} tables={f.tables} actions={{ addTable: f.addTable, saveTable: f.saveTable, deleteTable: f.deleteTable, rotateCode: f.rotateCode }} />}
          {SOON[tab] && <SoonScreen info={SOON[tab]} />}
        </main>
      </div>

      {/* phone dock */}
      <nav aria-label="Main" className="md:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+14px)] z-30 glass-dock p-1.5 flex gap-1 w-[min(92vw,380px)]">
        {dock.map(({ key, label, Icon, badge }) => (
          <button key={key} onClick={() => go(key)} aria-current={tab === key ? 'page' : undefined}
            className={`relative flex-1 min-h-[56px] rounded-[26px] flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${tab === key ? 'glass-lens text-[#B33A12]' : 'text-[#333]'}`}>
            <Icon className="w-[22px] h-[22px]" />{label}
            {badge > 0 && <span className="absolute top-1.5 right-4 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4511E] text-white text-[11px] flex items-center justify-center rs-num">{badge}</span>}
          </button>
        ))}
        <button onClick={() => setMore(true)} aria-haspopup="dialog" aria-current={moreActive ? 'page' : undefined}
          className={`flex-1 min-h-[56px] rounded-[26px] flex flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${moreActive ? 'glass-lens text-[#B33A12]' : 'text-[#333]'}`}>
          <MoreHorizontal className="w-[22px] h-[22px]" />More
        </button>
      </nav>

      {more && (
        <div data-mz-overlay className="md:hidden fixed inset-0 z-50 flex items-end">
          <div className="absolute inset-0 glass-scrim" onClick={() => setMore(false)} />
          <div role="dialog" aria-modal="true" aria-label="More sections" className="rs-sheet glass-sheet relative w-full rounded-t-[30px] p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)]">
            <div className="flex items-center justify-between"><h2 className="text-[20px] font-bold">More</h2>
              <button onClick={() => setMore(false)} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {nav.slice(3).map(({ key, label, Icon }) => (
                <li key={key}><button onClick={() => go(key)} className="w-full min-h-[72px] glass rounded-2xl px-4 flex items-center gap-3 text-left text-[15px] font-semibold"><Icon className="w-5 h-5 shrink-0 text-[#B33A12]" />{label}</button></li>
              ))}
            </ul>
            <button onClick={() => { setMore(false); sb.auth.signOut(); }} className="rs-btn glass w-full mt-4 text-[15px]">Sign out</button>
          </div>
        </div>
      )}

      {openTable && <TableSheet t={openTable} state={stateOf(openTable, f.orders)} orders={f.orders} now={f.now} onClose={() => setOpenId(null)} actions={actions} />}
      {toast && <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+104px)] md:bottom-8 z-[60] glass-dark rounded-full px-5 py-3 text-[14px] font-medium max-w-[90vw]">{toast}</div>}
    </div>
  );
}
