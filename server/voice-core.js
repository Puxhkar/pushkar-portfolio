// =====================================================================================================
// Voice assistant endpoints (shared by Vercel functions api/stt.js + api/tts.js and the Vite dev server).
//   POST /api/stt  body: WAV (16 kHz mono, ≤ 25 s)   → { text, lang }   |  { offline: true }
//   POST /api/tts  body: { text } (≤ 600 chars)       → audio/wav        |  { offline: true } (JSON)
// "offline" answers come back as 200 + JSON so the page quietly falls back to the browser's own voice.
// =====================================================================================================
import { hasGnani, transcribe, speak } from './gnani.js';

const MAX_WAV = 16000 * 2 * 26 + 44;        // ~25 s of 16 kHz mono 16-bit
const MAX_TEXT = 600;
const LIMITS = { stt: { minute: 8, day: 80 }, tts: { minute: 10, day: 100 } };

const hits = new Map(); let day = '';
function allow(ip, kind) {
  const now = Date.now(), today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; hits.clear(); }
  const k = `${kind}:${ip}`, v = hits.get(k) || { recent: [], total: 0 };
  v.recent = v.recent.filter((t) => now - t < 60_000);
  if (v.recent.length >= LIMITS[kind].minute || v.total >= LIMITS[kind].day) return false;
  v.recent.push(now); v.total++; hits.set(k, v);
  return true;
}

const json = (res, obj, status = 200) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(obj)); };

async function readBody(req, max) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) return null; chunks.push(c); }
  return Buffer.concat(chunks);
}

export async function handleStt(req, res, ip) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  if (!hasGnani()) return json(res, { offline: true, reason: 'GNANI_API_KEY is not set' });
  if (!allow(ip, 'stt')) return json(res, { offline: true, reason: 'rate_limited' });
  const wav = await readBody(req, MAX_WAV);
  if (!wav || wav.length < 44 + 3200 || wav.toString('ascii', 0, 4) !== 'RIFF') return json(res, { offline: true, reason: 'bad_audio' });
  try { json(res, await transcribe(wav)); }
  catch (err) { console.error('stt:', err.message); json(res, { offline: true, reason: 'stt_failed' }); }
}

export async function handleTts(req, res, ip) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
  if (!hasGnani()) return json(res, { offline: true, reason: 'GNANI_API_KEY is not set' });
  if (!allow(ip, 'tts')) return json(res, { offline: true, reason: 'rate_limited' });
  let body = req.body;
  if (!body || typeof body !== 'object' || Buffer.isBuffer(body)) { try { body = JSON.parse((await readBody(req, 8000))?.toString() || '{}'); } catch { body = {}; } }
  const text = String(body.text || '').replace(/\*/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  if (!text) return json(res, { offline: true, reason: 'empty' });
  try {
    const wav = await speak(text);
    res.statusCode = 200; res.setHeader('content-type', 'audio/wav'); res.setHeader('cache-control', 'no-store'); res.end(wav);
  } catch (err) { console.error('tts:', err.message); json(res, { offline: true, reason: 'tts_failed' }); }
}
