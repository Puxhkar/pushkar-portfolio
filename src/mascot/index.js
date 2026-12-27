import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildMascot } from './build.js';
import { createBrain } from './brain.js';
import { createDitherRenderer } from './dither.js';
import { createSound } from './sound.js';
import { createCoffee } from './coffee.js';
import { createSlap } from './slap.js';
import { createVoice } from './voice.js';
import { offlineAnswer, SUGGESTIONS } from './knowledge.js';

// =====================================================================================================
// Mini-Pushkar lives on a fixed, full-screen canvas above the page. Sections tell him where to stand
// (data-mascot="hero|left|right|center"), what to wear (data-mascot-outfit), what to say
// (data-mascot-say), what to do (data-mascot-gesture) and how to get there (data-mascot-ride).
// Click him to chat (Claude answers through /api/chat), drag to throw, triple-click for tricks.
// =====================================================================================================

gsap.registerPlugin(ScrollTrigger);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (t) => t.replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/\*[^*]*$/, '');

export function createMascotLayer({ loader = false } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const canvas = document.querySelector('.mascot-layer canvas');
  const hit = document.querySelector('.mascot-hit');
  const bubble = document.querySelector('.mascot-bubble');
  const text = bubble.querySelector('.mascot-bubble__text');
  const menu = bubble.querySelector('.mascot-menu');
  const chat = bubble.querySelector('.mascot-chat');
  const askBtn = bubble.querySelector('.mascot-actions');
  const muteBtn = document.querySelector('.mute');

  // ------------------------------------------------------------------ three.js scene in screen pixels (y down → negative world y)
  const dr = createDitherRenderer(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -5000, 5000); cam.position.z = 1000;
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(-0.55, 0.8, 1); scene.add(key);
  const rig = buildMascot(); scene.add(rig.root);
  const brain = createBrain(rig);
  const sound = createSound();

  // ------------------------------------------------------------------ memory: greet by time of day, welcome people back
  const visits = +(store.get('mp-visits') || 0) + 1, last = +(store.get('mp-last') || 0);
  store.set('mp-visits', visits); store.set('mp-last', Date.now());
  const hr = new Date().getHours();
  const tod = hr < 5 ? 'Up late?' : hr < 12 ? 'Good morning!' : hr < 17 ? 'Good afternoon!' : hr < 22 ? 'Good evening!' : 'Up late?';
  const greeting = visits === 1 ? `${tod} I'm *Pushkar*. Scroll down and I'll show you around — or *click me* to ask anything.`
    : Date.now() - last > 7 * 864e5 ? `Long time no see! 👋 ${tod} *Click me* if you want to ask anything.`
    : `Welcome back! 👋 ${tod} *Click me* to ask me anything.`;

  // ------------------------------------------------------------------ layout: anchors → places
  let W = innerWidth, H = innerHeight, mobile = W < 768, anchors = [], sized = '';
  const gutter = () => (mobile ? 14 : Math.max(24, W * 0.03));
  function placeFor(kind) {
    const base = mobile ? THREE.MathUtils.clamp(W * 0.12, 44, 62) : THREE.MathUtils.clamp(Math.min(W * 0.085, H * 0.14), 70, 140);
    if (kind === 'hero') { const r = mobile ? THREE.MathUtils.clamp(W * 0.22, 70, 100) : THREE.MathUtils.clamp(Math.min(W * 0.12, H * 0.175), 100, 190); return { x: mobile ? W - r * 1.3 : W * 0.79, y: H - r * (mobile ? 2.0 : 2.15), r }; }
    if (kind === 'center') { const r = mobile ? 58 : THREE.MathUtils.clamp(Math.min(W * 0.075, H * 0.115), 78, 120); return { x: W / 2, y: H - r * 1.9, r }; }
    if (kind === 'left') return { x: gutter() + base * 1.6, y: H - base * 2.3, r: base };
    return { x: W - gutter() - base * 1.6, y: H - base * 2.3, r: base };          // right (shoulders + coffee mug in view)
  }
  function measure() {
    W = innerWidth; H = innerHeight; mobile = W < 768;
    const sz = `${W}x${H}`;
    if (sz !== sized) { sized = sz; dr.setSize(W, H, mobile ? 2.5 : W > 1800 ? 4 : 3); cam.right = W; cam.bottom = -H; cam.updateProjectionMatrix(); dirty = true; }
    const els = [...document.querySelectorAll('[data-mascot]')];
    let prevEnd = -Infinity;
    anchors = els.map((el, i) => {
      const top = el.getBoundingClientRect().top + scrollY;
      const start = i === 0 ? -Infinity : Math.max(prevEnd, top - H * 0.8), end = i === 0 ? -Infinity : Math.max(start + 1, top - H * 0.3);
      prevEnd = end;
      const kind = mobile && el.dataset.mascot !== 'hero' && el.dataset.mascot !== 'center' ? 'right' : el.dataset.mascot;
      return { el, start, end, place: placeFor(kind), kind, outfit: el.dataset.mascotOutfit || '', say: i === 0 ? greeting : el.dataset.mascotSay || '', ride: el.dataset.mascotRide || '' };
    });
    dirty = true;
  }
  const ease = (s) => s * s * (3 - 2 * s);
  // where he should be for a scroll position, how far through a hop he is, and whether he's driving there
  function placeAt(y) {
    let p = { ...anchors[0].place }, idx = 0, hop = 0, dir = 0, ride = 0;
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i]; if (y <= a.start) break;
      const s = Math.min(1, (y - a.start) / (a.end - a.start)), e = ease(s);
      const from = { ...p }, far = Math.abs(a.place.x - from.x) > 40;
      p = { x: THREE.MathUtils.lerp(from.x, a.place.x, e), y: THREE.MathUtils.lerp(from.y, a.place.y, e), r: THREE.MathUtils.lerp(from.r, a.place.r, e) };
      if (s < 1) {
        dir = Math.sign(a.place.x - from.x);
        if (a.ride && far && !reduced) ride = Math.min(1, s / 0.12, (1 - s) / 0.12);      // pops into the car, drives, pops out
        else hop = Math.sin(Math.PI * s) * (far ? 1 : 0.25);
      }
      if (s > 0.5) idx = i;
    }
    return { ...p, idx, hop, dir, ride };
  }

  // ------------------------------------------------------------------ speech bubble
  let typing = null, autoHide = null, tempTimer = null, bubbleHidden = true, chatOpen = false, base = '';
  function show() { bubble.classList.add('is-on'); bubbleHidden = false; }
  function hideBubble() { if (chatOpen) return; bubble.classList.remove('is-on'); bubbleHidden = true; }
  function typeInto(el, html, plainLen) {
    typing?.kill();
    // reveal by characters (as plain text), then swap in the formatted version with the red words
    const o = { n: 0 }, full = html; el.textContent = '';
    typing = gsap.to(o, { n: plainLen, duration: Math.min(1.4, plainLen * 0.022), ease: 'none',
      onUpdate: () => { el.textContent = full.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").slice(0, Math.round(o.n)); sound.blip(); },
      onComplete: () => { el.innerHTML = full; } });
    brain.say(Math.min(1400, plainLen * 22));
  }
  function say(t, { temp = false, ms = 2600 } = {}) {
    if (chatOpen && !temp) return;            // don't talk over a conversation
    if (!t) return hideBubble();
    menu.hidden = true; text.hidden = false; if (!chatOpen) chat.hidden = true;
    show();
    const html = fmt(t), plainLen = t.replace(/\*/g, '').length;
    typeInto(text, html, plainLen);
    autoHide?.kill(); tempTimer?.kill();
    if (temp) tempTimer = gsap.delayedCall(ms / 1000, () => { if (!chatOpen && base) say(base); });
    else { base = t; if (mobile) autoHide = gsap.delayedCall(4.5, hideBubble); }      // small screens: don't cover the content for long
    askBtn.hidden = chatOpen;
  }

  // ------------------------------------------------------------------ ☕ the coffee mug (see coffee.js)
  let cupSide = 1;
  const coffee = createCoffee({ rig, brain, sound, say: (t, o) => say(t, o), canTalk: () => !chatOpen && !landing, sideNow: () => cupSide });
  // ------------------------------------------------------------------ 👋 slap mode (see slap.js)
  const slap = createSlap({ brain, sound, say: (t, o) => say(t, o), coffee, head: () => ({ x: pos.x + off.x, y: pos.y + off.y, r: pos.r }), shakeEl: canvas.parentElement });
  function enterSlap() { if (chatOpen) closeChat(); if (!menu.hidden) closeMenu(); slap.enter(); }
  document.querySelectorAll('[data-slap]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); enterSlap(); }));

  function cupToOuterHand(placeX = pos.x) {
    const want = placeX > W / 2 ? 1 : -1;            // the hand on the screen-edge side keeps the other one free for gestures
    if (want !== cupSide) { rig.arms[want > 0 ? 'R' : 'L'].hand.add(rig.cup); cupSide = want; brain.holdCup(want); }
  }

  // ------------------------------------------------------------------ arriving at a section: outfit + line
  function arrive(i) {
    const a = anchors[i]; if (!a) return;
    cupToOuterHand(a.place.x);
    const before = brain.state.wearing.size, already = a.outfit && brain.state.wearing.has(a.outfit);
    if (a.outfit) brain.wear(a.outfit); else brain.undress();
    if (a.outfit && !already) sound.pop(); else if (!a.outfit && before) sound.unpop();
    say(a.say);
  }

  // ------------------------------------------------------------------ gestures fired by content blocks scrolling past the middle
  function bindGestures() {
    ScrollTrigger.getAll().filter((t) => t.vars.id === 'mascot-gesture').forEach((t) => t.kill());
    document.querySelectorAll('[data-mascot-gesture]').forEach((el) => {
      ScrollTrigger.create({ id: 'mascot-gesture', trigger: el, start: 'top 62%', end: 'bottom 38%', onToggle: ({ isActive }) => { if (isActive && !drag.on && !chatOpen) play(el.dataset.mascotGesture); } });
    });
  }
  const sideToContent = () => (pos.x > W / 2 ? -1 : 1);     // the arm closest to the middle of the page
  function play(name, side = sideToContent()) {
    brain.play(name, side);
    if (name === 'cheer') { sound.chime(); gsap.delayedCall(0.25, () => coffee.spill(2, 0, 0.7)); }
    if (name === 'wave' && side === cupSide) gsap.delayedCall(0.3, () => coffee.spill(1, side, 0.6));
  }

  // ------------------------------------------------------------------ interaction: hover, poke, pet, grab & throw
  const pos = { x: W * 0.78, y: H * 0.7, r: 150 };
  const drag = { on: false, held: false, sx: 0, sy: 0, spin: 0, lastA: 0, clicks: [], hold: null, touch: false, lx: 0, ly: 0, vx: 0, vy: 0 };
  const off = { x: 0, y: 0 };
  const soft = (v, m) => (v * m) / (Math.abs(v) + m);
  const partAt = (cy) => { const k = (cy - (pos.y + off.y)) / pos.r; return k < -0.45 ? 'head' : k < 1 ? 'face' : 'body'; };
  const QUIPS = {
    poke: ['Ow! That\'s my *face*.', 'Hey! Personal space 😤', 'Boop received.'],
    head: ['Careful, the hair took 20 minutes.', 'Head pats accepted ✅'],
    body: ['Hehe, that tickles!', 'Not the shirt, it\'s my lucky one.'],
    grab: ['Whoa whoa whoa —', 'Put me down!', 'I can fly?!'],
    dizzy: ['Everything is spinning…', '404: balance not found'],
    drop: ['Smooth landing.', 'Ten out of ten, would fly again.'],
    shake: ['Stop shaking me! 😵‍💫', 'Earthquake?!', 'My dots are rattling…'],
  };
  const pick = (k) => QUIPS[k][Math.floor(Math.random() * QUIPS[k].length)];
  let hoverPart = null;
  function grab() {
    drag.held = true; brain.grab(); hit.style.cursor = 'grabbing'; sound.whoosh(0.5);
    navigator.vibrate?.(12);
    if (!chatOpen) say(pick('grab'), { temp: true, ms: 1800 });
  }
  hit.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hoverPart = partAt(e.clientY); brain.tickle(hoverPart); } });
  hit.addEventListener('pointermove', (e) => {
    if (!drag.on) { if (e.pointerType === 'mouse') { const p = partAt(e.clientY); if (p !== hoverPart) { hoverPart = p; brain.tickle(p); } } return; }
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.held) {
      if (Math.hypot(dx, dy) < 8) return;
      if (drag.touch) { clearTimeout(drag.hold); drag.on = false; return; }        // finger moved before the hold: it's a scroll
      grab();
    }
    off.x = soft(dx, pos.r * 1.6); off.y = soft(dy, pos.r * (dy < 0 ? 0.9 : 1.2));
    drag.vx = e.clientX - drag.lx; drag.vy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
    const a = Math.atan2(off.y, off.x);
    if (Math.hypot(off.x, off.y) > pos.r * 0.3) drag.spin += Math.atan2(Math.sin(a - drag.lastA), Math.cos(a - drag.lastA));
    drag.lastA = a; brain.spin(THREE.MathUtils.clamp(-off.x / pos.r * 0.5, -0.6, 0.6)); dirty = true;
  });
  hit.addEventListener('pointerdown', (e) => {
    if (e.button) return; brain.wake(); askMotion();
    if (slap.active) { e.preventDefault(); slap.hit(e.clientX, e.clientY); dirty = true; return; }    // slap mode: every click is a slap
    Object.assign(drag, { on: true, held: false, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, spin: 0, lastA: 0, touch: e.pointerType !== 'mouse' });
    hit.setPointerCapture(e.pointerId);
    if (drag.touch) drag.hold = setTimeout(() => { if (drag.on && !drag.held) grab(); }, 320);    // tap and hold to pick him up
  });
  // while he's held on a touch screen, the finger moves him instead of scrolling the page
  hit.addEventListener('touchmove', (e) => { if (drag.held) e.preventDefault(); }, { passive: false });
  const release = (e) => {
    clearTimeout(drag.hold);
    if (!drag.on) return; drag.on = false; hit.style.cursor = '';
    if (drag.held) {
      drag.held = false; const dizzy = Math.abs(drag.spin) > Math.PI * 3;
      gsap.to(off, { x: 0, y: 0, duration: 1.0, ease: 'elastic.out(1, 0.35)', onUpdate: () => { dirty = true; } });
      brain.drop(dizzy); brain.spin(0); sound.whoosh(Math.min(1.4, Math.hypot(drag.vx, drag.vy) / 25 + 0.4)); gsap.delayedCall(0.22, sound.thud);
      coffee.spill(1 + Math.min(3, Math.floor(Math.hypot(drag.vx, drag.vy) / 10)), Math.sign(drag.vx), 1.2);
      if (!chatOpen) say(pick(dizzy ? 'dizzy' : 'drop'), { temp: true, ms: 2200 });
      return;
    }
    if (e.type !== 'pointerup') return;
    // clicks: one = open the chat (+ a poke/pet), three quick ones = trick menu
    const t = performance.now(); drag.clicks = drag.clicks.filter((c) => t - c < 600); drag.clicks.push(t);
    if (drag.clicks.length >= 3) { drag.clicks = []; openMenu(); return; }
    const part = partAt(e.clientY);
    if (part === 'face') { brain.poke(); sound.boop(); } else { brain.pet(part); sound.pet(); }
    if (!chatOpen) openChat();
    else if (drag.clicks.length === 1) say(pick(part === 'face' ? 'poke' : part === 'head' ? 'head' : 'body'), { temp: true, ms: 1600 });
  };
  hit.addEventListener('pointerup', release); hit.addEventListener('pointercancel', release);
  hit.addEventListener('contextmenu', (e) => { e.preventDefault(); openMenu(); });
  hit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brain.wake(); if (slap.active) slap.hit(pos.x + (Math.random() < 0.5 ? -1 : 1), pos.y); else openChat(); } });

  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { brain.follow({ x: e.clientX, y: e.clientY }); dirty = true; } });
  document.documentElement.addEventListener('pointerleave', () => brain.follow(null));
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']) addEventListener(ev, () => brain.wake(), { passive: true });

  // ------------------------------------------------------------------ phones: shake him to make him dizzy
  let motionAsked = false, shakes = [], lastMag = 0;
  function askMotion() {
    if (motionAsked || !coarse) return; motionAsked = true;
    const DME = window.DeviceMotionEvent;
    if (DME?.requestPermission) DME.requestPermission().then((s) => { if (s === 'granted') listenMotion(); }).catch(() => {});
    else listenMotion();
  }
  function listenMotion() {
    addEventListener('devicemotion', (e) => {
      const a = e.accelerationIncludingGravity; if (!a) return;
      const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0), jerk = Math.abs(mag - lastMag); lastMag = mag;
      if (jerk < 14) return;
      const t = performance.now(); shakes = shakes.filter((s) => t - s < 900); shakes.push(t);
      if (shakes.length >= 4) { shakes = []; brain.drop(true); brain.panic(); sound.whoosh(1); navigator.vibrate?.([20, 40, 20]); if (!chatOpen) say(pick('shake'), { temp: true, ms: 2200 }); }
    });
  }
  if (coarse && !window.DeviceMotionEvent?.requestPermission) askMotion();     // Android: no permission prompt needed

  // ------------------------------------------------------------------ trick menu
  const TRICKS = {
    wave: () => play('wave'), cheer: () => play('cheer'), think: () => play('think'), thumbs: () => play('thumbs'), peace: () => play('peace'), shrug: () => play('shrug'),
    ears: () => play('ears'),
    dance: () => { brain.dance(); sound.chime(); coffee.spill(2, 0, 0.8); say('🎶 *dun dun dun* 🎶', { temp: true, ms: 4200 }); },
    panic: () => { brain.panic(); coffee.spill(3, 0, 1); say('PROD IS DOWN?!', { temp: true, ms: 2000 }); },
    sip: () => { brain.play('sip', cupSide); gsap.delayedCall(0.75, () => sound.slurp()); },
    spill: () => coffee.spill(4, 0, 1.1),
    clean: () => { coffee.cleanUp(); sound.whoosh(0.6); say('All clean! ✨ For now…', { temp: true, ms: 2000 }); },
    hiccup: () => { let n = 0; const f = () => { brain.hiccup(); sound.boop(); if (++n < 4) gsap.delayedCall(0.7, f); }; f(); },
    sneeze: () => { brain.sneeze(); say('Aaa… *CHOO!*', { temp: true, ms: 1500 }); gsap.delayedCall(0.3, () => { sound.whoosh(0.8); if (brain.state.wearing.size) { brain.undress(); sound.unpop(); } }); },
    sulk: () => { brain.sulk(); say('Fine. I\'ll just sit here.', { temp: true, ms: 2500 }); },
    sleep: () => brain.sleep(),
    party: () => { brain.wear('party'); sound.pop(); play('cheer'); say('It\'s a party now 🎉', { temp: true }); },
    vanish: () => vanish(),
    chat: () => openChat(),
    slap: () => enterSlap(),
  };
  function openMenu() {
    typing?.kill(); show(); text.hidden = true; chat.hidden = true; menu.hidden = false; askBtn.hidden = true;
    gsap.fromTo(menu, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.8)' });
  }
  function closeMenu() { menu.hidden = true; text.hidden = false; if (chatOpen) chat.hidden = false; else if (base) say(base); }
  menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; closeMenu(); TRICKS[b.value]?.(); });

  // ------------------------------------------------------------------ "Ask Mini Pushkar" — chat with Claude, answers stream into the bubble
  const input = chat.querySelector('input'), form = chat.querySelector('form'), chips = chat.querySelector('.mascot-chat__chips');
  const qLine = chat.querySelector('.mascot-chat__q'), voiceBtn = chat.querySelector('[data-voice]');
  text.before(qLine);                // show the visitor's question above the answer
  const history = []; let busy = false, voiceOn = store.get('mp-voice') === '1';
  chips.innerHTML = SUGGESTIONS.map((s) => `<button type="button">${esc(s)}</button>`).join('');
  chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  chat.querySelector('[data-close]').addEventListener('click', closeChat);
  chat.querySelector('[data-tricks]').addEventListener('click', openMenu);
  askBtn.querySelector('.mascot-ask').addEventListener('click', openChat);
  askBtn.querySelector('.mascot-slap').addEventListener('click', enterSlap);
  document.querySelectorAll('[data-ask]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openChat(); }));
  const setVoice = (on) => { voiceOn = on; store.set('mp-voice', on ? '1' : '0'); voiceBtn.setAttribute('aria-pressed', on); voiceBtn.textContent = on ? '🔊 Voice on' : '🔈 Voice off'; if (!on) speechSynthesis?.cancel?.(); };
  setVoice(voiceOn && 'speechSynthesis' in window);
  if (!('speechSynthesis' in window)) voiceBtn.hidden = true;
  voiceBtn.addEventListener('click', () => setVoice(!voiceOn));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (slap.active) slap.exit(); else if (!menu.hidden) closeMenu(); else if (chatOpen) closeChat(); }
    if (e.key === '/' && !chatOpen && !/input|textarea/i.test(document.activeElement?.tagName)) { e.preventDefault(); openChat(); }
  });

  function openChat({ quiet = false } = {}) {
    if (slap.active) slap.exit();
    if (chatOpen) { if (!quiet) input.focus({ preventScroll: true }); return; }
    chatOpen = true; autoHide?.kill(); tempTimer?.kill(); qLine.hidden = !history.length;
    show(); bubble.classList.add('is-chat'); menu.hidden = true; text.hidden = false; chat.hidden = false; askBtn.hidden = true;
    if (quiet) return;                          // the voice assistant fills the bubble itself
    if (!history.length) { qLine.hidden = true; chips.hidden = false; typeInto(text, fmt('Ask me anything about my *work*, *projects* or *availability* 👇'), 58); }
    play('wave');
    setTimeout(() => input.focus({ preventScroll: true }), 60);
  }
  function closeChat() {
    chatOpen = false; bubble.classList.remove('is-chat'); chat.hidden = true; qLine.hidden = true; brain.thinking(false); speechSynthesis?.cancel?.();
    if (base) say(base); askBtn.hidden = false;
  }
  async function ask(q, { voice = false } = {}) {
    q = (q || '').trim().slice(0, 400); if (!q || busy) return '';
    busy = true; input.value = ''; chips.hidden = true; sound.send();
    qLine.hidden = false; qLine.textContent = `You: ${q}`;
    history.push({ role: 'user', content: q });
    text.innerHTML = '<span class="dots" aria-label="thinking"><i></i><i></i><i></i></span>';
    brain.thinking(true); brain.wake();
    let answer = '', live = false;
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-8) }) });
      if (!res.ok || !(res.headers.get('content-type') || '').startsWith('text/plain')) throw new Error(`offline ${res.status}`);
      live = true;
      const reader = res.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        const chunk = dec.decode(value, { stream: true }); if (!chunk) continue;
        if (!answer) brain.thinking(false);
        answer += chunk; text.innerHTML = fmt(esc(answer)); brain.say(450); sound.blip(); dirty = true;
        text.scrollTop = text.scrollHeight;
      }
    } catch {
      // no AI available (no key, rate-limited or offline): answer from the local fact sheet
      answer = offlineAnswer(q);
    }
    brain.thinking(false);
    if (!live) typeInto(text, fmt(esc(answer)), answer.replace(/\*/g, '').length);
    history.push({ role: 'assistant', content: answer });
    if (/thank|awesome|great|cool|nice/i.test(q)) play('thumbs'); else brain.face({ eyes: 'happy', mouth: 'smile' }, 900);
    if (!voice) speak(answer);                 // spoken questions get answered by the voice assistant (voice.js)
    busy = false; if (!voice) input.focus({ preventScroll: true });
    return answer;
  }
  function speak(t) {
    if (!voiceOn || sound.muted || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t.replace(/\*/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''));
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find((v) => /en-IN/i.test(v.lang)) || voices.find((v) => /en-GB/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || null;
    u.pitch = 1.35; u.rate = 1.06;
    u.onboundary = () => { brain.say(260); dirty = true; };
    u.onstart = () => brain.say(600);
    speechSynthesis.speak(u);
  }

  // ------------------------------------------------------------------ mute button (remembered)
  const paintMute = (m) => { muteBtn.setAttribute('aria-pressed', m); muteBtn.setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); muteBtn.dataset.state = m ? 'off' : 'on'; };
  paintMute(sound.muted); sound.onMute(paintMute);
  muteBtn.addEventListener('click', () => { sound.setMuted(!sound.muted); if (!sound.muted) sound.pop(); });

  // "develop": dots appear / disappear in dither order
  function vanish() {
    say('Now you see me…', { temp: true, ms: 1200 });
    gsap.timeline({ onUpdate: () => { dirty = true; } }).to(dr.uniforms.uDevelop, { value: 0, duration: 0.6, ease: 'power1.in', delay: 0.6 }).to(dr.uniforms.uDevelop, { value: 1, duration: 0.8, ease: 'power1.out', delay: 1.0 })
      .call(() => say('…now you don\'t. Ta-da!', { temp: true, ms: 1800 }));
  }

  // tab away → the title waits for you; come back → he waves
  const title = document.title;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) document.title = 'Pushkar is waiting… 👀';
    else { document.title = title; brain.wake(); play('wave'); say('Oh hey, you\'re back!', { temp: true, ms: 2000 }); }
  });

  // ------------------------------------------------------------------ page reactions
  // 1) he watches the Porsche clip and cheers when it hits top speed
  const estateVideo = document.querySelector('#p-estate video');
  let lastVT = 0, cheerCool = 0;
  estateVideo?.addEventListener('timeupdate', () => {
    const t = estateVideo.currentTime, now = performance.now();
    if (lastVT < 6.0 && t >= 6.0 && activeId() === 'p-estate' && now > cheerCool && !chatOpen && !drag.on) {
      cheerCool = now + 14000; play('cheer'); say('*194 km/h!!* 🏎️💨', { temp: true, ms: 1800 });
    }
    lastVT = t;
  });
  // 2) the Kavach caller is loud: he covers his ears
  const wave = document.querySelector('.kv__wave');
  let earsCool = 0, earsSaid = false;
  const earsNow = () => {
    const now = performance.now(); if (now < earsCool || chatOpen || drag.on) return; earsCool = now + 7000;
    play('ears'); if (!earsSaid) { earsSaid = true; say('That caller is *loud* 🙉', { temp: true, ms: 1800 }); }
  };
  wave?.addEventListener('pointerenter', earsNow);
  const activeId = () => anchors[lastIdx]?.el.id;
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < H; };

  // ------------------------------------------------------------------ render only when something changes
  let dirty = true, lastSig = '';
  const sigObjs = [rig.root, rig.body, rig.neck, rig.torso, rig.car, rig.cup, rig.coffee, ...rig.steam, ...rig.puffs, rig.bump, rig.plaster, rig.stars, ...Object.values(rig.arms).flatMap((a) => [a.shoulder, a.elbow, a.wrist, a.thumb, ...a.fingers]), ...rig.eyes.map((e) => e.g), ...rig.legs.flatMap((l) => [l.hip, l.knee]), ...Object.values(rig.items)];
  function signature() {
    let s = '';
    for (const o of sigObjs) s += `${o.position.x.toFixed(3)},${o.position.y.toFixed(3)},${o.rotation.x.toFixed(3)},${o.rotation.y.toFixed(3)},${o.rotation.z.toFixed(3)},${o.scale.x.toFixed(3)},${o.scale.y.toFixed(3)},${+o.visible};`;
    for (const e of rig.eyes) for (const [k, m] of Object.entries(e.states)) s += +m.visible + (k === 'open' ? m.scale.y.toFixed(2) : '');
    for (const m of Object.values(rig.mouths)) s += +m.visible;
    s += rig.cheeks.map((c) => +c.visible).join('') + rig.brows.map((b) => b.rotation.z.toFixed(3) + b.position.y.toFixed(3)).join('') + dr.uniforms.uDevelop.value.toFixed(3);
    return s;
  }

  // ------------------------------------------------------------------ frame loop
  let lastIdx = -1, prevX = 0, stepPhase = 0, frames = 0, rendered = 0, prevHop = 0, prevRide = false, lastScroll = scrollY, landing = loader;
  const smooth = { x: 0, y: 0, r: 0, init: false };
  function frame(t, dtMs) {
    const dt = Math.min(0.05, (dtMs || 16) / 1000);
    if (!anchors.length || document.hidden) return;
    const p = placeAt(scrollY);
    if (!smooth.init) Object.assign(smooth, p, { init: true });
    // a touch of lag makes the hop feel physical; reduced-motion users get no hop at all
    const k = reduced ? 1 : 1 - Math.exp(-12 * dt);
    smooth.x += (p.x - smooth.x) * k; smooth.y += (p.y - smooth.y) * k; smooth.r += (p.r - smooth.r) * k;
    const hop = reduced ? 0 : p.hop, ride = p.ride;
    pos.x = smooth.x; pos.r = smooth.r; pos.y = smooth.y - hop * smooth.r * 1.1 - ride * smooth.r * 1.3;
    brain.walking(hop, p.dir);
    // footsteps on the way down of each stride
    if (hop > 0.15) { const ph = Math.sin(performance.now() / 1000 * 9); if (stepPhase > 0 && ph <= 0) sound.step(); stepPhase = ph; }

    // the little Porsche ride
    const riding = ride > 0.02;
    brain.ride(riding);
    rig.car.visible = riding;
    if (riding) {
      const sc = ride < 1 ? 1 + 2.70158 * Math.pow(ride - 1, 3) + 1.70158 * Math.pow(ride - 1, 2) : 1;      // back-out pop
      rig.car.scale.set((p.dir || 1) * Math.max(0.01, sc), Math.max(0.01, sc), 1);
      const dx = (pos.x - prevX) / pos.r;
      for (const w of rig.carWheels) w.rotation.z -= dx / 0.46;
      rig.car.position.y = -2.35 + Math.abs(Math.sin(performance.now() / 55)) * 0.03 * Math.min(1, Math.abs(dx) * 4);
      sound.engine(true, Math.min(1, Math.abs(dx) / dt / 40));
    } else sound.engine(false);
    prevX = pos.x;

    if ((hop > 0.25 || riding) && !bubbleHidden && !chatOpen) hideBubble();
    if (p.idx !== lastIdx && hop < 0.25 && !riding) { lastIdx = p.idx; arrive(p.idx); }
    else if (bubbleHidden && !mobile && !chatOpen && hop < 0.15 && !riding && base && anchors[p.idx]?.say === base && lastIdx === p.idx) say(base);

    // look at the video while it plays; check the Kavach waveform now and then
    if (activeId() === 'p-estate' && estateVideo && inView(estateVideo) && !brain.state.pointer) {
      const r = estateVideo.getBoundingClientRect(); brain.lookAt(r.left + r.width / 2, r.top + r.height / 2, 300);
    }
    if (activeId() === 'p-kavach' && wave && inView(wave) && Math.random() < dt / 9) earsNow();

    const X = pos.x + off.x, Y = pos.y + off.y, R = pos.r;
    rig.root.position.set(X, -Y, 0); rig.root.scale.setScalar(R);
    brain.update(dt, { center: { x: X, y: Y }, radius: R });
    rig.root.updateMatrixWorld(true);
    const scrollV = Math.abs(scrollY - lastScroll) / dt; lastScroll = scrollY;
    if (!landing) coffee.update(dt, { X, hop, ride: riding, dir: p.dir, scrollV, hopRise: prevHop < 0.4 && hop >= 0.4, rideStart: riding && !prevRide,
      idle: !brain.gestureName && !drag.on && !chatOpen && !riding && hop < 0.05 && !brain.state.thinkHold && !brain.state.sleeping });
    prevHop = hop; prevRide = riding;
    slap.update(dt);

    // draw only if the picture changed (idle Mini Pushkar costs nothing)
    const sig = signature(); frames++;
    if (dirty || sig !== lastSig) { dr.render(scene, cam); lastSig = sig; dirty = false; rendered++; }

    // hit box over head + shoulders, speech bubble above (or beside) his head, kept on screen.
    // Only touch the DOM when something moved, and never read layout inside the loop (sizes are cached).
    const hitCss = `${Math.round(X - R * 1.25)},${Math.round(Y - R * 1.35)},${Math.round(R * 2.5)},${Math.round(Math.max(0, Math.min(R * 3.4, H - (Y - R * 1.35))))}`;
    if (hitCss !== lastHit) { lastHit = hitCss; const [l, tp, w, h] = hitCss.split(','); Object.assign(hit.style, { left: `${l}px`, top: `${tp}px`, width: `${w}px`, height: `${h}px` }); }
    const { w: bw, h: bh } = bubbleSize, onRight = X > W / 2;
    const side = anchors[p.idx]?.kind === 'center' && !mobile && hop < 0.2;
    bubble.classList.toggle('is-side', side);
    let bx, by;
    if (side) { bx = X + R * 1.35; by = Y - R * 0.55 - bh / 2; }
    else { bx = onRight ? X - bw + R * 0.9 : X - R * 0.9; by = Y - R * 1.45 - bh; }
    bx = THREE.MathUtils.clamp(bx, 12, W - bw - 12); if (by < 70) by = 70;
    const bCss = `translate3d(${Math.round(bx)}px, ${Math.round(by)}px, 0)`, tail = `${Math.round(THREE.MathUtils.clamp(X - bx, 24, bw - 24))}px`;
    if (bCss !== lastBubble) { lastBubble = bCss; bubble.style.transform = bCss; }
    if (tail !== lastTail) { lastTail = tail; bubble.style.setProperty('--tail', tail); }
  }
  let lastHit = '', lastBubble = '', lastTail = '';
  const bubbleSize = { w: 0, h: 0 };
  new ResizeObserver(() => { bubbleSize.w = bubble.offsetWidth; bubbleSize.h = bubble.offsetHeight; }).observe(bubble);

  // console easter egg
  window.pushkar = Object.fromEntries(Object.entries(TRICKS).map(([k, f]) => [k, () => { f(); return `✨ ${k}`; }]));
  window.pushkar.ask = (q) => { openChat(); ask(q); return '💬 asking…'; };
  window.pushkar._pose = (sh, el, wr = [0, 0], ex = 0, neck = [0, 0, 0], hand = 'fist') => { brain.debugPose({ sh, el, ex, wr, hand }, cupSide, 30, neck); return 'ok'; };
  window.pushkar.slapStats = () => slap.stats;
  window.pushkar.stats = () => ({ frames, rendered, idleSkipped: frames - rendered, coffee: +coffee.level.toFixed(2), stains: coffee.stains });
  console.log('%cHey, fellow dev 👋  Try pushkar.wave(), pushkar.ask("what do you build?") — or type pushkar. to see everything.', 'font: 600 14px/1.6 system-ui, sans-serif; color: #e3131b');

  // ------------------------------------------------------------------ start
  measure(); bindGestures();
  addEventListener('resize', () => { const wasMobile = mobile; measure(); ScrollTrigger.refresh(); if (wasMobile !== mobile) say(mobile ? 'Ooh, cosy screen. I\'ll stay small.' : 'Ahh, room to stretch!', { temp: true }); });
  ScrollTrigger.addEventListener('refresh', () => measure());
  let roT = 0; new ResizeObserver(() => { clearTimeout(roT); roT = setTimeout(measure, 120); }).observe(document.body);
  gsap.ticker.add(frame);

  // entrance: either dots develop in (no loader), or he stays hidden until the loader's runner lands on his spot
  dr.uniforms.uDevelop.value = 0;
  if (!loader) gsap.to(dr.uniforms.uDevelop, { value: 1, duration: reduced ? 0.01 : 1.1, ease: 'power1.out', delay: 0.15, onUpdate: () => { dirty = true; }, onComplete: () => { play('wave', -1); } });
  // where his head is right now (screen px) — the loader aims its jump here
  const heroTarget = () => ({ x: pos.x, y: pos.y, r: pos.r });

  // ------------------------------------------------------------------ 🎙️ voice assistant (see voice.js)
  const voice = createVoice({ brain, sound, say: (t, o) => say(t, o), openChat, ask, ui: {
    listening(on) {
      if (on) { openChat({ quiet: true }); typing?.kill(); chips.hidden = true; qLine.hidden = false; qLine.textContent = '🎙️ Listening…'; text.innerHTML = '<span class="dots" aria-label="listening"><i></i><i></i><i></i></span>'; brain.face({ eyes: 'open', mouth: 'o', brows: [0.14, 0.14] }, 25000); }
      else brain.face({}, 1);
      dirty = true;
    },
    heard(t) { qLine.hidden = false; qLine.textContent = t === '…' ? '🎙️ Got it — thinking…' : `You: ${t}`; },
    reply(t) { typeInto(text, fmt(esc(t)), t.replace(/\*/g, '').length); },
  } });
  window.pushkar.voice = () => { voice.offer({ force: true }); return '🎙️ voice'; };
  if (!loader) gsap.delayedCall(4, () => voice.offer());
  function land({ helmet = false } = {}) {
    landing = false; dr.uniforms.uDevelop.value = 1; dirty = true;
    brain.hiccup(); sound.thud(); bubbleHidden = true;
    if (helmet) {
      // he arrives in his racing helmet (he just drove in), then pops it off and says hi
      rig.items.helmet.visible = true; rig.items.helmet.scale.setScalar(1); brain.state.wearing.add('helmet'); rig.hairTufts.forEach((t) => { t.visible = false; });
      gsap.delayedCall(1.1, () => { brain.undress('helmet'); sound.unpop(); });
      gsap.delayedCall(1.4, () => { play('wave', -1); if (base) say(base); });
      gsap.delayedCall(4.2, () => voice.offer());          // then he offers to talk out loud
      return;
    }
    gsap.delayedCall(0.25, () => { play('wave', -1); if (base) say(base); });
    gsap.delayedCall(3.2, () => voice.offer());
  }
  return { brain, say, measure, openChat, heroTarget, land, get ready() { return smooth.init; } };
}
