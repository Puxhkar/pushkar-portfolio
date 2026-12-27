// =====================================================================================================
// 🎙️ Spidy, the voice assistant (push-to-talk).
//   • On entering, the browser asks for the microphone straight away.
//   • After he lands he checks your speakers: he plays three soft test tones and listens for them with the
//     mic (a web page can't read the system volume, but it can hear whether its own sound comes out).
//     Volume off → he asks you to turn it up and keeps checking; once he can hear himself he introduces himself.
//   • Hold ⌘ Command (Ctrl on Windows, or fn where the browser reports it) or the 🎙 button while you speak.
//   Speech → /api/stt (Gnani Prisma) → his chat brain → /api/tts (Gnani Timbre, male voice) → he talks.
// =====================================================================================================

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TOUCH = matchMedia('(pointer: coarse)').matches;
const INTRO = TOUCH
  ? 'Hi! I\'m Spidy, Pushkar\'s assistant. You can call me Spidy, or Pushkar. To talk to me, hold the mic button while you speak, and let go when you\'re done. Ask me anything about his work!'
  : 'Hi! I\'m Spidy, Pushkar\'s assistant. You can call me Spidy, or Pushkar. To talk to me, hold the Command key, or the mic button, while you speak, and let go when you\'re done. Ask me anything about his work!';
const INTRO_BACK = 'Welcome back! It\'s Spidy. Hold the Command key, or the mic button, whenever you want to talk.';
const WORKLET = `class MpRec extends AudioWorkletProcessor { process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; } } registerProcessor('mp-rec', MpRec);`;

export function createVoice({ brain, sound, say, openChat, ask, ui, micEl }) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const supported = !!(navigator.mediaDevices?.getUserMedia && AC && window.AudioWorkletNode);
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const keyLabel = isMac ? '⌘' : 'Ctrl';
  let enabled = false, introDone = false, headphones = false;
  const st = { recording: false, starting: false, stopWanted: false, chunks: [], rate: 48000, t0: 0, ctx: null, stream: null, node: null, src: null, playing: null, talkTimer: null, busy: false };
  const ctx = () => (st.ctx ||= new AC());

  // ------------------------------------------------------------------ 1) ask for the mic as soon as the page opens
  const permission = !supported ? Promise.resolve(false) : navigator.mediaDevices.getUserMedia({ audio: true })
    .then((s) => { s.getTracks().forEach((t) => t.stop()); enabled = true; store.set('mp-voice-consent', 'granted'); return true; })
    .catch(() => { store.set('mp-voice-consent', 'no'); return false; });

  // ------------------------------------------------------------------ 2) after landing: speaker check, then the intro
  async function ready() {
    if (!(await permission)) return;
    check(0);
  }
  async function check(tries) {
    if (introDone) return;
    if (sound.muted) {
      say('My sound is *off* — tap 🔇 at the bottom-right to unmute me, then I\'ll say hi.', { temp: true, ms: 30000 });
      if (!st.muteHooked) { st.muteHooked = true; sound.onMute((m) => { if (!m) check(0); }); }
      return;
    }
    const r = headphones ? 'on' : await speakersOn();
    if (r === 'on' || r === 'nomic') return intro();
    if (r === 'blocked') {
      // the browser wants one click before a page may make sound
      say('Click anywhere and I\'ll introduce myself 👋', { temp: true, ms: 60000 });
      const go = () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); check(0); };
      addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
      return;
    }
    if (tries === 0) {
      brain.face({ eyes: 'open', mouth: 'wobble', brows: [0.15, 0.15] }, 2000);
      say('🔇 Your volume looks *off* — turn it up and I\'ll introduce myself!', { temp: true, ms: 120000 });
      ui.headphones(true, () => { headphones = true; ui.headphones(false); check(0); });
    }
    if (tries < 72) setTimeout(() => check(tries + 1), 2500);            // keep listening for ~3 minutes
  }
  function intro() {
    if (introDone) return; introDone = true;
    ui.headphones(false);
    const back = +(store.get('mp-visits') || 1) > 1 && store.get('mp-intro-heard') === '1';
    brain.play('wave', -1);
    say(back ? `Welcome back! It's *Spidy*. Hold *${keyLabel}* or 🎙 to talk.`
      : TOUCH ? 'Hi! I\'m *Spidy*, Pushkar\'s assistant — call me *Spidy* or *Pushkar*. Hold 🎙 to talk to me.'
      : `Hi! I'm *Spidy*, Pushkar's assistant — call me *Spidy* or *Pushkar*. Hold *${keyLabel}* or 🎙 to talk to me.`, { temp: true, ms: 12000 });
    speakOut(back ? INTRO_BACK : INTRO);
    store.set('mp-intro-heard', '1');
  }

  // can he hear his own test tones? 'on' | 'off' | 'blocked' (no sound allowed yet) | 'nomic'
  async function speakersOn() {
    const c = ctx();
    if (c.state !== 'running') { try { await c.resume(); } catch { /* */ } await sleep(60); }
    if (c.state !== 'running') return 'blocked';
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch { return 'nomic'; }
    const src = c.createMediaStreamSource(s), an = c.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0; src.connect(an);
    const freqs = [1250, 1875, 2500], hz = c.sampleRate / an.fftSize, db = new Float32Array(an.frequencyBinCount);
    const measure = async (ms) => {
      const best = freqs.map(() => -200), t0 = performance.now();
      while (performance.now() - t0 < ms) {
        an.getFloatFrequencyData(db);
        freqs.forEach((f, i) => { const b = Math.round(f / hz); best[i] = Math.max(best[i], db[b - 1], db[b], db[b + 1]); });
        await sleep(25);
      }
      return best;
    };
    await sleep(120);
    const base = await measure(260);
    freqs.forEach((f, i) => {                                              // "testing, testing": three soft blips
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.04 + i * 0.16;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.setValueAtTime(0.3, t + 0.11); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.16);
    });
    const peak = await measure(700);
    s.getTracks().forEach((t) => t.stop()); src.disconnect();
    const lifted = peak.filter((p, i) => p - base[i] > 12).length;
    return lifted >= 2 ? 'on' : 'off';
  }

  // ------------------------------------------------------------------ recording (16 kHz mono WAV)
  async function start() {
    if (!supported) return;
    if (!enabled) {
      if (!(await permission) && !(await retryPermission())) { say('I can\'t hear you — the mic is blocked. Allow it from the 🔒 in the address bar. 🎙️', { temp: true, ms: 4000 }); return; }
    }
    if (st.recording || st.starting) return;
    stopTalking();
    st.starting = true; st.stopWanted = false; st.cancel = false; st.chunks = [];
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const c = ctx(); if (c.state === 'suspended') await c.resume();
      if (!c.__mpRec) { await c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))); c.__mpRec = true; }
    } catch {
      st.starting = false; cleanup();
      say('I can\'t hear you — the mic is blocked. Allow it from the 🔒 in the address bar. 🎙️', { temp: true, ms: 4000 });
      return;
    }
    const c = ctx(); st.rate = c.sampleRate;
    st.src = c.createMediaStreamSource(st.stream);
    st.node = new AudioWorkletNode(c, 'mp-rec');
    st.node.port.onmessage = (e) => { st.chunks.push(e.data); let s = 0; for (const v of e.data) s += v * v; ui.level(Math.min(1, Math.sqrt(s / e.data.length) * 6)); };
    st.src.connect(st.node); st.node.connect(c.destination);               // the worklet writes no output: silent
    st.starting = false; st.recording = true; st.t0 = performance.now();
    introDone = true; ui.headphones(false);                                 // talking to him counts as "sound check passed"
    ui.listening(true); sound.pop();
    if (st.stopWanted) stop(!st.cancel);
    st.maxTimer = setTimeout(() => stop(true), 25000);
  }
  function retryPermission() {
    return navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => { s.getTracks().forEach((t) => t.stop()); enabled = true; return true; }).catch(() => false);
  }

  function stop(send = true) {
    if (st.starting) { st.stopWanted = true; if (!send) st.cancel = true; return; }
    if (!st.recording) return;
    st.recording = false; clearTimeout(st.maxTimer);
    const secs = (performance.now() - st.t0) / 1000, chunks = st.chunks; cleanup();
    ui.listening(false);
    if (!send) return;
    if (secs < 0.45) { say(TOUCH ? 'Keep holding 🎙 while you talk, then let go. 🙂' : `Keep holding *${keyLabel}* (or 🎙) while you talk, then let go. 🙂`, { temp: true, ms: 2600 }); return; }
    process(encodeWav(chunks, st.rate));
  }
  function cleanup() {
    try { st.src?.disconnect(); st.node?.disconnect(); } catch { /* */ }
    st.stream?.getTracks().forEach((t) => t.stop());
    st.src = st.node = st.stream = null;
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
    if (!text) { st.busy = false; ui.reply('I didn\'t catch that — hold 🎙 and try again?'); return; }
    const answer = await ask(text, { spoken: true });
    st.busy = false;
    if (answer) speakOut(answer);
  }

  // speak with Gnani's voice through the page's audio context; fall back to the browser's built-in voice
  async function speakOut(text) {
    stopTalking();
    if (sound.muted) return;
    const c = ctx();
    try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!(r.headers.get('content-type') || '').startsWith('audio/')) throw new Error('offline');
      if (c.state !== 'running') await c.resume();
      const buf = await c.decodeAudioData(await r.arrayBuffer());
      const node = c.createBufferSource(); node.buffer = buf; node.connect(c.destination);
      st.playing = node;
      node.onended = () => { clearInterval(st.talkTimer); if (st.playing === node) st.playing = null; };
      node.start();
      st.talkTimer = setInterval(() => brain.say(260), 200);                // his mouth moves while the voice plays
    } catch {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text.replace(/\*/g, ''));
      const v = speechSynthesis.getVoices(); u.voice = v.find((x) => /en-IN/i.test(x.lang) && /male|ravi|rishi/i.test(x.name)) || v.find((x) => /en-IN/i.test(x.lang)) || null;
      u.pitch = 1.1; u.rate = 1.05; u.onboundary = () => brain.say(260);
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
  }
  function stopTalking() { clearInterval(st.talkTimer); try { st.playing?.stop(); } catch { /* */ } st.playing = null; window.speechSynthesis?.cancel(); }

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

  if (micEl) {
    micEl.addEventListener('pointerdown', (e) => { e.preventDefault(); micEl.setPointerCapture(e.pointerId); start(); });
    const release = () => { if (st.recording || st.starting) stop(true); };
    micEl.addEventListener('pointerup', release); micEl.addEventListener('pointercancel', release);
    micEl.addEventListener('contextmenu', (e) => e.preventDefault());
    micEl.hidden = !supported;
  }

  return { ready, start, stop, speakOut, keyLabel, touch: TOUCH, get enabled() { return enabled; }, get recording() { return st.recording; } };
}
