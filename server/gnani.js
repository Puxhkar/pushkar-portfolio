// =====================================================================================================
// Gnani (vachana.ai) speech APIs, used by the voice assistant:
//   • STT  — Prisma v3:  POST https://api.vachana.ai/stt/v3            (multipart WAV → transcript)
//   • TTS  — Timbre v3:  POST https://api.vachana.ai/api/v1/tts/inference (JSON text → raw PCM)
// The key (GNANI_API_KEY) stays on the server. The key allows ONE active request at a time, so calls
// from this instance are queued, and a 429 "busy" from another instance is retried with backoff.
// =====================================================================================================

const STT_URL = 'https://api.vachana.ai/stt/v3';
const TTS_URL = 'https://api.vachana.ai/api/v1/tts/inference';
export const TTS_RATE = 22050;
const VOICE = process.env.GNANI_TTS_VOICE || 'Devansh';      // male voice for Pushkar (others: Yashraj, Shubham, Avinash…)

export const hasGnani = () => !!process.env.GNANI_API_KEY;
const key = () => process.env.GNANI_API_KEY;

// one request at a time from this server instance
let chain = Promise.resolve();
const queued = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(doFetch) {
  let res;
  for (const wait of [0, 700, 1500, 3000, 5000]) {
    if (wait) await sleep(wait);
    res = await doFetch();
    if (res.status !== 429) return res;
  }
  return res;
}

export function wavFromPcm16(pcm, sampleRate) {
  const n = pcm.length - (pcm.length % 2), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, pcm.subarray(0, n)]);
}

/** WAV bytes → { text, lang } */
export function transcribe(wav, languages = 'en-IN,hi-IN') {
  return queued(async () => {
    const res = await withRetry(() => {
      const fd = new FormData();
      fd.append('model', 'prisma-v3.0'); fd.append('language_code', languages); fd.append('format', 'transcribe');
      fd.append('audio_file', new Blob([wav], { type: 'audio/wav' }), 'clip.wav');
      return fetch(STT_URL, { method: 'POST', headers: { 'X-API-Key-ID': key() }, body: fd, signal: AbortSignal.timeout(25000) });
    });
    if (!res.ok) throw new Error(`gnani stt ${res.status}`);
    const j = await res.json();
    return { text: (j.transcript || '').trim(), lang: (j.detected_language_code || '').split('-')[0] || null };
  });
}

/** text → WAV bytes (mono, 16-bit) */
export function speak(text) {
  return queued(async () => {
    const res = await withRetry(() => fetch(TTS_URL, {
      method: 'POST', headers: { 'X-API-Key-ID': key(), 'content-type': 'application/json' }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ text, voice: VOICE, model: 'timbre-v3.0', language: 'auto',
        audio_config: { sample_rate: TTS_RATE, num_channels: 1, sample_width: 2, encoding: 'pcm_s16le', container: 'raw' } }),
    }));
    if (!res.ok) throw new Error(`gnani tts ${res.status}`);
    return wavFromPcm16(Buffer.from(await res.arrayBuffer()), TTS_RATE);
  });
}
