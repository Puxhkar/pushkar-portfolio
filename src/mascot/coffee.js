import * as THREE from 'three';
import { gsap } from 'gsap';

// =====================================================================================================
// ☕ The coffee gag. Mini Pushkar carries a mug everywhere; big jumps, fast scrolling, being thrown or
// cheering slosh it, drops fly out and splat onto the page as coffee stains (they stick to the section
// they land on and sit behind the text). He apologises once he lands, sips when idle, runs dry, refills.
// =====================================================================================================

const rand = (a, b) => a + Math.random() * (b - a);
const SORRY = ['Oops — *sorry!* ☕', 'Sorry sorry! I\'ll clean that up 😅', 'My bad… that was a *fresh brew*.', 'Ahh, not on the projects! *Sorry!*', 'Coffee everywhere. Classic me. 🙈'];
const MAX_STAINS = 26;

// an irregular splat outline (+ a few satellite droplets) as an SVG path
function splatPath(seed) {
  const n = 14, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 30 + Math.sin(i * 2.3 + seed) * 5 + (Math.random() - 0.5) * 9 + (i % 4 === 0 ? rand(4, 13) : 0);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; d += ` Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)},${((p[1] + q[1]) / 2).toFixed(1)}`; }
  d += ' Z';
  const drops = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => { const a = rand(0, 6.28), r = rand(40, 52), s = rand(2.5, 6); return `M${(Math.cos(a) * r - s).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} a${s},${s} 0 1,0 ${(2 * s).toFixed(1)},0 a${s},${s} 0 1,0 ${(-2 * s).toFixed(1)},0`; });
  return { blob: d, drops: drops.join(' ') };
}

export function createCoffee({ rig, brain, sound, say, canTalk, sideNow }) {
  const layer = document.createElement('div'); layer.className = 'spill-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const drops = [], stains = [];
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), qt = new THREE.Quaternion(), e = new THREE.Euler();
  const st = { level: 1, tilt: 0, tiltV: 0, lastX: 0, lastY: 0, vx: 0, ax: 0, pendingSorry: false, saidSorry: false, sorryCool: 0, refillAt: 0, nextSip: performance.now() + rand(9000, 14000), hotUntil: performance.now() + 30000, spilled: 0, lastFast: 0 };

  function cupScreen() { rig.cup.getWorldPosition(v); return { x: v.x, y: -v.y }; }

  function spill(n = 3, dir = 0, strength = 1) {
    if (st.level <= 0.04 || !rig.cup.visible) return 0;
    const c = cupScreen(), R = rig.root.scale.x;
    const count = Math.min(n, Math.ceil(st.level / 0.06));
    for (let i = 0; i < count; i++) {
      const el = document.createElement('i'); el.className = 'drop';
      const size = rand(7, 14) * Math.min(1.4, R / 110 + 0.4); el.style.width = el.style.height = `${size}px`;
      layer.append(el);
      const d = dir || (Math.random() < 0.5 ? -1 : 1);
      // fly up and out (in the direction he's moving), then land somewhere visible on the page
      const land = THREE.MathUtils.clamp(c.y - rand(-80, 260), 90, innerHeight - 40);
      drops.push({ el, size, x: c.x + rand(-6, 6), y: c.y - R * 0.15, vx: (d * rand(160, 520) + rand(-70, 70)) * strength, vy: -rand(520, 920) * strength, land, spin: rand(-8, 8), rot: 0 });
    }
    st.level = Math.max(0, st.level - count * 0.06); st.spilled += count;
    st.tiltV += (dir || 1) * -3.5;                                       // the mug jolts
    if (count) { st.pendingSorry = true; sound.splash(0.6); }
    updateCoffee();
    return count;
  }

  function stainAt(x, y, size) {
    const hit = document.elementsFromPoint(x, y).find((n) => n.matches?.('.sec, .foot')); if (!hit) return;
    const r = hit.getBoundingClientRect();
    const { blob, drops: dd } = splatPath(Math.random() * 10);
    const el = document.createElement('span'); el.className = 'stain'; el.setAttribute('aria-hidden', 'true');
    const s = size * rand(4.5, 7.5);
    Object.assign(el.style, { left: `${x - r.left - s / 2}px`, top: `${y - r.top - s / 2}px`, width: `${s}px`, height: `${s}px`, rotate: `${rand(0, 360)}deg` });
    el.innerHTML = `<svg viewBox="-60 -60 120 120"><path class="stain__ring" d="${blob}"/><path class="stain__fill" d="${blob}"/><path class="stain__fill" d="${dd}"/></svg>`;
    hit.append(el); stains.push(el);
    gsap.fromTo(el, { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.2)' });
    while (stains.length > MAX_STAINS) { const old = stains.shift(); gsap.to(old, { opacity: 0, duration: 1.2, onComplete: () => old.remove() }); }
  }

  function updateCoffee() {
    rig.coffee.visible = st.level > 0.04;
    rig.coffee.position.y = -0.12 + st.level * 0.26;
    const hot = performance.now() < st.hotUntil && st.level > 0.3;
    rig.steam.forEach((s) => { s.visible = hot; });
    if (st.level <= 0.04 && !st.refillAt) st.refillAt = performance.now() + 12000;
  }

  function refill() {
    st.level = 1; st.refillAt = 0; st.hotUntil = performance.now() + 30000; updateCoffee();
    sound.pour(); if (canTalk()) say('Refill! ☕ Now… where was I?', { temp: true, ms: 2000 });
  }

  function cleanUp() {
    stains.splice(0).forEach((el, i) => gsap.to(el, { opacity: 0, scale: 0.6, duration: 0.5, delay: i * 0.03, onComplete: () => el.remove() }));
  }

  // per frame: physics for flying drops, slosh, apologies, idle sips, refills
  function update(dt, ctx) {
    const now = performance.now();
    // flying drops
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.spin * dt;
      const stretch = 1 + Math.min(0.9, Math.abs(d.vy) / 900);
      d.el.style.transform = `translate3d(${d.x - d.size / 2}px, ${d.y - d.size / 2}px, 0) rotate(${Math.atan2(d.vy, d.vx)}rad) scale(${stretch}, ${1 / stretch})`;
      if ((d.vy > 0 && d.y >= d.land) || d.y > innerHeight + 40 || d.x < -40 || d.x > innerWidth + 40) {
        if (d.y < innerHeight && d.x > 0 && d.x < innerWidth) { stainAt(d.x, d.y, d.size); sound.splash(0.5 + d.size / 20); }
        d.el.remove(); drops.splice(i, 1);
      }
    }

    // slosh: the mug tilts against sudden sideways motion and springs back upright
    const c = cupScreen();
    const vx = (c.x - st.lastX) / Math.max(dt, 1e-3); st.ax = (vx - st.vx) / Math.max(dt, 1e-3); st.vx = vx; st.lastX = c.x; st.lastY = c.y;
    const sipping = brain.gestureName === 'sip';
    const target = sipping ? 0.75 * Math.sign(c.x - ctx.X || 1) : THREE.MathUtils.clamp(-st.ax * 0.00012, -0.55, 0.55);
    st.tiltV += (target - st.tilt) * 60 * dt; st.tiltV *= Math.exp(-9 * dt); st.tilt += st.tiltV * dt;
    // keep the mug upright in the world whatever the hand is doing, apart from the slosh tilt
    rig.cup.parent.getWorldQuaternion(q);
    qt.setFromEuler(e.set(0.32, 0, st.tilt));
    rig.cup.quaternion.copy(q.invert().multiply(qt));
    const k = 1.5; rig.cup.scale.set((sideNow() || 1) * k, k, k);     // a big, readable mug, handle on the outside

    // triggers
    if (ctx.hopRise) spill(3, ctx.dir, 1);
    if (ctx.rideStart) spill(2, -ctx.dir, 0.8);
    if (ctx.scrollV > 3800 && !ctx.hop && now - st.lastFast > 2500) { st.lastFast = now; spill(1, 0, 0.8); }

    // apologise once he's landed
    // …but only the first time: after that he just looks a bit guilty
    if (st.pendingSorry && st.saidSorry && ctx.hop < 0.12 && !ctx.ride) { st.pendingSorry = false; brain.face({ eyes: 'squint', mouth: 'wobble' }, 900); }
    if (st.pendingSorry && !st.saidSorry && ctx.hop < 0.12 && !ctx.ride && now > st.sorryCool) {
      st.pendingSorry = false; st.saidSorry = true; st.sorryCool = now + 6000;
      gsap.delayedCall(0.35, () => {
        brain.face({ eyes: 'squint', mouth: 'wobble', brows: [0.14, 0.14] }, 1600); sound.sorry();
        if (canTalk()) say(SORRY[Math.floor(Math.random() * SORRY.length)], { temp: true, ms: 2600 });
      });
    }
    // idle sips
    if (now > st.nextSip) {
      st.nextSip = now + rand(11000, 17000);
      if (ctx.idle && st.level > 0.05) { brain.play('sip', sideNow()); gsap.delayedCall(0.75, () => sound.slurp()); st.level = Math.max(0, st.level - 0.04); gsap.delayedCall(1.2, updateCoffee); }
    }
    if (st.refillAt && now > st.refillAt) refill();
  }

  updateCoffee();
  return { update, spill, cleanUp, refill, get level() { return st.level; }, get stains() { return stains.length; } };
}
