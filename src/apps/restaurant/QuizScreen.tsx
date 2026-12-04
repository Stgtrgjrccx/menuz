import { useEffect, useMemo, useState } from 'react';
import { Plus, Minus, Loader2, Shuffle, Pencil, ChevronLeft, Trophy, Users, X, Check } from 'lucide-react';
import { useQuiz, Round, ResultTable } from './useQuiz';
import { TOPICS, QuizQ, Level } from './quizBank';
import { Card, inputCls, areaCls } from './ui';

const LEVELS: [Level, string, string][] = [['easy', 'Easy', 'Simple everyday facts'], ['medium', 'Medium', 'A little thinking'], ['hard', 'Hard', 'For quiz fans']];
const topicLabel = (ids: string[]) => ids.map((i) => TOPICS.find((t) => t.id === i)?.emoji || '').join(' ');
const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
const LETTER = ['A', 'B', 'C', 'D'];

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="rs-sheet glass-sheet relative w-full md:w-[520px] max-h-[92dvh] overflow-y-auto rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-center justify-between"><h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
        {children}
      </div>
    </div>
  );
}

function Stepper({ value, set, min, max, label }: { value: number; set: (n: number) => void; min: number; max: number; label: string }) {
  return (
    <div className="flex items-center justify-between min-h-[56px]">
      <span className="text-[15px] font-semibold">{label}</span>
      <span className="flex items-center gap-3">
        <button aria-label={`Fewer ${label}`} onClick={() => set(Math.max(min, value - 1))} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Minus className="w-4 h-4" /></button>
        <span className="rs-num text-[20px] font-bold w-8 text-center">{value}</span>
        <button aria-label={`More ${label}`} onClick={() => set(Math.min(max, value + 1))} className="w-11 h-11 rounded-full glass flex items-center justify-center"><Plus className="w-4 h-4" /></button>
      </span>
    </div>
  );
}

function QuestionCard({ n, q, onEdit, onSwap, busy }: { n: number; q: QuizQ; onEdit?: () => void; onSwap?: () => void; busy?: boolean }) {
  return (
    <li className="glass rounded-[22px] p-4">
      <div className="flex items-start gap-3">
        <span className="rs-num w-7 h-7 rounded-full glass-strong flex items-center justify-center text-[13px] font-bold shrink-0">{n}</span>
        <div className="min-w-0 flex-1">
          {q.image && <img src={q.image} alt="Logo to guess" className="h-14 object-contain mb-2" />}
          <p className="text-[16px] font-semibold leading-snug break-words">{q.q}</p>
          <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {q.options.map((o, i) => <li key={i} className={`text-[14px] rounded-xl px-3 py-1.5 flex items-center gap-2 ${i === q.correct ? 'bg-[#E3F3E8] text-[#1F6B3C] font-semibold' : 'bg-black/5'}`}><span className="rs-num text-[12px] opacity-70">{LETTER[i]}</span><span className="min-w-0 break-words flex-1">{o}</span>{i === q.correct && <Check className="w-4 h-4 shrink-0" />}</li>)}
          </ul>
          {(onEdit || onSwap) && (
            <div className="mt-3 flex gap-2">
              {onEdit && <button onClick={onEdit} className="rs-btn glass-strong px-4 text-[13px] flex items-center gap-1.5" style={{ minHeight: 44 }}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
              {onSwap && <button onClick={onSwap} disabled={busy} className="rs-btn glass-strong px-4 text-[13px] flex items-center gap-1.5" style={{ minHeight: 44 }}>{busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shuffle className="w-3.5 h-3.5" />} New question</button>}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function EditQ({ q, onSave, onClose }: { q: QuizQ; onSave: (q: QuizQ) => void; onClose: () => void }) {
  const [t, setT] = useState(q.q); const [o, setO] = useState([...q.options]); const [c, setC] = useState(q.correct);
  const ok = t.trim() && o.every((x) => x.trim());
  return (
    <Sheet title="Edit question" onClose={onClose}>
      <label htmlFor="eq-q" className="block mt-4 text-[13px] font-semibold">Question</label>
      <textarea id="eq-q" rows={2} value={t} onChange={(e) => setT(e.target.value)} className={areaCls} />
      <p className="mt-4 text-[13px] font-semibold">Answers (tap the circle for the right one)</p>
      {o.map((x, i) => (
        <div key={i} className="mt-2 flex items-center gap-2">
          <button type="button" role="radio" aria-checked={c === i} aria-label={`Answer ${LETTER[i]} is correct`} onClick={() => setC(i)} className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center border-2 ${c === i ? 'bg-[#2E9B57] border-[#2E9B57] text-white' : 'border-black/20'}`}>{c === i ? <Check className="w-5 h-5" /> : LETTER[i]}</button>
          <input aria-label={`Answer ${LETTER[i]}`} value={x} onChange={(e) => setO(o.map((v, j) => (j === i ? e.target.value : v)))} className="h-12 flex-1 min-w-0 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />
        </div>
      ))}
      <button disabled={!ok} onClick={() => { onSave({ ...q, q: t.trim(), options: o.map((x) => x.trim()), correct: c, key: t.trim().toLowerCase() }); onClose(); }} className="rs-btn glass-brand w-full mt-6 text-[16px]">Save question</button>
    </Sheet>
  );
}

function Results({ tables, prize, onRedeem }: { tables: ResultTable[]; prize: string; onRedeem?: (t: ResultTable) => void }) {
  const top = tables.slice(0, 3);
  return (
    <ol className="space-y-2.5">
      {top.map((t) => (
        <li key={t.table_id} className={`rounded-[22px] p-4 ${t.won ? 'glass-brand' : 'glass'}`}>
          <div className="flex items-center gap-3">
            <span className="rs-num w-9 h-9 rounded-full bg-white/80 text-[#141414] flex items-center justify-center font-bold shrink-0">{t.rank}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-bold leading-tight">{t.table}</p>
              <p className="text-[14px] opacity-90 break-words">{t.players.map((p) => p.name).join(', ')}</p>
            </div>
            <span className="rs-num text-[18px] font-bold shrink-0">{t.avg}</span>
          </div>
          {t.won && (
            <div className="mt-3 flex items-center gap-3 bg-white/85 text-[#141414] rounded-2xl px-3 py-2">
              <Trophy className="w-4 h-4 shrink-0" /><span className="flex-1 min-w-0 text-[14px] font-semibold break-words">{prize || 'Prize'} · code <span className="rs-num">{t.code}</span></span>
              {onRedeem && (t.redeemed ? <span className="text-[13px] font-semibold text-[#1F6B3C]">Given</span> : <button onClick={() => onRedeem(t)} className="rs-btn glass-strong px-3 text-[13px]" style={{ minHeight: 40 }}>Mark given</button>)}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

function RoundDetail({ r, onBack, onRedeem }: { r: Round; onBack: () => void; onRedeem: (t: ResultTable) => void }) {
  const t = r.result?.tables || [];
  return (
    <div>
      <button onClick={onBack} className="-ml-2 min-h-[44px] px-2 flex items-center gap-1 text-[15px] font-semibold text-[#B33A12]"><ChevronLeft className="w-5 h-5" /> History</button>
      <h2 className="text-[22px] font-bold tracking-tight">{when(r.started_at || r.created_at)}</h2>
      <p className="text-[14px] text-[#555] mt-1">{topicLabel(r.topics)} · {r.difficulty} · {r.questions.length} questions · {t.reduce((n, x) => n + x.players.length, 0)} players</p>
      <Card title="Results">{t.length ? <Results tables={t} prize={r.prize} onRedeem={onRedeem} /> : <p className="text-[15px] text-[#555]">Nobody played this round.</p>}</Card>
      <Card title="Questions and answers"><ul className="space-y-3">{r.questions.map((q, i) => <QuestionCard key={i} n={i + 1} q={q} />)}</ul></Card>
    </div>
  );
}

export function QuizScreen({ slug, back }: { slug: string; back: () => void }) {
  const qz = useQuiz(slug);
  const [view, setView] = useState<'home' | 'setup' | 'detail'>('home');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);

  const rounds = qz.rounds || [];
  const last = rounds.find((r) => r.status === 'ended');
  const draft = rounds.find((r) => r.status === 'draft') || null;
  const active = qz.active;
  const [f, setF] = useState({ topics: ['general', 'sports', 'geography', 'movies'] as string[], difficulty: 'easy' as Level, count: 10, prize: '', winners: 1 });
  useEffect(() => { if (last) setF((o) => ({ ...o, topics: last.topics.length ? last.topics : o.topics, difficulty: last.difficulty, count: last.questions.length || 10, prize: last.prize, winners: last.winners_count })); }, [last?.id]); // eslint-disable-line
  const ended = useMemo(() => rounds.filter((r) => r.status === 'ended'), [rounds]);

  if (qz.rounds === null) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (qz.error === 'setup') return (
    <div><Back back={back} /><p role="alert" className="mt-3 rounded-2xl bg-[#FFF3D6] text-[#6b4a00] text-[14px] px-4 py-3">Live Quiz is not switched on for this server yet. Menuz needs to run the “part 5” setup once.</p></div>
  );

  const write = async (again = false) => {
    if (!f.topics.length) return;
    setBusy(true);
    const qs = await qz.generate({ topics: f.topics, difficulty: f.difficulty, count: f.count });
    if (qs.length) { if (draft) await qz.deleteDraft(draft.id); await qz.createDraft({ ...f }, qs); setView('home'); }
    else qz.clearError();
    setBusy(false); void again;
  };

  const redeem = (r: Round) => (t: ResultTable) => qz.redeem(r.id, t.table_id);
  const errBox = qz.error && qz.error !== 'setup' && <p role="alert" className="mt-3 rounded-2xl bg-[#FDECEA] text-[#8C1D18] text-[14px] px-4 py-3">{qz.error}</p>;

  // ---------- an open round: lobby or live ----------
  if (active) {
    const byTable = new Map<string, string[]>(); qz.players.forEach((p) => byTable.set(p.table_label, [...(byTable.get(p.table_label) || []), p.name]));
    const n = active.questions.length; const slot = active.seconds_per_q + 2;
    const idx = active.started_at ? Math.min(n, Math.max(0, Math.floor((now - new Date(active.started_at).getTime() - 4000) / (slot * 1000)) + 1)) : 0;
    return (
      <div>
        <Back back={back} />
        <h2 className="text-[22px] font-bold tracking-tight mt-1">{active.status === 'lobby' ? 'Lobby is open' : 'Quiz is live'}</h2>
        <p className="text-[14px] text-[#555] mt-1">{active.status === 'lobby' ? 'Diners can now join from the Menuz app. Start when enough tables have joined.' : `Question ${Math.min(idx, n)} of ${n}. It ends by itself and shows the winners on every phone.`}</p>
        {errBox}
        <Card>
          <div className="flex items-center gap-3"><Users className="w-5 h-5" /><span className="rs-num text-[28px] font-bold">{qz.players.length}</span><span className="text-[15px] text-[#555]">player{qz.players.length === 1 ? '' : 's'} · {byTable.size} table{byTable.size === 1 ? '' : 's'}</span></div>
          {byTable.size > 0 && <ul className="mt-3 divide-y divide-black/5">{[...byTable.entries()].map(([t, names]) => <li key={t} className="py-2 flex items-baseline gap-3"><span className="text-[15px] font-semibold w-24 shrink-0">{t}</span><span className="text-[14px] text-[#555] break-words min-w-0">{names.join(', ')}</span></li>)}</ul>}
        </Card>
        <Card title="Prize"><p className="text-[16px] font-semibold">{active.prize || 'No prize set'}</p><p className="text-[13px] text-[#666] mt-0.5">{active.winners_count} winning table{active.winners_count === 1 ? '' : 's'}</p></Card>
        {active.status === 'lobby' && <button disabled={qz.players.length === 0} onClick={() => qz.start(active.id)} className="rs-btn glass-brand w-full mt-5 text-[17px]">{qz.players.length ? 'Start the quiz' : 'Waiting for the first player…'}</button>}
        <button onClick={() => qz.cancel(active.id)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E]">{active.status === 'lobby' ? 'Cancel this quiz' : 'Stop the quiz now'}</button>
      </div>
    );
  }

  // ---------- results of one past round ----------
  if (view === 'detail') {
    const r = rounds.find((x) => x.id === detailId);
    if (r) return <RoundDetail r={r} onBack={() => setView('home')} onRedeem={redeem(r)} />;
  }

  // ---------- setup ----------
  if (view === 'setup') return (
    <div>
      <button onClick={() => setView('home')} className="-ml-2 min-h-[44px] px-2 flex items-center gap-1 text-[15px] font-semibold text-[#B33A12]"><ChevronLeft className="w-5 h-5" /> Quiz</button>
      <h2 className="text-[22px] font-bold tracking-tight">New quiz</h2>
      <Card title="Topics" hint="Pick one or more.">
        <div className="flex flex-wrap gap-2">{TOPICS.map((t) => { const on = f.topics.includes(t.id); return <button key={t.id} aria-pressed={on} onClick={() => setF({ ...f, topics: on ? f.topics.filter((x) => x !== t.id) : [...f.topics, t.id] })} className={`min-h-[46px] px-4 rounded-full text-[14px] font-semibold ${on ? 'glass-brand' : 'glass'}`}>{t.emoji} {t.label}</button>; })}</div>
      </Card>
      <Card title="Difficulty">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulty">{LEVELS.map(([k, l, s]) => <button key={k} role="radio" aria-checked={f.difficulty === k} onClick={() => setF({ ...f, difficulty: k })} className={`min-h-[64px] rounded-2xl border px-2 text-center ${f.difficulty === k ? 'glass-lens border-[#F4511E] text-[#B33A12]' : 'bg-white/60 border-black/10'}`}><span className="block text-[15px] font-bold">{l}</span><span className="block text-[11px] leading-tight text-[#666]">{s}</span></button>)}</div>
      </Card>
      <Card>
        <Stepper label="Questions" value={f.count} set={(n) => setF({ ...f, count: n })} min={3} max={30} />
        <p className="text-[13px] text-[#666]">Each question gets 10 seconds, then moves on by itself.</p>
        <Stepper label="Winning tables" value={f.winners} set={(n) => setF({ ...f, winners: n })} min={1} max={3} />
        <label htmlFor="q-prize" className="block mt-2 text-[13px] font-semibold">Prize for the winning table</label>
        <input id="q-prize" value={f.prize} onChange={(e) => setF({ ...f, prize: e.target.value })} placeholder="Free dessert for the table" className={inputCls} />
      </Card>
      <button disabled={busy || !f.topics.length} onClick={() => write()} className="rs-btn glass-brand w-full mt-5 text-[16px] flex items-center justify-center gap-2">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? 'Writing questions…' : 'Write the questions'}</button>
    </div>
  );

  // ---------- draft preview ----------
  if (draft) {
    const swap = async (i: number) => {
      setSwapIdx(i);
      const skip = new Set(draft.questions.map((q) => q.key || q.q.toLowerCase()));
      const one = await qz.generate({ topics: draft.topics, difficulty: draft.difficulty, count: 1 }, skip);
      if (one[0]) await qz.saveDraft(draft.id, { questions: draft.questions.map((q, j) => (j === i ? one[0] : q)) });
      setSwapIdx(null);
    };
    return (
      <div>
        <Back back={back} />
        <h2 className="text-[22px] font-bold tracking-tight mt-1">Check your questions</h2>
        <p className="text-[14px] text-[#555] mt-1">{draft.questions.length} questions · {topicLabel(draft.topics)} · {draft.difficulty}. Change anything you like, then open the lobby.</p>
        {qz.aiUsed === false && <p className="mt-3 rounded-2xl bg-[#FFF3D6] text-[#6b4a00] text-[13px] px-4 py-2.5">These came from Menuz’s built-in questions. AI-written questions switch on once Menuz connects the AI.</p>}
        {errBox}
        <ul className="mt-4 space-y-3">{draft.questions.map((q, i) => <QuestionCard key={i + q.q} n={i + 1} q={q} busy={swapIdx === i} onEdit={() => setEditIdx(i)} onSwap={() => swap(i)} />)}</ul>
        <Card title="Prize">
          <label htmlFor="d-prize" className="text-[13px] font-semibold">Prize for the winning table</label>
          <input id="d-prize" defaultValue={draft.prize} onBlur={(e) => e.target.value !== draft.prize && qz.saveDraft(draft.id, { prize: e.target.value })} placeholder="Free dessert for the table" className={inputCls} />
          <Stepper label="Winning tables" value={draft.winners_count} set={(n) => qz.saveDraft(draft.id, { winners_count: n })} min={1} max={3} />
        </Card>
        <button disabled={busy} onClick={async () => { setBusy(true); const qs = await qz.generate({ topics: draft.topics, difficulty: draft.difficulty, count: draft.questions.length }); if (qs.length) await qz.saveDraft(draft.id, { questions: qs }); setBusy(false); }} className="rs-btn glass-strong w-full mt-4 text-[15px] flex items-center justify-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shuffle className="w-4 h-4" />} Write all new questions</button>
        <button onClick={() => qz.openLobby(draft.id)} className="rs-btn glass-brand w-full mt-3 text-[17px]">Open the lobby</button>
        <button onClick={() => qz.deleteDraft(draft.id)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E]">Throw this away</button>
        {editIdx !== null && <EditQ q={draft.questions[editIdx]} onClose={() => setEditIdx(null)} onSave={(nq) => qz.saveDraft(draft.id, { questions: draft.questions.map((q, j) => (j === editIdx ? nq : q)) })} />}
      </div>
    );
  }

  // ---------- home ----------
  const recent = last && last.ended_at && now - new Date(last.ended_at).getTime() < 30 * 60000 ? last : null;
  return (
    <div>
      <Back back={back} />
      <h2 className="text-[22px] font-bold tracking-tight mt-1">Live quiz</h2>
      <p className="text-[14px] text-[#555] mt-1">Run a quiz at your tables. Setting one up takes a few minutes.</p>
      {errBox}
      <div className="mt-4 grid gap-3">
        <button onClick={() => setView('setup')} className="rs-btn glass-brand text-[17px]">Start a quiz</button>
        {last && <button disabled={busy} onClick={() => write(true)} className="rs-btn glass-strong text-[15px] flex items-center justify-center gap-2">{busy && <Loader2 className="w-4 h-4 animate-spin" />}Run again: same setup, new questions</button>}
      </div>
      {recent?.result && <Card title="Just finished"><Results tables={recent.result.tables} prize={recent.prize} onRedeem={redeem(recent)} /></Card>}
      <Card title="History">
        {!ended.length ? <p className="text-[15px] text-[#555]">Past quizzes show up here, with every question and the winners.</p> : (
          <ul className="divide-y divide-black/5">{ended.map((r) => { const w = r.result?.tables.find((t) => t.won); return (
            <li key={r.id}><button onClick={() => { setDetailId(r.id); setView('detail'); }} className="w-full min-h-[60px] py-2 flex items-center gap-3 text-left">
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold">{when(r.started_at || r.created_at)} {topicLabel(r.topics)}</span>
                <span className="block text-[13px] text-[#666] truncate">{w ? `${w.table} won · ${w.players.map((p) => p.name).join(', ')}` : 'No players'} · {r.questions.length} questions</span></span>
              <ChevronLeft className="w-4 h-4 rotate-180 text-[#999] shrink-0" /></button></li>); })}</ul>)}
      </Card>
    </div>
  );
}

function Back({ back }: { back: () => void }) {
  return <button onClick={back} className="-ml-2 min-h-[44px] px-2 flex items-center gap-1 text-[15px] font-semibold text-[#B33A12]"><ChevronLeft className="w-5 h-5" /> Play & rewards</button>;
}
