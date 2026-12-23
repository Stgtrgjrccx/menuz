/**
 * Sara's own small server. It answers her chat and nothing else: no orders, no guest data, no database.
 * Run: node sara-server.js   (settings: docs/sara-trial-guide.md)
 */
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { handleChat } from './src/server/sara/chat.js';
import { callModel as realModel } from './src/server/sara/llm.js';

const MAX_BYTES = 32 * 1024;
const PER_MINUTE = 20;
const SITES = (process.env.SARA_ALLOWED_ORIGINS || 'https://menuz.co.in,https://menuz-8bha.onrender.com').split(',').map((s) => s.trim());
const mayAsk = (origin) => SITES.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin || '');
const HOPS = Math.max(1, parseInt(process.env.TRUSTED_PROXY_HOPS || '2', 10) || 2);

// On Render, cf-connecting-ip is the visitor: Cloudflare sets it and refuses requests that try to fake it.
// x-forwarded-for is only for other hosts. Visitors can write anything at its start; the host adds to its end.
function visitor(req) {
  if (req.headers['cf-connecting-ip']) return req.headers['cf-connecting-ip'];
  const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[Math.max(0, parts.length - HOPS)] : req.socket.remoteAddress || 'unknown';
}

export function createSaraServer({ callModel = realModel } = {}) {
  const seen = new Map();
  const withinLimit = (who) => {
    const now = Date.now();
    if (seen.size > 5000) for (const [k, v] of seen) if (now > v.until) seen.delete(k);
    const entry = seen.get(who);
    if (!entry || now > entry.until) return !!seen.set(who, { count: 1, until: now + 60_000 });
    return ++entry.count <= PER_MINUTE;
  };

  return http.createServer((req, res) => {
    const send = (status, json) => {
      if (res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(json ? JSON.stringify(json) : undefined);
    };
    if (mayAsk(req.headers.origin)) res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
    const path = req.url.split('?')[0];
    if (path === '/health') return send(200, { ok: true });
    if (path !== '/api/sara/chat') return send(404, { error: 'Not found' });
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      return send(204);
    }
    if (req.method !== 'POST') return send(405, { error: 'Not allowed' });

    const started = Date.now();
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => { size += chunk.length; if (size <= MAX_BYTES) chunks.push(chunk); });
    req.on('end', async () => {
      if (size > MAX_BYTES) return send(413, { error: 'Too much text' });
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        // Over the limit she uses her own suggestions, not an error.
        const allowed = withinLimit(visitor(req));
        const ask = async (...args) => {
          if (!allowed) throw new Error('Too many messages');
          try { return await callModel(...args); } catch (e) {
            // Only messages we wrote ourselves go in the log, never what a guest typed.
            console.error('[sara] model:', /^(Language model answered \d+|Daily limit reached|Sara has no language model set up)$/.test(e.message) ? e.message : e.name);
            throw e;
          }
        };
        const { status, json } = await handleChat(body, { callModel: ask });
        if (status === 200) console.log(`[sara] ${body.slug} ${body.moment || 'chat'} ${json.source} ${Date.now() - started}ms`);
        send(status, json);
      } catch {
        send(400, { error: 'Bad request' });
      }
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const port = process.env.PORT || 4000;
  createSaraServer().listen(port, () => console.log(`Sara is listening on ${port}`));
}
