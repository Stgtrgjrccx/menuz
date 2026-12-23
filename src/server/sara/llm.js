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

/** SARA_LLM_MODEL may list several, best first: if one is busy or slow, the next one answers. */
export async function callModel(messages, { signal, tryMs = 4500 } = {}) {
  const { SARA_LLM_URL, SARA_LLM_KEY, SARA_LLM_MODEL } = process.env;
  if (!SARA_LLM_URL || !SARA_LLM_KEY || !SARA_LLM_MODEL) throw new Error('Sara has no language model set up');
  let last;
  for (const model of SARA_LLM_MODEL.split(',').map((m) => m.trim()).filter(Boolean)) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), tryMs);
    const giveUp = () => stop.abort();
    signal?.addEventListener('abort', giveUp);
    try {
      return await askOne(model, messages, stop.signal);
    } catch (e) {
      last = e;
      if (signal?.aborted) throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', giveUp);
    }
  }
  throw last;
}
