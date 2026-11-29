// =====================================================================================================
// Tiny synthesised sound kit (Web Audio, no files): boop, pop, whoosh, footsteps, typing blips,
// a cheer chime and a little engine. Starts on the first click/tap/key (browser autoplay rules),
// and the mute choice is remembered.
// =====================================================================================================
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };

export function createSound() {
  let ctx = null, master = null, noise = null, engine = null;
  let muted = store.get('mp-muted') === '1';
  const listeners = new Set();

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
    const len = ctx.sampleRate; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  const unlock = () => ensure();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, unlock, { once: true, passive: true });

  const ok = () => ctx && !muted && ctx.state === 'running';
  function tone({ type = 'sine', f0, f1 = f0, dur = 0.12, gain = 0.3, delay = 0 }) {
    if (!ok()) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss({ f0, f1, dur, gain = 0.25, q = 1.2, delay = 0 }) {
    if (!ok()) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  let lastBlip = 0, lastStep = 0;
  const api = {
    boop: () => tone({ f0: 720, f1: 260, dur: 0.16, gain: 0.32 }),
    pet: () => { tone({ f0: 520, f1: 660, dur: 0.12, gain: 0.18 }); tone({ f0: 660, f1: 880, dur: 0.12, gain: 0.14, delay: 0.09 }); },
    pop: () => { tone({ type: 'triangle', f0: 380, f1: 900, dur: 0.09, gain: 0.25 }); },
    unpop: () => { tone({ type: 'triangle', f0: 700, f1: 260, dur: 0.1, gain: 0.18 }); },
    whoosh: (strength = 1) => hiss({ f0: 300, f1: 2600, dur: 0.38, gain: 0.22 * strength, q: 0.9 }),
    thud: () => { tone({ f0: 160, f1: 60, dur: 0.18, gain: 0.4 }); hiss({ f0: 900, f1: 300, dur: 0.12, gain: 0.08 }); },
    step: () => { const t = performance.now(); if (t - lastStep < 140) return; lastStep = t; tone({ type: 'triangle', f0: 190 + Math.random() * 40, f1: 90, dur: 0.07, gain: 0.12 }); },
    blip: () => { const t = performance.now(); if (t - lastBlip < 55) return; lastBlip = t; tone({ type: 'square', f0: 900 + Math.random() * 500, f1: 700, dur: 0.035, gain: 0.035 }); },
    chime: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.22, gain: 0.14, delay: i * 0.07 })),
    send: () => tone({ type: 'triangle', f0: 600, f1: 1200, dur: 0.1, gain: 0.15 }),
    // ☕ coffee: a long slurp + "ahh", a splash with drips, a pour, and his "oops, sorry!"
    slurp() {
      if (!ok()) return;
      const t = ctx.currentTime, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      src.buffer = noise; bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1300, t + 0.55);
      g.gain.value = 0; lfo.frequency.value = 19; lg.gain.value = 0.11; lfo.connect(lg).connect(g.gain);
      const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.06); env.gain.setValueAtTime(1, t + 0.45); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      src.connect(bp).connect(g).connect(env).connect(master); src.start(t); src.stop(t + 0.65); lfo.start(t); lfo.stop(t + 0.65);
      tone({ type: 'sine', f0: 330, f1: 220, dur: 0.38, gain: 0.08, delay: 0.72 });               // "ahh"
    },
    splash(size = 1) {
      hiss({ f0: 2400, f1: 500, dur: 0.16 + size * 0.06, gain: 0.16 * size, q: 0.7 });
      for (let i = 0; i < 3; i++) tone({ type: 'sine', f0: 1300 + Math.random() * 900, f1: 1900 + Math.random() * 700, dur: 0.05, gain: 0.05, delay: 0.06 + i * 0.07 + Math.random() * 0.05 });
    },
    pour() { for (let i = 0; i < 6; i++) tone({ type: 'sine', f0: 220 + i * 55, f1: 300 + i * 60, dur: 0.07, gain: 0.12, delay: i * 0.09 }); },
    sorry() {
      if (!ok()) return;
      // his own little voice; falls back to a synth "uh-oh" where speech isn't available
      if ('speechSynthesis' in window && speechSynthesis.getVoices().length) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(['Oops, sorry!', 'Sorry, sorry!', 'Oh no, sorry!'][Math.floor(Math.random() * 3)]);
        const v = speechSynthesis.getVoices(); u.voice = v.find((x) => /en-IN/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)) || null;
        u.pitch = 1.6; u.rate = 1.15; u.volume = 0.9; speechSynthesis.speak(u);
      } else { tone({ type: 'triangle', f0: 560, f1: 540, dur: 0.13, gain: 0.2 }); tone({ type: 'triangle', f0: 420, f1: 380, dur: 0.22, gain: 0.2, delay: 0.16 }); }
    },
    // 👋 slap: a sharp crack + a meaty thud; ouch: his little voice (not every time)
    slap(power = 1) {
      if (!ok()) return;
      const t = ctx.currentTime, src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * power, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      src.connect(hp).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + 0.12);
      tone({ type: 'sine', f0: 190, f1: 55, dur: 0.16, gain: 0.45 * power });
      tone({ type: 'square', f0: 2600, f1: 1200, dur: 0.025, gain: 0.06 });
    },
    ouch() {
      if (!ok()) return;
      const lines = ['Ow!', 'Ouch!', 'Hey!', 'Not the face!', 'Okay, okay!', 'Ow, my coffee!'];
      if ('speechSynthesis' in window && speechSynthesis.getVoices().length) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(lines[Math.floor(Math.random() * lines.length)]);
        const v = speechSynthesis.getVoices(); u.voice = v.find((x) => /en-IN/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)) || null;
        u.pitch = 1.7; u.rate = 1.2; speechSynthesis.speak(u);
      } else tone({ type: 'triangle', f0: 700, f1: 380, dur: 0.22, gain: 0.2 });
    },
    // engine for the little Porsche ride: rpm 0..1
    engine(on, rpm = 0) {
      if (!ok()) { if (engine) { engine.g.gain.value = 0; } return; }
      if (on && !engine) {
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 700; g.gain.value = 0;
        o.connect(lp); o2.connect(lp); lp.connect(g).connect(master); o.start(); o2.start(); engine = { o, o2, lp, g };
      }
      if (!engine) return;
      const t = ctx.currentTime, f = 45 + rpm * 140;
      engine.o.frequency.setTargetAtTime(f, t, 0.05); engine.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      engine.lp.frequency.setTargetAtTime(500 + rpm * 1500, t, 0.05);
      engine.g.gain.setTargetAtTime(on ? 0.06 + rpm * 0.05 : 0, t, on ? 0.08 : 0.15);
    },
    get muted() { return muted; },
    setMuted(m) {
      muted = m; store.set('mp-muted', m ? '1' : '0');
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.05);
      if (m) speechSynthesis?.cancel?.();
      listeners.forEach((f) => f(m));
    },
    onMute(f) { listeners.add(f); },
  };
  return api;
}
