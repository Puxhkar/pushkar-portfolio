// =====================================================================================================
// The mascot's brain on Google Gemini (free tier). Streams the answer; the free tier is sometimes busy, so it
// tries a few fast models in turn and gives up on one that doesn't start answering within a few seconds.
// The key (GEMINI_API_KEY) stays on the server.
// =====================================================================================================
const MODELS = (process.env.GEMINI_MODELS || 'gemini-flash-lite-latest,gemini-2.5-flash,gemini-flash-latest').split(',').map((m) => m.trim()).filter(Boolean);
const URL = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`;

export const hasGemini = () => !!process.env.GEMINI_API_KEY;

/**
 * Stream an answer. Calls onText(chunk) as text arrives. Returns true if any text was produced,
 * false if every model failed before answering (the caller then falls back).
 */
export async function streamGemini({ system, messages, onText }) {
  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  for (const model of MODELS) {
    const ctrl = new AbortController(), wait = setTimeout(() => ctrl.abort(), 6000);       // no first token in 6 s → next model
    let produced = false;
    try {
      const res = await fetch(URL(model), {
        method: 'POST', signal: ctrl.signal,
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 400, temperature: 0.6 } }),
      });
      if (!res.ok) { console.error(`gemini ${model}: HTTP ${res.status}`); clearTimeout(wait); continue; }
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
          const text = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
          if (text) { if (!produced) { produced = true; clearTimeout(wait); } onText(text); }
        }
      }
      clearTimeout(wait);
      if (produced) return true;
    } catch (err) {
      clearTimeout(wait);
      if (produced) return true;                       // cut off mid-answer: keep what was said
      console.error(`gemini ${model}: ${err.name === 'AbortError' ? 'timed out' : err.message}`);
    }
  }
  return false;
}
