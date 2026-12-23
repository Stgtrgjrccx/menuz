/** Talks to any provider with an OpenAI-style chat endpoint. Changing provider is a settings change. */
let day = '';
let used = 0;

export async function callModel(messages, { signal } = {}) {
  const { SARA_LLM_URL, SARA_LLM_KEY, SARA_LLM_MODEL, SARA_LLM_EFFORT, SARA_DAILY_LIMIT } = process.env;
  if (!SARA_LLM_URL || !SARA_LLM_KEY || !SARA_LLM_MODEL) throw new Error('Sara has no language model set up');
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (++used > (Number(SARA_DAILY_LIMIT) || 200)) throw new Error('Daily limit reached');

  const res = await fetch(`${SARA_LLM_URL.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SARA_LLM_KEY}` },
    body: JSON.stringify({
      model: SARA_LLM_MODEL,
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
