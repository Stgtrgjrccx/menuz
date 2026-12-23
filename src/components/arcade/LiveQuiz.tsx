import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Trophy, Users, Loader2, X } from 'lucide-react';
import { sbc } from '../../lib/serverSync';
import { getDinerProfile } from '../../utils/dinerProfile';
import { useGuest } from '../../lib/guest';
import { AuthCard } from '../home/AuthCard';

interface Q { q: string; options: string[]; image?: string }
interface Tbl { rank: number; table_id: string; table: string; avg: number; players: { name: string; points: number }[]; code: string; won: boolean }
interface State { id: string; status: 'lobby' | 'live' | 'ended' | 'cancelled'; now: string; started_at: string | null; seconds: number; q_count: number; index: number; questions: Q[]; prize: string; players: number; result: { tables: Tbl[] } | null }

/** A random id for this phone. Works on old phones, in-app browsers and private mode (no crypto.randomUUID needed). */
const uuid = () => {
  try { if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID(); } catch { /* fall through */ }
  const h = '0123456789abcdef';
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return h[c === 'x' ? r : (r & 3) | 8]; });
};
const pid = () => {
  try { let v = localStorage.getItem('menuz_quiz_player'); if (!v) { v = uuid(); localStorage.setItem('menuz_quiz_player', v); } return v; } catch { return uuid(); }
};

/** Is a quiz open at this restaurant right now? */
export function useLiveQuizOffer(slug: string | undefined) {
  const [offer, setOffer] = useState<{ id: string; status: 'lobby' | 'live'; prize: string; q_count: number } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let on = true;
    const tick = async () => { if (document.hidden) return; const { data } = await sbc.rpc('trivia_current', { p_slug: slug }); if (on) setOffer(data || null); };
    tick(); const t = window.setInterval(tick, 5000);
    return () => { on = false; window.clearInterval(t); };
  }, [slug]);
  return offer;
}

export const LiveQuizBanner: React.FC<{ offer: { status: 'lobby' | 'live'; prize: string }; onOpen: () => void }> = ({ offer, onOpen }) => (
  <button onClick={onOpen} className="w-full min-h-[64px] rounded-[22px] px-4 py-3 flex items-center gap-3 text-left glass-brand" aria-label="Join the live quiz">
    <span className="w-11 h-11 rounded-full bg-white/25 flex items-center justify-center shrink-0"><Trophy className="w-5 h-5" /></span>
    <span className="min-w-0 flex-1"><span className="block text-[17px] font-bold leading-tight">{offer.status === 'lobby' ? 'Live quiz starting soon' : 'Live quiz is on'}</span>
      <span className="block text-[13px] opacity-90 break-words">{offer.prize ? `Win: ${offer.prize}` : 'Tap to join'}</span></span>
    <span className="shrink-0 bg-white text-[#B33A12] rounded-full px-4 py-2 text-[14px] font-bold">Join</span>
  </button>
);

export const LiveQuizModal: React.FC<{ slug: string; tableToken: string; restaurantName: string; onClose: () => void }> = ({ slug, tableToken, restaurantName, onClose }) => {
  const [name, setName] = useState(() => { try { return getDinerProfile()?.name || ''; } catch { return ''; } });
  const [round, setRound] = useState<string | null>(null);
  const [table, setTable] = useState('');
  const [err, setErr] = useState('');
  const [st, setSt] = useState<State | null>(null);
  const [offset, setOffset] = useState(0);
  const [tick, setTick] = useState(Date.now());
  const [picked, setPicked] = useState<Record<number, { choice: number; correct?: boolean; answer?: number; points?: number }>>({});
  const player = useRef(pid());
  const guest = useGuest();
  const [claimed, setClaimed] = useState(false);

  const poll = useCallback(async (id: string) => {
    const t0 = Date.now();
    const { data } = await sbc.rpc('trivia_state', { p_round: id });
    if (data) { setSt(data as State); setOffset(new Date((data as State).now).getTime() - (t0 + Date.now()) / 2); }
  }, []);
  useEffect(() => { if (!round) return; poll(round); const t = window.setInterval(() => poll(round), 1500); return () => window.clearInterval(t); }, [round, poll]);
  useEffect(() => { const t = window.setInterval(() => setTick(Date.now()), 200); return () => window.clearInterval(t); }, []);

  const [joining, setJoining] = useState(false);
  const join = async () => {
    setErr('');
    if (!tableToken) { setErr('Scan the QR code on your table to join.'); return; }
    setJoining(true);
    let res: { data: any; error: any } = { data: null, error: null };
    for (let attempt = 0; attempt < 2; attempt++) {           // one quiet retry for a flaky connection
      try { res = await sbc.rpc('trivia_join', { p_slug: slug, p_token: tableToken, p_name: name.trim() || 'Guest', p_player: player.current }); } catch (e) { res = { data: null, error: e }; }
      if (!res.error) break;
      await new Promise((r) => setTimeout(r, 700));
    }
    setJoining(false);
    const { data, error } = res;
    if (error) { setErr('Could not reach Menuz. Check your internet and tap Join again.'); return; }
    if (!data?.ok) {
      setErr(data?.reason === 'none' ? 'The quiz has just ended.' : data?.reason === 'table' ? 'This table’s QR code is not active. Ask your server for help. (code: table)' : 'Could not join. Tap Join to try again.');
      return;
    }
    setRound(data.round); setTable(data.table);
  };

  const serverNow = tick + offset;
  const startMs = st?.started_at ? new Date(st.started_at).getTime() : 0;
  const slot = (st?.seconds || 10) + 2;
  const rel = st?.status === 'live' ? (serverNow - startMs - 4000) / 1000 : -1;
  const idx = rel < 0 ? -1 : Math.floor(rel / slot);
  const into = rel < 0 ? 0 : rel - idx * slot;
  const inWindow = idx >= 0 && idx < (st?.q_count || 0) && into <= (st?.seconds || 10);
  const finished = st?.status === 'ended' || (st?.status === 'live' && idx >= (st?.q_count || 0));

  const answer = async (i: number, choice: number) => {
    if (!round || picked[i]) return;
    setPicked((p) => ({ ...p, [i]: { choice } }));
    const { data } = await sbc.rpc('trivia_answer', { p_round: round, p_player: player.current, p_q: i, p_choice: choice });
    if (data?.ok) setPicked((p) => ({ ...p, [i]: { choice, correct: data.correct, answer: data.answer, points: data.points } }));
  };

  const mine = st?.result?.tables.find((t) => t.players.some((p) => p.name === (name.trim() || 'Guest')) && t.table === table);
  // a winner who was not signed in can sign in afterwards and the prize is added to their account
  useEffect(() => {
    if (!guest || !round || !mine?.won || claimed) return;
    sbc.rpc('quiz_claim', { p_round: round, p_player: player.current }).then(({ data }) => { if (data?.ok) setClaimed(true); }, () => {});
  }, [guest?.id, round, mine?.won, claimed]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = Object.values(picked).reduce((n, p) => n + (p.points || 0), 0);

  return (
    <div data-mz-overlay className="fixed inset-0 z-[80] flex flex-col" style={{ background: 'linear-gradient(180deg,#254638,#1b3329)', color: '#fff' }} role="dialog" aria-modal="true" aria-label="Live quiz">
      <div className="flex items-center justify-between px-5" style={{ paddingTop: 'calc(env(safe-area-inset-top,0px) + 14px)' }}>
        <p className="text-[13px] font-semibold tracking-[0.14em] opacity-80">{restaurantName.toUpperCase()} · LIVE QUIZ</p>
        <button onClick={onClose} aria-label="Leave the quiz" className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center"><X className="w-5 h-5" /></button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-4 flex flex-col">
        {!round && (
          <div className="m-auto w-full max-w-sm text-center">
            <Trophy className="w-12 h-12 mx-auto text-[#F2B84B]" />
            <h2 className="mt-3" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 34, lineHeight: 1.1 }}>JOIN THE QUIZ</h2>
            <p className="mt-2 text-[15px] opacity-90">Your table plays together. The table with the best average wins.</p>
            <label htmlFor="lq-name" className="block mt-6 text-left text-[13px] font-semibold opacity-90">Your name</label>
            <input id="lq-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="mt-1.5 w-full h-14 rounded-2xl px-4 text-[18px] text-[#141414] bg-white" />
            {err && <p role="alert" className="mt-3 text-[14px] text-[#FFD2C7]">{err}</p>}
            <button onClick={join} disabled={joining} className="w-full mt-5 h-14 rounded-full bg-[#F4511E] text-white text-[17px] font-bold disabled:opacity-60">{joining ? 'Joining…' : 'Join'}</button>
          </div>
        )}

        {round && !st && <div className="m-auto" role="status"><Loader2 className="w-7 h-7 animate-spin" /></div>}

        {round && st && st.status === 'lobby' && (
          <div className="m-auto text-center">
            <Users className="w-10 h-10 mx-auto opacity-90" />
            <h2 className="mt-3 text-[26px] font-bold">You’re in, {name.trim() || 'Guest'}!</h2>
            <p className="mt-1 text-[16px] opacity-90">{table} · waiting for the host to start</p>
            <p className="rs-num mt-5 text-[44px] font-bold">{st.players}</p><p className="text-[14px] opacity-80">player{st.players === 1 ? '' : 's'} joined</p>
            {st.prize && <p className="mt-6 text-[15px] bg-white/10 rounded-2xl px-4 py-3">Prize: <b>{st.prize}</b></p>}
          </div>
        )}

        {round && st && st.status === 'live' && !finished && idx < 0 && (
          <div className="m-auto text-center"><p className="text-[18px] opacity-90">Get ready…</p><p className="mt-2" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 88 }}>{Math.max(1, Math.ceil(-rel))}</p></div>
        )}

        {round && st && st.status === 'live' && !finished && idx >= 0 && (() => {
          const q = st.questions[idx]; const p = picked[idx]; const left = Math.max(0, st.seconds - into);
          const reveal = !inWindow; const ans = p?.answer;
          return (
            <div className="w-full max-w-md mx-auto">
              <div className="flex items-center justify-between text-[14px] font-semibold opacity-90"><span>Question {idx + 1} of {st.q_count}</span><span className="rs-num">{total} pts</span></div>
              <div className="mt-2 h-2.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-[#F2B84B]" style={{ width: `${(left / st.seconds) * 100}%`, transition: 'width .2s linear' }} /></div>
              <p className="rs-num mt-2 text-right text-[13px] opacity-80">{inWindow ? `${Math.ceil(left)}s` : 'Next question…'}</p>
              {q.image && <img src={q.image} alt="Logo to guess" className="mx-auto mt-2 h-28 object-contain bg-white rounded-2xl p-3" />}
              <h2 className="mt-4 text-[24px] font-bold leading-snug">{q.q}</h2>
              <div className="mt-5 grid gap-3">
                {q.options.map((o, i) => {
                  const chosen = p?.choice === i;
                  const right = reveal && ans === i;
                  const wrong = reveal && chosen && ans !== undefined && ans !== i;
                  return (
                    <button key={i} disabled={!inWindow || !!p} onClick={() => answer(idx, i)}
                      className={`min-h-[60px] rounded-2xl px-4 text-left text-[18px] font-semibold flex items-center gap-3 ${right ? 'bg-[#2E9B57] text-white' : wrong ? 'bg-[#B3261E] text-white' : chosen ? 'bg-[#F4511E] text-white' : 'bg-white text-[#141414]'} disabled:opacity-100`}>
                      <span className="rs-num w-8 h-8 rounded-full bg-black/10 flex items-center justify-center text-[14px] shrink-0">{'ABCD'[i]}</span><span className="min-w-0 break-words">{o}</span>
                    </button>
                  );
                })}
              </div>
              {p && !p.correct && p.answer === undefined && inWindow && <p className="mt-4 text-center text-[14px] opacity-80">Answer locked in…</p>}
              {reveal && p?.correct && <p className="mt-4 text-center text-[18px] font-bold text-[#F2B84B]">Correct! +{p.points}</p>}
              {reveal && !p && <p className="mt-4 text-center text-[15px] opacity-80">Time’s up</p>}
            </div>
          );
        })()}

        {round && st && finished && !st.result && <div className="m-auto text-center" role="status"><Loader2 className="w-7 h-7 animate-spin mx-auto" /><p className="mt-3 text-[16px]">Counting the scores…</p></div>}

        {round && st?.result && (
          <div className="w-full max-w-md mx-auto">
            <h2 className="text-center" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 36, lineHeight: 1.1 }}>FINAL RESULT</h2>
            <ol className="mt-5 space-y-3">
              {st.result.tables.slice(0, 3).map((t) => (
                <li key={t.table_id} className={`rounded-[22px] p-4 ${t.rank === 1 ? 'bg-[#F2B84B] text-[#3d2a00]' : 'bg-white/12'}`}>
                  <div className="flex items-center gap-3"><span className="rs-num w-9 h-9 rounded-full bg-white text-[#141414] flex items-center justify-center font-bold shrink-0">{t.rank}</span>
                    <div className="min-w-0 flex-1"><p className="text-[19px] font-bold leading-tight">{t.table}</p><p className="text-[14px] break-words opacity-90">{t.players.map((p) => p.name).join(', ')}</p></div>
                    <span className="rs-num text-[20px] font-bold">{t.avg}</span></div>
                </li>
              ))}
            </ol>
            {mine?.won && <div className="mt-5 rounded-[22px] bg-white text-[#141414] p-4 text-center"><p className="text-[18px] font-bold">Your table won!</p><p className="mt-1 text-[15px]">{st.prize || 'A prize'}</p><p className="mt-2 text-[13px] text-[#555]">Show this screen to your server to claim it</p>{guest ? (claimed ? <p className="mt-2 text-[13px] text-[#2E9B57] font-semibold">Saved to your account</p> : null) : <div className="mt-3 text-left"><p className="text-[13px] text-[#555] mb-2 text-center">Sign in to save this prize to your account.</p><AuthCard title="Sign in to claim" onChange={() => {}} /></div>}</div>}
            {mine && !mine.won && <p className="mt-5 text-center text-[15px] opacity-90">Your table finished {mine.rank}{['st', 'nd', 'rd'][mine.rank - 1] || 'th'}. Well played!</p>}
            <button onClick={onClose} className="w-full mt-6 h-14 rounded-full bg-white/15 text-[16px] font-semibold">Close</button>
          </div>
        )}
      </div>
    </div>
  );
};
