import { useCallback, useEffect, useRef, useState } from 'react';
import { sb } from './server';
import { QuizQ, Level, bankQuestions, usedKey } from './quizBank';

export interface ResultTable { rank: number; table_id: string; table: string; avg: number; players: { name: string; points: number }[]; code: string; won: boolean; redeemed: boolean }
export interface Round { id: string; status: 'draft' | 'lobby' | 'live' | 'ended' | 'cancelled'; topics: string[]; difficulty: Level; seconds_per_q: number; questions: QuizQ[]; prize: string; winners_count: number; lobby_opened_at: string | null; started_at: string | null; ended_at: string | null; result: { tables: ResultTable[] } | null; created_at: string }
export interface Player { player_id: string; table_label: string; name: string }

export interface QuizOpts { topics: string[]; difficulty: Level; count: number }

export function useQuiz(slug: string) {
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState('');
  const [aiUsed, setAiUsed] = useState<null | boolean>(null);
  const roundsRef = useRef<Round[] | null>(null);
  roundsRef.current = rounds;

  const load = useCallback(async () => {
    const { data, error: e } = await sb.from('trivia_rounds').select('*').eq('restaurant_id', slug).order('created_at', { ascending: false }).limit(60);
    if (e) { setError(/trivia_rounds|schema cache|relation/i.test(e.message) ? 'setup' : e.message); setRounds([]); return; }
    setError(''); setRounds((data || []) as Round[]);
  }, [slug]);

  const active = rounds?.find((r) => r.status === 'lobby' || r.status === 'live') || null;

  useEffect(() => {
    load();
    const ch = sb.channel(`quiz-${slug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trivia_rounds', filter: `restaurant_id=eq.${slug}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trivia_players' }, () => loadPlayers())
      .subscribe();
    return () => { sb.removeChannel(ch); };
    // eslint-disable-next-line
  }, [slug]);

  const loadPlayers = useCallback(async () => {
    const a = roundsRef.current?.find((r) => r.status === 'lobby' || r.status === 'live');
    if (!a) { setPlayers([]); return; }
    const { data } = await sb.from('trivia_players').select('player_id, table_label, name').eq('round_id', a.id);
    setPlayers((data || []) as Player[]);
  }, []);

  // while a round is open: poll (this also lets the server close a finished round)
  useEffect(() => {
    if (!active) { setPlayers([]); return; }
    loadPlayers();
    const t = window.setInterval(async () => { await sb.rpc('trivia_state', { p_round: active.id }); load(); loadPlayers(); }, 2000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line
  }, [active?.id, active?.status]);

  const usedKeys = async (): Promise<Set<string>> => {
    const since = new Date(); since.setDate(since.getDate() - 1);
    const { data } = await sb.from('trivia_used_questions').select('hash').eq('restaurant_id', slug).gte('used_on', since.toISOString().slice(0, 10));
    return new Set((data || []).map((r: any) => r.hash as string));
  };

  /** Ask the AI for questions; if it is not set up or fails, use the built-in set. Never repeats a recently used question. */
  const generate = async (o: QuizOpts, skip: Set<string> = new Set()): Promise<QuizQ[]> => {
    const used = await usedKeys();
    skip.forEach((k) => used.add(k));
    try {
      const { data, error: e } = await sb.functions.invoke('generate-quiz', { body: { slug, topics: o.topics, difficulty: o.difficulty, count: o.count, exclude: [...used].slice(0, 300) } });
      if (!e && data?.questions?.length) {
        const ok = (data.questions as QuizQ[]).filter((q) => q.q && Array.isArray(q.options) && q.options.length === 4 && q.correct >= 0 && q.correct < 4 && !used.has(usedKey(q)));
        if (ok.length >= Math.min(o.count, 1)) {
          setAiUsed(true);
          const out: QuizQ[] = ok.slice(0, o.count).map((q) => ({ ...q, key: q.key || q.q.trim().toLowerCase() }));
          if (out.length < o.count) out.push(...bankQuestions(o.topics, o.difficulty, o.count - out.length, new Set([...used, ...out.map(usedKey)])));
          return out;
        }
      }
    } catch { /* fall through to the built-in set */ }
    setAiUsed(false);
    return bankQuestions(o.topics, o.difficulty, o.count, used);
  };

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error: e } = await p; if (e) { setError(e.message); return false; } await load(); return true; };

  return {
    rounds, active, players, error, aiUsed, reload: load, generate,
    createDraft: async (o: QuizOpts & { prize: string; winners: number }, questions: QuizQ[]) => {
      const { data, error: e } = await sb.from('trivia_rounds').insert({ restaurant_id: slug, status: 'draft', topics: o.topics, difficulty: o.difficulty, questions, prize: o.prize, winners_count: o.winners }).select('id').single();
      if (e) { setError(e.message); return null; }
      await load(); return data.id as string;
    },
    saveDraft: (id: string, patch: Partial<Pick<Round, 'questions' | 'prize' | 'winners_count'>>) => run(sb.from('trivia_rounds').update(patch).eq('id', id)),
    deleteDraft: (id: string) => run(sb.from('trivia_rounds').delete().eq('id', id).eq('status', 'draft')),
    openLobby: async (id: string) => { const { data, error: e } = await sb.rpc('trivia_open_lobby', { p_round: id }); if (e || !data?.ok) { setError(e?.message || data?.reason || 'Could not open the lobby'); return false; } await load(); return true; },
    start: async (id: string) => { const { data, error: e } = await sb.rpc('trivia_start', { p_round: id }); if (e || !data?.ok) { setError(e?.message || data?.reason || 'Could not start'); return false; } await load(); return true; },
    cancel: async (id: string) => { await sb.rpc('trivia_cancel', { p_round: id }); await load(); },
    redeem: async (id: string, table: string) => { await sb.rpc('trivia_redeem', { p_round: id, p_table: table }); await load(); },
    clearError: () => setError(''),
  };
}
