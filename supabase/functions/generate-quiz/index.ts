// Menuz: generate-quiz. Asks Gemini for simple one-line quiz questions. Staff of the restaurant only.
// Secrets (Supabase -> Edge Functions -> Secrets): GEMINI_API_KEY (required), GEMINI_MODEL (optional), GEMINI_GROUNDING ("on" to use Google Search).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };
const out = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: cors });

const TOPIC_TEXT: Record<string, string> = {
  general: 'general knowledge everyone knows',
  sports: 'sports, with a lot of cricket (IPL, India team, world cups) plus football and Olympics',
  geography: 'geography and travel (countries, capitals, famous places, India and the world)',
  movies: 'Bollywood, Hollywood and music (films, actors, songs, singers)',
  food: 'food and drink (Indian and world cuisine, ingredients, dishes)',
};
const LEVEL: Record<string, string> = {
  easy: 'Very easy. A child could answer.',
  medium: 'Medium. Most adults know it.',
  hard: 'Hard. Only a keen fan would know it.',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return out({ error: 'sign in first' }, 401);
    const body = await req.json();
    const slug = String(body.slug || '');
    const { data: staff } = await sb.rpc('is_staff', { rid: slug });
    if (!staff) return out({ error: 'not staff' }, 403);

    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return out({ error: 'no key' }, 200);
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
    const grounding = (Deno.env.get('GEMINI_GROUNDING') || '').toLowerCase() === 'on';

    const topics: string[] = (Array.isArray(body.topics) ? body.topics : []).filter((t: string) => TOPIC_TEXT[t]);
    if (!topics.length) return out({ questions: [] });
    const count = Math.min(Math.max(parseInt(body.count) || 10, 1), 30);
    const level = LEVEL[body.difficulty] ? body.difficulty : 'easy';
    const exclude: string[] = (Array.isArray(body.exclude) ? body.exclude : []).slice(0, 300).map((s: unknown) => String(s).slice(0, 120));

    const prompt = `Write ${count} multiple-choice quiz questions for diners at a restaurant in Pune, India.
Topics (spread the questions evenly across them): ${topics.map((t) => `${t} = ${TOPIC_TEXT[t]}`).join('; ')}.
Difficulty: ${LEVEL[level]}
Rules:
- Each question is ONE short, simple line in plain English, under 15 words.
- Exactly 4 short answer options. Exactly one is correct. Put the correct option at a random position.
- Facts must be true and not disputed. Prefer fresh, current things people talk about${grounding ? ' (use search to check recent facts)' : ''}, but only when you are sure.
- No questions that need a picture. No trick questions.
- Do not repeat or closely paraphrase any of these already used questions: ${exclude.length ? exclude.join(' | ') : 'none'}.
Reply with ONLY a JSON array, no other text: [{"q":"...","options":["a","b","c","d"],"correct":0,"topic":"general"}] where correct is the index 0-3 and topic is one of: ${topics.join(', ')}.`;

    const payload: Record<string, unknown> = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.9 } };
    if (grounding) payload.tools = [{ google_search: {} }];
    else (payload.generationConfig as Record<string, unknown>).responseMimeType = 'application/json';

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(payload),
    });
    if (!r.ok) return out({ error: `gemini ${r.status}` });
    const j = await r.json();
    let text: string = (j?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
    text = text.replace(/```json|```/g, '').trim();
    const s = text.indexOf('['), e = text.lastIndexOf(']');
    const arr = JSON.parse(text.slice(s, e + 1));
    const questions = arr.filter((q: any) => q && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4)
      .map((q: any) => ({ q: q.q.trim(), options: q.options.map((o: unknown) => String(o).trim()), correct: q.correct, topic: topics.includes(q.topic) ? q.topic : topics[0] }));
    return out({ questions });
  } catch (err) {
    return out({ error: String(err) });
  }
});
