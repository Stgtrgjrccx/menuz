/** Talks to any provider with an OpenAI-style chat endpoint. Changing provider is a settings change. */
let day = '';
let used = 0;

async function askOne(model, messages, signal) {
  const { SARA_LLM_URL, SARA_LLM_KEY, SARA_LLM_EFFORT, SARA_DAILY_LIMIT } = process.env;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (++used > (Number(SARA_DAILY_LIMIT) || 200)) throw new Error('Daily limit reached');
  const res = await fetch(`${SARA_LLM_URL.trim().replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SARA_LLM_KEY.replace(/\s+/g, '')}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.8,
      max_tokens: 2000,
      response_format: { type: 'json_object' },
      ...(SARA_LLM_EFFORT ? { reasoning_effort: SARA_LLM_EFFORT } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Language model answered ${res.status}`);
  return (await res.json()).choices?.[0]?.message?.content ?? '';
}

/**
 * SARA_LLM_MODEL may list several, best first. A request sometimes gets stuck, so nobody waits in line:
 * with no answer after waitMs the first model is asked again and the next one with it. The first answer wins.
 * If a model says no (busy, over its limit), the next one is asked at once.
 */
export async function callModel(messages, { signal, waitMs = 1500 } = {}) {
  const { SARA_LLM_URL, SARA_LLM_KEY, SARA_LLM_MODEL } = process.env;
  if (!SARA_LLM_URL || !SARA_LLM_KEY || !SARA_LLM_MODEL) throw new Error('Sara has no language model set up');
  const [best, ...rest] = SARA_LLM_MODEL.split(',').map((m) => m.trim()).filter(Boolean);
  const stop = new AbortController();
  const giveUp = () => stop.abort();
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const backups = [...rest];
      let running = 0;
      const ask = (model) => {
        running += 1;
        askOne(model, messages, stop.signal).then(resolve, (e) => {
          running -= 1;
          if (stop.signal.aborted) return;
          if (model === best) clearTimeout(timer); // it said no, so asking it again won't help
          if (backups.length) ask(backups.shift()); else if (!running) reject(e);
        });
      };
      stop.signal.addEventListener('abort', () => reject(stop.signal.reason));
      signal?.addEventListener('abort', giveUp);
      if (signal?.aborted) return giveUp();
      timer = setTimeout(() => { ask(best); if (backups.length) ask(backups.shift()); }, waitMs);
      ask(best);
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', giveUp);
    stop.abort(); // the others need not finish
  }
}
