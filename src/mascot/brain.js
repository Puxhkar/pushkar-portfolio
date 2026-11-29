import * as THREE from 'three';

// =====================================================================================================
// Animation "brain": turns intentions (wave, poke, look at that, wear this) into joint targets, and
// springs every joint toward its target each frame. Arm poses are described for the arm on the
// character's +x side and mirrored for the other one.
//   shoulder: [raise, forward, twist]   raise = swing away from the body in the picture plane
//   elbow: bend (same plane), wrist: [bend, twist], hand: finger shape
// =====================================================================================================

const HANDS = {
  rest: { curl: [0.35, 0.3, 0.3, 0.35], thumb: 0.2, spread: 0.6 },
  open: { curl: [0, 0, 0, 0], thumb: -0.5, spread: 1.4 },
  fist: { curl: [1.9, 1.9, 1.9, 1.9], thumb: 0.9, spread: 0.3 },
  point: { curl: [1.9, 1.9, 1.9, 0], thumb: 0.9, spread: 0.4 },
  thumb: { curl: [1.9, 1.9, 1.9, 1.9], thumb: -1.6, spread: 0.3 },
  peace: { curl: [1.9, 1.9, 0, 0], thumb: 0.9, spread: 1.6 },
};
const REST = { sh: [0.16, 0.05, 0], el: 0.12, wr: [0, 0], hand: 'rest' };

// one-arm gestures (played on the arm closest to the page content) + face
const GESTURES = {
  wave: { arm: { sh: [2.35, 0.15, 0], el: 0.75, wr: [0.1, 0], hand: 'open' }, face: { eyes: 'happy', mouth: 'laugh' }, neck: [0.06, 0, -0.1], beats: [['el', 0.38, 5.5]], time: 2.4 },
  thumbs: { arm: { sh: [0.75, -0.6, 0], el: -1.9, wr: [0, 0], hand: 'thumb' }, face: { eyes: 'happy', mouth: 'grin' }, neck: [0, 0, 0.08], beats: [['sh', 0.06, 3]], time: 2.2 },
  think: { arm: { sh: [0.32, -0.75, 0], el: -2.45, wr: [-0.3, 0], hand: 'point' }, face: { eyes: 'open', mouth: 'flat', brows: [0.12, -0.05], gaze: [0.35, 0.45] }, neck: [-0.08, 0.1, 0.12], beats: [['wr', 0.25, 2.5]], time: 2.8 },
  point: { arm: { sh: [1.5, 0.25, 0], el: 0.1, wr: [0, 0], hand: 'point' }, face: { eyes: 'open', mouth: 'smile', gaze: [1, 0] }, neck: [0, 0.25, -0.05], beats: [['sh', 0.07, 3]], time: 2.4 },
  peace: { arm: { sh: [2.0, 0.3, 0], el: 1.05, wr: [0, 0], hand: 'peace' }, face: { eyes: 'squint', mouth: 'grin' }, neck: [0.04, 0, -0.14], beats: [], time: 2.2 },
  // two-arm gestures
  cheer: { both: { sh: [2.7, 0.2, 0], el: 0.25, wr: [0, 0], hand: 'fist' }, face: { eyes: 'happy', mouth: 'laugh' }, neck: [-0.1, 0, 0], beats: [['sh', 0.22, 6], ['hop', 0.08, 6]], time: 2.4 },
  sip: { arm: { sh: [0.4, -1.55, 0], el: -1.2, ex: -2.1, wr: [0, 0], hand: 'fist' }, face: { eyes: 'closed', mouth: 'o' }, neck: [0.22, 0, 0.08], duck: 0.34, beats: [], time: 2.2 },
  ears: { both: { sh: [2.36, 0.25, 0], el: 1.24, wr: [0, 0], hand: 'open' }, face: { eyes: 'squint', mouth: 'wobble', brows: [-0.08, -0.08] }, neck: [0.05, 0, 0], beats: [['sh', 0.05, 4]], time: 2.4 },
  shrug: { both: { sh: [0.85, 0.3, 0], el: -1.65, wr: [0, 0], hand: 'open' }, face: { eyes: 'open', mouth: 'wobble', brows: [0.14, 0.14] }, neck: [0, 0, 0.16], beats: [['shrug', 0.08, 2]], time: 2.0 },
};

const FACES = {
  idle: { eyes: 'open', mouth: 'smile', brows: [0, 0] },
  riding: { eyes: 'happy', mouth: 'grin', brows: [0.05, 0.05] },
};
const DRIVE = { sh: [0.42, -1.3, 0], el: -0.55, wr: [0.2, 0], hand: 'fist' };   // both hands on a (pretend) steering wheel
const HOLD = { sh: [0.35, -1.3, 0], el: -0.7, ex: -2.0, wr: [0, 0], hand: 'fist' };       // carrying his coffee in front of his chest
const RAISE = { sh: [2.1, -0.35, 0], el: 0.45, ex: 0, wr: [0, 0], hand: 'fist' };         // in the car: coffee held up high, out of the way

const lerp = THREE.MathUtils.lerp, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a);

export function createBrain(rig) {
  const now = () => performance.now() / 1000;
  // spring state for each controllable value
  const S = {
    arm: { L: { sh: [...REST.sh], el: REST.el, ex: 0, wr: [...REST.wr], curl: [...HANDS.rest.curl], thumb: 0.2, spread: 0.6 }, R: { sh: [...REST.sh], el: REST.el, ex: 0, wr: [...REST.wr], curl: [...HANDS.rest.curl], thumb: 0.2, spread: 0.6 } },
    neck: [0, 0, 0], body: [0, 0, 0], bodyPos: [0, 0], gaze: [0, 0], brows: [0, 0], squash: 1, duck: 0,
  };
  const st = {
    gesture: null, gStart: 0, side: 1, face: { ...FACES.idle }, faceUntil: 0, faceTmp: null,
    look: null, lookUntil: 0, blinkAt: now() + 2, blinking: 0, talkUntil: 0, sleeping: false, lastInput: now(),
    walk: 0, lean: 0, held: false, spin: 0, dance: 0, panic: 0, hiccupAt: 0, flyUntil: 0, wearing: new Set(), pops: [],
    reaction: null, reactionUntil: 0, riding: false, thinkHold: false, calm: 1, cupSide: 1,
  };
  // slap physics: a springy head jolt, swelling per side (0..1), bump, plaster, dizzy-star combos
  const SL = { jolt: [0, 0, 0], v: [0, 0, 0], swell: [0, 0], last: -99, hits: [], count: 0, plaster: false };

  // hats flatten the tufts on top of his head (otherwise they poke through)
  const HATS = new Set(['helmet', 'gradcap', 'party']);
  const hatHair = () => { const hat = [...st.wearing].some((k) => HATS.has(k)); rig.hairTufts.forEach((t) => { t.visible = !hat; }); };

  // ------------------------------------------------------------------ public API
  const api = {
    items: rig.items,
    play(name, side = st.side) {
      const g = GESTURES[name]; if (!g || st.held) return;
      st.gesture = g; st.gName = name; st.gStart = now(); st.side = side; st.sleeping = false;
    },
    say(ms = 1600) { st.talkUntil = now() + ms / 1000; },
    face(f, ms = 1200) { st.faceTmp = { ...FACES.idle, ...f }; st.faceUntil = now() + ms / 1000; },
    lookAt(x, y, ms = 1500) { st.look = { x, y }; st.lookUntil = now() + ms / 1000; },
    follow(p) { st.pointer = p || null; },
    blink() { st.blinkAt = now(); },
    wake() { st.lastInput = now(); if (st.sleeping) { st.sleeping = false; api.face({ eyes: 'open', mouth: 'o' }, 600); } },
    sleep() { st.sleeping = true; st.gesture = null; },
    poke() { api.face({ eyes: 'squint', mouth: 'o', brows: [-0.1, -0.1] }, 700); st.reaction = 'poke'; st.reactionUntil = now() + 0.35; },
    pet(part) { api.face(part === 'head' ? { eyes: 'happy', mouth: 'smile' } : { eyes: 'happy', mouth: 'grin' }, 900); },
    tickle(part) { api.face(part === 'head' ? { eyes: 'happy', mouth: 'smile' } : part === 'face' ? { eyes: 'squint', mouth: 'grin' } : { eyes: 'happy', mouth: 'laugh' }, 900); },
    grab() { st.held = true; st.gesture = null; },
    drop(dizzy) { st.held = false; if (dizzy) api.face({ eyes: 'dizzy', mouth: 'wobble' }, 2600); else api.face({ eyes: 'open', mouth: 'o' }, 600); },
    dance() { st.dance = now() + 4.5; api.face({ eyes: 'happy', mouth: 'laugh' }, 4500); },
    panic() { st.panic = now() + 2.2; api.face({ eyes: 'open', mouth: 'wobble', brows: [0.2, 0.2] }, 2200); },
    hiccup() { st.hiccupAt = now(); api.face({ eyes: 'squint', mouth: 'o' }, 300); },
    sneeze() { api.face({ eyes: 'squint', mouth: 'laugh' }, 500); st.reaction = 'sneeze'; st.reactionUntil = now() + 0.5; },
    sulk() { api.face({ eyes: 'closed', mouth: 'wobble', brows: [-0.15, -0.15] }, 2500); st.reaction = 'sulk'; st.reactionUntil = now() + 2.5; },
    wear(name) {
      for (const k of [...st.wearing]) if (k !== name) api.undress(k);
      const it = rig.items[name]; if (!it || st.wearing.has(name)) return;
      st.wearing.add(name); it.visible = true; it.scale.setScalar(0.01); st.pops.push({ it, from: 0.01, to: 1, t0: now(), dur: 0.45 });
      hatHair();
    },
    undress(name) {
      const list = name ? [name] : [...st.wearing];
      for (const k of list) { const it = rig.items[k]; if (!it || !st.wearing.has(k)) continue; st.wearing.delete(k); st.pops.push({ it, from: it.scale.x, to: 0.01, t0: now(), dur: 0.25, hide: true }); }
      hatHair();
    },
    walking(v, lean) { st.walk = v; st.lean = lean; },
    ride(on) { if (st.riding !== on) { st.riding = on; rig.hips.visible = !on; rig.legs.forEach((L) => { L.hip.visible = !on; }); } },
    holdCup(side) { st.cupSide = side; },
    // side: which side of his face (on screen) got hit: -1 left, +1 right
    slap(side, power = 1) {
      const t = now(), i = side < 0 ? 0 : 1;
      SL.v[1] += -side * 10 * power; SL.v[2] += side * 7 * power; SL.v[0] += -3.5 * power;
      SL.swell[i] = Math.min(1, SL.swell[i] + 0.1 * power); SL.swell[1 - i] = Math.min(1, SL.swell[1 - i] + 0.02);
      SL.last = t; SL.count++; SL.hits = SL.hits.filter((h) => t - h < 2.2); SL.hits.push(t);
      if (SL.swell[0] + SL.swell[1] > 1.2) SL.plaster = true;
      st.gesture = null; st.sleeping = false; st.lastInput = t; st.held = false;
      api.face(SL.hits.length >= 4 ? { eyes: 'dizzy', mouth: 'wobble', brows: [0.15, 0.15] } : { eyes: 'squint', mouth: Math.random() < 0.5 ? 'o' : 'wobble', brows: [-0.12, -0.12] }, 650);
    },
    get slapState() { return SL; },
    debugPose(arm, side = st.cupSide, time = 30, neck = [0, 0, 0]) { st.gesture = { arm, face: {}, neck, beats: [], time }; st.gName = 'debug'; st.gStart = now(); st.side = side; },
    thinking(on) { st.thinkHold = on; if (on) { st.side = st.side || 1; st.sleeping = false; } },
    spin(v) { st.spin = v; },
    get state() { return st; },
    get gestureName() { return st.gesture ? st.gName : null; },
  };

  // ------------------------------------------------------------------ per-frame update
  // ctx: { dt, t, center:{x,y}, radius }  (screen px, y down) — used to aim the gaze
  function update(dt, ctx) {
    const t = now();
    const idleFor = t - st.lastInput;
    if (!st.sleeping && idleFor > 30 && !st.held) api.sleep();

    // ---------- gesture lifetime
    let g = st.gesture, gp = 0;
    if (g) { gp = (t - st.gStart) / g.time; if (gp >= 1) { st.gesture = g = null; } }
    const env = g ? Math.min(1, gp * 6, (1 - gp) * 5) : 0;     // ease in / out of the pose

    // ---------- targets per arm
    for (const k of ['L', 'R']) {
      const arm = rig.arms[k], s = arm.s, A = S.arm[k];
      let P = REST;
      if (g?.both) P = g.both; else if (g?.arm && st.side === s) P = g.arm;
      else if (st.thinkHold && st.side === s) P = GESTURES.think.arm;
      else if (s === st.cupSide && !st.held && !(st.dance > t) && !(st.panic > t)) P = st.riding ? RAISE : HOLD;
      else if (st.riding) P = DRIVE;
      const tgt = { sh: [...P.sh], el: P.el, ex: P.ex || 0, wr: [...(P.wr || [0, 0])], hand: P.hand };
      if (P !== REST && g && env < 1) { for (let i = 0; i < 3; i++) tgt.sh[i] = lerp(REST.sh[i], tgt.sh[i], env); tgt.el = lerp(REST.el, tgt.el, env); }
      // beats: small rhythmic wiggles layered on top
      if (g && P !== REST) for (const [j, amp, f] of g.beats) {
        const w = Math.sin((t - st.gStart) * f * Math.PI) * amp * env;
        if (j === 'el') tgt.el += w; if (j === 'sh') tgt.sh[0] += w; if (j === 'wr') tgt.wr[0] += w;
      }
      // walking: arms swing in opposition while he moves between sections
      if (st.walk > 0.01 && P === REST) { const sw = Math.sin(t * 9 + (s > 0 ? 0 : Math.PI)) * 0.35 * st.walk; tgt.sh[1] += sw; tgt.sh[0] += 0.15 * st.walk; tgt.el += 0.5 * st.walk; }
      // held up in the air: flail
      if (st.held) { tgt.sh = [2.2 + Math.sin(t * 14 + s) * 0.35, 0.2, 0]; tgt.el = 0.6 + Math.sin(t * 17 + s * 2) * 0.4; tgt.hand = 'open'; }
      // dancing: alternate arms up and down
      if (st.dance > t) { const ph = Math.sin(t * 7 + (s > 0 ? 0 : Math.PI)); tgt.sh = [1.4 + ph * 1.0, 0.3, 0]; tgt.el = 1.2 - ph * 0.6; tgt.hand = 'point'; }
      if (st.panic > t) { tgt.sh = [2.6, 0.5, 0]; tgt.el = -2.6 + Math.sin(t * 22 + s) * 0.25; tgt.hand = 'open'; }
      if (st.sleeping && !g) { tgt.sh = [0.08, 0.2, 0]; tgt.el = 0.25; tgt.hand = 'rest'; }
      if (st.reaction === 'sulk' && st.reactionUntil > t) { tgt.sh = [0.55, 0.9, 0]; tgt.el = -2.3; tgt.hand = 'fist'; }

      const H = HANDS[tgt.hand] || HANDS.rest, k1 = st.held ? 18 : 10;
      for (let i = 0; i < 3; i++) A.sh[i] = damp(A.sh[i], tgt.sh[i], k1, dt);
      A.el = damp(A.el, tgt.el, k1, dt); A.ex = damp(A.ex, tgt.ex, k1, dt); A.wr[0] = damp(A.wr[0], tgt.wr[0], k1, dt); A.wr[1] = damp(A.wr[1], tgt.wr[1], k1, dt);
      for (let i = 0; i < 4; i++) A.curl[i] = damp(A.curl[i], H.curl[i], 14, dt);
      A.thumb = damp(A.thumb, H.thumb, 14, dt); A.spread = damp(A.spread, H.spread, 14, dt);

      // apply (mirror by side)
      arm.shoulder.rotation.set(A.sh[1], A.sh[2] * s, A.sh[0] * s, 'XYZ');
      arm.elbow.rotation.set(A.ex, 0, A.el * s);      // ex: bend forward (toward the viewer)
      arm.wrist.rotation.set(A.wr[0], 0, A.wr[1] * s);
      arm.fingers.forEach((f, i) => { const idx = s > 0 ? i : 3 - i; f.rotation.x = A.curl[3 - idx] ; f.rotation.z = (i - 1.5) * 0.12 * A.spread * s; });
      arm.thumb.rotation.set(0.3, 0, (-0.6 - A.thumb) * -s);
    }

    // ---------- face
    const swollen = SL.swell[0] + SL.swell[1] > 1;
    const face = st.faceTmp && st.faceUntil > t ? st.faceTmp : swollen && !g ? { eyes: 'open', mouth: 'wobble', brows: [0.1, 0.1] } : g?.face ? { ...FACES.idle, ...g.face } : st.thinkHold ? { ...FACES.idle, ...GESTURES.think.face } : st.riding ? FACES.riding : st.sleeping ? { eyes: 'closed', mouth: 'flat' } : FACES.idle;
    if (st.faceTmp && st.faceUntil <= t) st.faceTmp = null;
    let mouth = face.mouth || 'smile';
    if (st.talkUntil > t && !st.sleeping) mouth = Math.sin(t * 22) > 0 ? 'laugh' : 'o';
    for (const [k, m] of Object.entries(rig.mouths)) m.visible = k === mouth;
    // blink
    if (t > st.blinkAt) { st.blinking = 0.13; st.blinkAt = t + rand(2.2, 5.5) * (Math.random() < 0.15 ? 0.2 : 1); }
    st.blinking = Math.max(0, st.blinking - dt);
    const eyeState = face.eyes || 'open';
    for (const e of rig.eyes) {
      for (const [k, m] of Object.entries(e.states)) m.visible = k === eyeState;
      if (eyeState === 'open') e.open.scale.y = st.blinking > 0 ? 0.12 : (st.panic > t ? 1.5 : 1.18) * (1 - SL.swell[e === rig.eyes[0] ? 0 : 1] * 0.6);
      if (eyeState === 'dizzy') e.states.dizzy.rotation.z = t * 8 * (e === rig.eyes[0] ? 1 : -1);
    }
    const bt = face.brows || [0, 0];
    S.brows[0] = damp(S.brows[0], bt[0], 12, dt); S.brows[1] = damp(S.brows[1], bt[1], 12, dt);
    rig.brows.forEach((b, i) => { const s = i ? 1 : -1; b.position.y = 0.33 + Math.abs(S.brows[i]) * 0.3 * Math.sign(S.brows[i]) + (st.sleeping ? -0.03 : 0); b.rotation.z = Math.PI / 2 + S.brows[i] * 2.2 * s * -1; });
    const blush = face.eyes === 'happy' || st.held || st.reaction === 'poke' && st.reactionUntil > t;
    rig.cheeks.forEach((c, i) => { const w = SL.swell[i]; c.visible = blush || w > 0.08; c.scale.set(1.2 * (1 + w * 1.8), 0.7 * (1 + w * 1.6), 0.3); });

    // ---------- gaze & neck: look at a target (pointer, a highlighted element, or forward)
    let gx = 0, gy = 0;
    const target = st.look && st.lookUntil > t ? st.look : st.pointer;
    if (face.gaze) { gx = face.gaze[0] * (st.side || 1); gy = face.gaze[1]; }
    else if (target && ctx.center) {
      const dx = target.x - ctx.center.x, dy = target.y - ctx.center.y, d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / (ctx.radius * 6));
      gx = (dx / d) * k; gy = (-dy / d) * k;
    }
    if (st.sleeping) { gx = 0; gy = -0.4; }
    S.gaze[0] = damp(S.gaze[0], gx, 8, dt); S.gaze[1] = damp(S.gaze[1], gy, 8, dt);
    rig.eyes.forEach((e) => { e.g.position.x = (e === rig.eyes[0] ? -0.34 : 0.34) + S.gaze[0] * 0.07; e.g.position.y = 0.04 + S.gaze[1] * 0.05; });

    const gn = g?.neck || (st.thinkHold ? GESTURES.think.neck : [0, 0, 0]);
    const ne = g ? env : st.thinkHold ? 1 : 0;
    const nt = [gn[0] * ne - S.gaze[1] * 0.18, gn[1] * ne + S.gaze[0] * 0.32, gn[2] * ne * (g?.arm || st.thinkHold ? st.side : 1) + Math.sin(t * 0.7) * 0.03 * st.calm];
    if (st.sleeping) { nt[0] = 0.28; nt[2] = 0.18; }
    if (st.dance > t) nt[2] = Math.sin(t * 7) * 0.2;
    if (st.reaction === 'poke' && st.reactionUntil > t) nt[0] = -0.3;
    if (st.reaction === 'sneeze' && st.reactionUntil > t) nt[0] = (st.reactionUntil - t > 0.3 ? -0.3 : 0.45);
    for (let i = 0; i < 3; i++) S.neck[i] = damp(S.neck[i], nt[i], st.reaction ? 16 : 7, dt);
    if (st.reaction && st.reactionUntil < t) st.reaction = null;
    rig.neck.rotation.set(S.neck[0], S.neck[1], S.neck[2]);
    S.duck = damp(S.duck, (g?.duck || 0) * env, 10, dt); rig.neck.position.y = -0.78 - S.duck;     // ducks his head down to the mug
    // ---------- slap: springy jolt, swelling, bump, plaster, stars
    for (let i = 0; i < 3; i++) { SL.v[i] += (-SL.jolt[i] * 140 - SL.v[i] * 11) * dt; SL.jolt[i] += SL.v[i] * dt; if (Math.abs(SL.jolt[i]) < 1e-4 && Math.abs(SL.v[i]) < 1e-3) { SL.jolt[i] = 0; SL.v[i] = 0; } }
    rig.neck.rotation.x += SL.jolt[0]; rig.neck.rotation.y += SL.jolt[1]; rig.neck.rotation.z += SL.jolt[2];
    if (t - SL.last > 2.5) for (let i = 0; i < 2; i++) SL.swell[i] = Math.max(0, SL.swell[i] - 0.03 * dt);     // heals over ~30 s
    if (SL.swell[0] + SL.swell[1] < 0.05) SL.plaster = false;
    rig.puffs.forEach((p, i) => { const w = SL.swell[i]; p.visible = w > 0.02; p.scale.set(0.12 + w * 0.42, 0.1 + w * 0.36, 0.1 + w * 0.32); p.position.x = (i ? 1 : -1) * (0.62 + w * 0.12); });
    const sw = (SL.swell[0] + SL.swell[1]) / 2;
    rig.bump.visible = sw > 0.45; rig.bump.scale.set(Math.min(0.11, (sw - 0.45) * 0.3 + 0.04), Math.min(0.09, (sw - 0.45) * 0.25 + 0.035), 0.05);
    rig.plaster.visible = SL.plaster;
    const dizzy = SL.hits.filter((h) => t - h < 2.2).length >= 3 || t - SL.last < 1.2 && SL.hits.length >= 3;
    rig.stars.visible = dizzy; if (dizzy) rig.stars.rotation.y = t * 5;

    // ---------- whole body: breathing, walking lean, hops, dancing, being held
    const busy = g || t - SL.last < 3 || st.held || st.riding || st.thinkHold || st.talkUntil > t || st.dance > t || st.walk > 0.01 || idleFor < 6;
    st.calm = damp(st.calm, busy ? 1 : 0, 1.5, dt); if (st.calm < 0.02) st.calm = 0;
    const breathe = Math.sin(t * 2.1) * 0.012 * st.calm;
    let bx = 0, by = breathe * 2, rz = -st.lean * 0.25, sq = 1;
    if (st.walk > 0.01) { by += Math.abs(Math.sin(t * 9)) * 0.12 * st.walk; }
    if (g) for (const [j, amp, f] of g.beats) { if (j === 'hop') by += Math.abs(Math.sin((t - st.gStart) * f * Math.PI)) * amp * 2 * env; if (j === 'shrug') by += Math.max(0, Math.sin((t - st.gStart) * f * Math.PI)) * amp * env; }
    if (st.dance > t) { bx = Math.sin(t * 3.5) * 0.18; rz += Math.sin(t * 7) * 0.08; by += Math.abs(Math.sin(t * 7)) * 0.1; }
    if (st.panic > t) { bx = Math.sin(t * 40) * 0.05; }
    const hic = t - st.hiccupAt; if (hic < 0.4) { by += Math.sin(hic / 0.4 * Math.PI) * 0.3; sq = 1 + Math.sin(hic / 0.4 * Math.PI) * 0.06; }
    if (st.held) rz = st.spin;
    S.bodyPos[0] = damp(S.bodyPos[0], bx, 10, dt); S.bodyPos[1] = damp(S.bodyPos[1], by, 14, dt);
    S.body[2] = damp(S.body[2], rz, st.held ? 20 : 8, dt); S.squash = damp(S.squash, sq, 20, dt);
    rig.body.position.set(S.bodyPos[0] + SL.jolt[1] * 0.06, S.bodyPos[1], 0); rig.body.rotation.z = S.body[2];
    // legs: stride while walking/hopping, kick while held, bounce while dancing
    rig.legs.forEach((L, i) => {
      const ph = i ? Math.PI : 0;
      let hx = Math.sin(t * 9 + ph) * 0.55 * st.walk, kx = Math.max(0, Math.sin(t * 9 + ph + 1.2)) * 0.7 * st.walk;
      if (st.held) { hx = Math.sin(t * 12 + ph) * 0.6; kx = 0.5 + Math.sin(t * 12 + ph) * 0.4; }
      if (st.dance > t) { hx = Math.sin(t * 7 + ph) * 0.35; kx = Math.max(0, Math.sin(t * 7 + ph)) * 0.6; }
      L.hip.rotation.x = damp(L.hip.rotation.x, -hx, 14, dt); L.knee.rotation.x = damp(L.knee.rotation.x, kx, 14, dt);
    });
    rig.torso.scale.set(1 + breathe * 0.6, S.squash + breathe, 1);

    // ---------- outfit pop-in / pop-out
    st.pops = st.pops.filter((p) => {
      const k = Math.min(1, (t - p.t0) / p.dur), e = p.to > p.from ? 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2) : k * k;
      p.it.scale.setScalar(Math.max(0.01, lerp(p.from, p.to, e)));
      if (k >= 1) { if (p.hide) p.it.visible = false; return false; } return true;
    });
  }

  return { ...api, update };
}

export const GESTURE_NAMES = Object.keys(GESTURES);
