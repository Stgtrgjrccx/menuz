import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { TABLE_TRIVIA_BY_DIFFICULTY, TriviaDifficulty } from './triviaData';

/** Live trivia hosted by the restaurant. The restaurant picks the difficulty when it publishes the game; diners cannot change it. */
export const TriviaGame: React.FC<{ difficulty?: TriviaDifficulty }> = ({ difficulty = 'medium' }) => {
  const qs = TABLE_TRIVIA_BY_DIFFICULTY[difficulty];
  const seats = ['You', 'Seat 2', 'Seat 3'];
  const [i, setI] = useState(0);
  const [score, setScore] = useState([0, 0, 0]);
  const [turn, setTurn] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const done = i >= qs.length;
  const q = qs[i];

  const answer = (k: number) => {
    if (pick !== null) return;
    setPick(k);
    if (k === q.correct) { setScore((s) => s.map((v, idx) => (idx === turn ? v + 10 + streak * 2 : v))); setStreak((v) => v + 1); } else setStreak(0);
  };
  const next = () => { setPick(null); setI((v) => v + 1); setTurn((t) => (t + 1) % seats.length); };

  if (done) {
    const best = Math.max(...score); const winners = seats.filter((_, k) => score[k] === best);
    return (
      <div className="glass-strong rounded-[28px] p-6 text-center">
        <p style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 36 }}>{winners.join(' & ').toUpperCase()} WON</p>
        <div className="mt-4 space-y-2">{seats.map((s, k) => <div key={s} className="flex justify-between text-[16px]"><span>{s}</span><span className="font-semibold">{score[k]} pts</span></div>)}</div>
        <button type="button" onClick={() => { setI(0); setScore([0, 0, 0]); setTurn(0); setPick(null); setStreak(0); }} className="mt-5 w-full h-12 rounded-2xl text-white font-semibold cursor-pointer" style={{ background: '#F4511E' }}>Play again</button>
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {seats.map((s, k) => (
          <div key={s} className={`${k === turn ? 'glass-dark' : 'glass'} rounded-[18px] py-2.5 text-center`}>
            <p className="text-[12px] opacity-80">{k === turn ? 'Your turn' : s}</p>
            <p className="text-[18px] font-semibold">{score[k]}</p>
          </div>
        ))}
      </div>
      <div className="glass-strong rounded-[24px] p-5">
        <p className="text-[12px] font-semibold tracking-[0.12em]" style={{ color: '#F4511E' }}>QUESTION {i + 1} OF {qs.length}</p>
        <p className="mt-2 text-[20px] font-semibold leading-snug">{q.question}</p>
        <div className="mt-4 space-y-2.5">
          {q.options.map((o, k) => {
            const right = pick !== null && k === q.correct; const wrong = pick === k && k !== q.correct;
            return (
              <button key={k} type="button" onClick={() => answer(k)} disabled={pick !== null} className="w-full min-h-[52px] rounded-2xl px-4 py-2.5 text-left text-[16px] font-medium flex items-center justify-between gap-3 border-2 cursor-pointer disabled:cursor-default"
                style={{ background: right ? '#E6F1EA' : wrong ? '#FBE3DD' : '#fff', borderColor: right ? '#2F7A4F' : wrong ? '#C23A1C' : 'rgba(20,20,20,.1)' }}>
                <span>{o}</span>{right && <Check className="w-5 h-5 shrink-0" style={{ color: '#2F7A4F' }} />}{wrong && <X className="w-5 h-5 shrink-0" style={{ color: '#C23A1C' }} />}
              </button>
            );
          })}
        </div>
        {pick !== null && (
          <div className="mt-4">
            <p className="text-[14px]" style={{ color: '#6E6E6E' }}>{q.fact}</p>
            <button type="button" onClick={next} className="mt-3 w-full h-12 rounded-2xl text-white font-semibold cursor-pointer" style={{ background: '#2D4A3E' }}>{i + 1 === qs.length ? 'See results' : 'Next question'}</button>
          </div>
        )}
      </div>
    </div>
  );
};
