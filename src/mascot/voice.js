// =====================================================================================================
// 🎙️ Voice assistant: push-to-talk with Mini Pushkar.
//   Hold ⌘ Command (or fn, where the browser reports it — or the mic button) while you speak, let go to send.
//   Your speech → /api/stt (Gnani Prisma) → his chat brain (/api/chat) → /api/tts (Gnani Timbre) → he talks.
// On first visit he asks before touching the mic; the "Allow" click also unlocks sound (browsers require a
// click before a site may play audio), then he introduces himself out loud.
// =====================================================================================================
import { gsap } from 'gsap';

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const TOUCH = matchMedia('(pointer: coarse)').matches;
const INTRO = TOUCH
  ? 'Hi! I\'m Pushkar\'s assistant. To talk to me, hold the mic button while you speak, and let go when you\'re done. Ask me anything about his work!'
  : 'Hi! I\'m Pushkar\'s assistant. To talk to me, hold the Command key, or the mic button, while you speak, and let go when you\'re done. Ask me anything about his work!';
const WORKLET = `class MpRec extends AudioWorkletProcessor { process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; } } registerProcessor('mp-rec', MpRec);`;

export function createVoice({ brain, sound, say, openChat, ask, ui }) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const supported = !!(navigator.mediaDevices?.getUserMedia && AC && window.AudioWorkletNode);
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const keyLabel = isMac ? '⌘' : 'Ctrl';

  // ------------------------------------------------------------------ UI: consent card + push-to-talk pill
  const card = document.createElement('div'); card.className = 'voice-card'; card.hidden = true;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Turn on the voice assistant');
  card.innerHTML = `<p><b>🎙️ Talk to me?</b> I'm Pushkar's assistant. Allow your mic and I'll answer you out loud.</p>
    <div><button type="button" class="btn btn--red" data-yes>Allow mic &amp; sound</button><button type="button" class="voice-card__no" data-no>Not now</button></div>`;
  const pill = document.createElement('div'); pill.className = 'talk'; pill.hidden = true;
  pill.innerHTML = `<button type="button" class="talk__btn" aria-label="Hold to talk to Mini Pushkar"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    <span class="talk__hint">Hold <kbd>${keyLabel}</kbd> to talk</span><i class="talk__meter" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></i>`;
  document.body.append(card, pill);
  const hint = pill.querySelector('.talk__hint'), bars = [...pill.querySelectorAll('.talk__meter b')], micBtn = pill.querySelector('.talk__btn');

  let enabled = false;
  const st = { recording: false, starting: false, stopWanted: false, chunks: [], rate: 48000, level: 0, t0: 0, ctx: null, stream: null, node: null, src: null, audio: null, talkTimer: null, busy: false };

  // ------------------------------------------------------------------ consent
  async function offer({ force = false } = {}) {
    if (!supported) return;
    const choice = store.get('mp-voice-consent');
    if (choice === 'granted' && !force) {
      // remembered: only re-check that the browser still allows the mic
      const perm = await navigator.permissions?.query({ name: 'microphone' }).catch(() => null);
      if (!perm || perm.state !== 'denied') enable(); else store.set('mp-voice-consent', '');
      return;
    }
    if (choice === 'no' && !force) { showPillOff(); return; }
    card.hidden = false;
    gsap.fromTo(card, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.8)' });
    say('Psst — I can *talk* too. 🎙️', { temp: true, ms: 2600 });
  }
  card.querySelector('[data-yes]').addEventListener('click', async () => {
    hideCard();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });       // the browser's own permission prompt
      s.getTracks().forEach((t) => t.stop());
      store.set('mp-voice-consent', 'granted'); enable();
      brain.play('wave', -1);
      say(TOUCH ? 'Hi! I\'m *Pushkar\'s assistant*. Hold the 🎙 button while you talk, let go when you\'re done.' : `Hi! I'm *Pushkar's assistant*. Hold *${keyLabel}* (or the 🎙 button) while you talk, let go when you're done.`, { temp: true, ms: 9000 });
      speakOut(INTRO);
    } catch {
      store.set('mp-voice-consent', 'no'); showPillOff();
      say('No mic, no problem — you can still *type* to me. 💬', { temp: true, ms: 3000 });
    }
  });
  card.querySelector('[data-no]').addEventListener('click', () => { hideCard(); store.set('mp-voice-consent', 'no'); showPillOff(); });
  function hideCard() { gsap.to(card, { y: 20, opacity: 0, duration: 0.2, onComplete: () => { card.hidden = true; } }); }

  function enable() { enabled = true; pill.hidden = false; pill.classList.remove('is-off'); hint.innerHTML = `Hold <kbd>${keyLabel}</kbd> to talk`; }
  function showPillOff() { enabled = false; pill.hidden = false; pill.classList.add('is-off'); hint.textContent = 'Talk to me'; }

  // ------------------------------------------------------------------ recording (16 kHz mono WAV)
  async function start() {
    if (!enabled || st.recording || st.starting) return;
    stopTalking();
    st.starting = true; st.stopWanted = false; st.chunks = [];
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      st.ctx ||= new AC();
      if (st.ctx.state === 'suspended') await st.ctx.resume();
      if (!st.ctx.__mpRec) { await st.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))); st.ctx.__mpRec = true; }
    } catch (err) {
      st.starting = false; cleanup();
      say('I can\'t hear you — the mic is blocked. You can allow it in the address bar. 🎙️', { temp: true, ms: 3500 });
      return;
    }
    st.rate = st.ctx.sampleRate;
    st.src = st.ctx.createMediaStreamSource(st.stream);
    st.node = new AudioWorkletNode(st.ctx, 'mp-rec');
    st.node.port.onmessage = (e) => { st.chunks.push(e.data); let s = 0; for (const v of e.data) s += v * v; st.level = Math.min(1, Math.sqrt(s / e.data.length) * 6); };
    st.src.connect(st.node); st.node.connect(st.ctx.destination);           // the worklet writes no output: silent
    st.starting = false; st.recording = true; st.t0 = performance.now();
    pill.classList.add('is-rec'); hint.textContent = 'Listening… let go to send';
    ui.listening(true); sound.pop();
    meterLoop();
    if (st.stopWanted) stop(true);
    st.maxTimer = setTimeout(() => stop(true), 25000);
  }

  function stop(send = true) {
    if (st.starting) { st.stopWanted = true; if (!send) st.cancel = true; return; }
    if (!st.recording) return;
    st.recording = false; clearTimeout(st.maxTimer);
    pill.classList.remove('is-rec'); hint.innerHTML = `Hold <kbd>${keyLabel}</kbd> to talk`; bars.forEach((b) => { b.style.transform = ''; });
    const secs = (performance.now() - st.t0) / 1000, chunks = st.chunks; cleanup();
    ui.listening(false);
    if (!send || st.cancel) { st.cancel = false; return; }
    if (secs < 0.45) { say(`Keep holding *${keyLabel}* while you talk, then let go. 🙂`, { temp: true, ms: 2600 }); return; }
    process(encodeWav(chunks, st.rate));
  }

  function cleanup() {
    try { st.src?.disconnect(); st.node?.disconnect(); } catch { /* */ }
    st.stream?.getTracks().forEach((t) => t.stop());
    st.src = st.node = st.stream = null;
  }

  function meterLoop() {
    if (!st.recording) return;
    bars.forEach((b, i) => { b.style.transform = `scaleY(${0.25 + st.level * (0.6 + Math.sin(performance.now() / 90 + i * 1.7) * 0.4)})`; });
    requestAnimationFrame(meterLoop);
  }

  // Float32 chunks at `rate` → 16 kHz 16-bit mono WAV
  function encodeWav(chunks, rate) {
    const len = chunks.reduce((n, c) => n + c.length, 0), src = new Float32Array(len); let o = 0;
    for (const c of chunks) { src.set(c, o); o += c.length; }
    const ratio = rate / 16000, n = Math.floor(len / ratio), pcm = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * ratio), b = Math.min(len, Math.floor((i + 1) * ratio)); let s = 0;
      for (let j = a; j < b; j++) s += src[j];
      const v = Math.max(-1, Math.min(1, s / Math.max(1, b - a))); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const buf = new ArrayBuffer(44 + pcm.byteLength), dv = new DataView(buf), w = (p, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(p + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.byteLength, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, pcm.byteLength, true);
    new Int16Array(buf, 44).set(pcm);
    return new Blob([buf], { type: 'audio/wav' });
  }

  // ------------------------------------------------------------------ speech → text → answer → speech
  async function process(wav) {
    if (st.busy) return; st.busy = true;
    openChat({ quiet: true }); ui.heard('…'); brain.thinking(true);
    let text = '';
    try {
      const r = await fetch('/api/stt', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav });
      const j = await r.json();
      if (j.offline) throw new Error(j.reason || 'offline');
      text = (j.text || '').trim();
    } catch {
      brain.thinking(false); st.busy = false;
      ui.reply('My ears aren\'t working right now — *type* to me instead? 💬');
      return;
    }
    brain.thinking(false);
    if (!text) { st.busy = false; ui.reply('I didn\'t catch that — hold the key and try again? 🎙️'); return; }
    const answer = await ask(text, { voice: true });
    st.busy = false;
    if (answer) speakOut(answer);
  }

  // speak with Gnani's voice; fall back to the browser's built-in voice
  async function speakOut(text) {
    stopTalking();
    if (sound.muted) return;
    try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!(r.headers.get('content-type') || '').startsWith('audio/')) throw new Error('offline');
      const url = URL.createObjectURL(await r.blob()), audio = new Audio(url);
      st.audio = audio;
      audio.onended = audio.onpause = () => { clearInterval(st.talkTimer); URL.revokeObjectURL(url); };
      await audio.play();
      st.talkTimer = setInterval(() => brain.say(260), 200);                // his mouth moves while the voice plays
    } catch {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text.replace(/\*/g, ''));
      u.pitch = 1.3; u.rate = 1.05; u.onboundary = () => brain.say(260);
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
  }
  function stopTalking() { clearInterval(st.talkTimer); if (st.audio) { st.audio.pause(); st.audio = null; } window.speechSynthesis?.cancel(); }

  // ------------------------------------------------------------------ push-to-talk: hold ⌘ (or fn / Ctrl), or the mic button
  const PTT = isMac ? ['Meta', 'Fn'] : ['Control', 'Fn'];
  let held = false, shortcut = false, holdTimer = null;
  addEventListener('keydown', (e) => {
    if (PTT.includes(e.key)) {
      if (e.repeat || !enabled) return;
      held = true; shortcut = false;
      // a short wait, so ⌘C / ⌘V and friends never start a recording
      holdTimer = setTimeout(() => { if (held && !shortcut) start(); }, e.key === 'Fn' ? 0 : 230);
      return;
    }
    if (held) { shortcut = true; clearTimeout(holdTimer); if (st.recording || st.starting) stop(false); }
    if (e.key === 'Escape' && (st.recording || st.starting)) stop(false);
  });
  addEventListener('keyup', (e) => {
    if (!PTT.includes(e.key)) return;
    held = false; clearTimeout(holdTimer);
    if (st.recording || st.starting) stop(!shortcut);
  });
  addEventListener('blur', () => { held = false; clearTimeout(holdTimer); if (st.recording || st.starting) stop(false); });

  micBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!enabled) { offer({ force: true }); return; }
    micBtn.setPointerCapture(e.pointerId); start();
  });
  const release = () => { if (st.recording || st.starting) stop(true); };
  micBtn.addEventListener('pointerup', release); micBtn.addEventListener('pointercancel', release);
  micBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  return { offer, start, stop, speakOut, get enabled() { return enabled; }, get recording() { return st.recording; } };
}
