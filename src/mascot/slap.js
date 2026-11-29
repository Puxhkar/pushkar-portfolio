import { gsap } from 'gsap';
import { siHtml5, siCss, siJavascript, siTypescript, siPython, siReact, siNextdotjs, siTailwindcss, siNodedotjs, siExpress, siPostgresql, siPrisma, siMysql, siMongodb, siThreedotjs, siBlender, siGsap, siGit, siVercel, siClerk, siGooglegemini } from 'simple-icons';
import { SKILLS } from './knowledge.js';

// =====================================================================================================
// 👋 Slap mode ("kick the buddy" style). Every click/tap on Mini Pushkar is a slap: a cartoon hand swings
// in, a comic burst pops, his head jolts, his face swells on that side — and one of Pushkar's skills
// flies out as an icon that bounces and piles up at the bottom of the screen.
// =====================================================================================================

const ICONS = { siHtml5, siCss, siJavascript, siTypescript, siPython, siReact, siNextdotjs, siTailwindcss, siNodedotjs, siExpress, siPostgresql, siPrisma, siMysql, siMongodb, siThreedotjs, siBlender, siGsap, siGit, siVercel, siClerk, siGooglegemini };
const rand = (a, b) => a + Math.random() * (b - a);
const WORDS = ['SLAP!', 'POW!', 'WHAP!', 'SMACK!', 'BAM!', 'THWACK!'];
const HAND = `<svg viewBox="0 0 120 150" aria-hidden="true"><g fill="#f8f4ee" stroke="#0d0d0f" stroke-width="6" stroke-linejoin="round">
  <rect x="22" y="58" width="76" height="70" rx="26"/><rect x="24" y="14" width="17" height="62" rx="8.5"/><rect x="44" y="4" width="17" height="70" rx="8.5"/>
  <rect x="64" y="8" width="17" height="66" rx="8.5"/><rect x="84" y="22" width="16" height="56" rx="8"/><rect x="2" y="70" width="40" height="17" rx="8.5" transform="rotate(-38 22 78)"/>
  <rect x="30" y="122" width="60" height="22" rx="6" fill="#e3131b"/></g></svg>`;
const CURSOR = `url("data:image/svg+xml,${encodeURIComponent(HAND.replace('viewBox="0 0 120 150"', 'viewBox="0 0 120 150" width="38" height="48" xmlns="http://www.w3.org/2000/svg"'))}") 19 20, pointer`;

export function createSlap({ brain, sound, say, coffee, head, shakeEl }) {
  const root = document.documentElement;
  root.style.setProperty('--slap-cursor', CURSOR);
  const layer = document.createElement('div'); layer.className = 'slap-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const hud = document.createElement('div'); hud.className = 'slap-hud'; hud.hidden = true; hud.setAttribute('role', 'status');
  hud.innerHTML = `<b>👋 Slap mode</b><span>Slaps <b data-n>0</b></span><span>Skills <b data-k>0</b>/${SKILLS.length}</span><button type="button" data-done>Done ✕</button>`;
  document.body.append(hud);
  const nEl = hud.querySelector('[data-n]'), kEl = hud.querySelector('[data-k]');
  hud.querySelector('[data-done]').addEventListener('click', () => exit());

  const st = { active: false, slaps: 0, next: 0, unlocked: new Set(), icons: [], floor: new Map(), allDone: false };

  function enter() {
    if (st.active) return;
    st.active = true; root.classList.add('slapping'); hud.hidden = false;
    gsap.fromTo(hud, { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(2)' });
    brain.wake(); brain.face({ eyes: 'open', mouth: 'wobble', brows: [0.15, 0.15] }, 1500);
    say(st.slaps ? 'Round two? 😬 *Click me* to slap.' : 'Uh oh. Go on then — *every slap knocks a skill out of me.* 👋', { temp: true, ms: 3200 });
  }
  function exit() {
    if (!st.active) return;
    st.active = false; root.classList.remove('slapping');
    gsap.to(hud, { y: -30, opacity: 0, duration: 0.25, onComplete: () => { hud.hidden = true; } });
    // the skill pile flies off
    st.icons.splice(0).forEach((ic, i) => gsap.to(ic.el, { y: `-=${innerHeight}`, rotation: `+=${rand(-200, 200)}`, opacity: 0, duration: 0.8, delay: i * 0.02, ease: 'power2.in', onComplete: () => ic.el.remove() }));
    st.floor.clear();
    say(st.slaps ? `Ow… *${st.unlocked.size} skills* and one swollen face later. Truce? 🤕` : 'Phew. Maybe next time.', { temp: true, ms: 3000 });
  }

  // ------------------------------------------------------------------ one slap at screen point (x, y)
  function hit(x, y) {
    if (!st.active) return;
    const h = head(), side = x < h.x ? -1 : 1;                 // which side of his face got it
    const combo = brain.slapState.hits.filter((t) => performance.now() / 1000 - t < 1).length;
    const power = Math.min(1.6, 1 + combo * 0.15);
    brain.slap(side, power);
    sound.slap(Math.min(1, 0.7 + combo * 0.1));
    if (st.slaps % 3 === 1 || Math.random() < 0.15) setTimeout(() => sound.ouch(), 140);
    if (Math.random() < 0.25) coffee.spill(1, -side, 0.8);
    st.slaps++; nEl.textContent = st.slaps;

    // the hand swings in from the side and lands on his cheek
    const cx = h.x + side * h.r * 0.85, cy = h.y + h.r * 0.05;
    const hand = document.createElement('div'); hand.className = 'slap-hand'; hand.innerHTML = HAND; layer.append(hand);
    const size = Math.max(70, h.r * 1.15);
    gsap.set(hand, { width: size, height: size * 1.25, x: cx - size / 2, y: cy - size * 0.6, scaleX: side < 0 ? 1 : -1 });
    gsap.timeline({ onComplete: () => hand.remove() })
      .fromTo(hand, { xPercent: side * 130, rotation: side * -55, opacity: 1 }, { xPercent: 0, rotation: side * 10, duration: 0.1, ease: 'power3.in' })
      .to(hand, { rotation: side * 16, duration: 0.18, ease: 'power1.out' })                                   // a beat on his cheek
      .to(hand, { xPercent: side * 60, rotation: side * -25, opacity: 0, duration: 0.3, ease: 'power2.in' });
    // comic burst
    const pow = document.createElement('div'); pow.className = 'slap-pow'; pow.textContent = WORDS[Math.floor(Math.random() * WORDS.length)]; layer.append(pow);
    gsap.set(pow, { x: cx + side * size * 0.35, y: cy - size * 0.55, xPercent: -50, yPercent: -50, rotation: rand(-18, 18) });
    gsap.timeline({ onComplete: () => pow.remove() }).fromTo(pow, { scale: 0.2, opacity: 1 }, { scale: 1, duration: 0.18, ease: 'back.out(3)', delay: 0.07 }).to(pow, { opacity: 0, scale: 1.2, duration: 0.3, delay: 0.25 });
    // the whole mascot layer jolts
    if (shakeEl) gsap.fromTo(shakeEl, { x: side * 10 * power, y: -4 }, { x: 0, y: 0, duration: 0.35, ease: 'elastic.out(1, 0.3)' });

    knockOut(h, side);
    quip();
  }

  // ------------------------------------------------------------------ skills fly out of his head
  function knockOut(h, side) {
    const [name, key] = SKILLS[st.next % SKILLS.length]; st.next++;
    const icon = ICONS[key];
    const first = !st.unlocked.has(name); st.unlocked.add(name); kEl.textContent = st.unlocked.size;
    const el = document.createElement('div'); el.className = 'skill';
    el.innerHTML = `<span class="skill__badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#${icon.hex === '000000' ? '0d0d0f' : icon.hex}" d="${icon.path}"/></svg></span><span class="skill__name">${name}</span>`;
    layer.append(el);
    const size = innerWidth < 600 ? 46 : 58;
    const ic = { el, size, x: h.x, y: h.y - h.r * 0.2, vx: -side * rand(220, 620), vy: -rand(700, 1150), rot: 0, vr: rand(-540, 540), resting: false };
    st.icons.push(ic);
    if (first) sound.pop();
    gsap.fromTo(el, { scale: 0.3 }, { scale: 1, duration: 0.35, ease: 'back.out(2.5)' });
    if (st.icons.length > 42) { const old = st.icons.shift(); gsap.to(old.el, { opacity: 0, duration: 0.4, onComplete: () => old.el.remove() }); }
  }

  const LINES = {
    1: 'Ow! There goes *HTML*.', 3: 'My *JavaScript*! I needed that!', 6: 'Not *React*, that pays the bills! 😭', 9: '*Node.js* just fell out of my ear.',
    12: 'Okay, my cheek is *definitely* swollen now.', 15: '*three.js* — that one cost me sleep.', 18: 'You\'re really committed to this, huh.',
  };
  function quip() {
    const n = st.slaps;
    if (!st.allDone && st.unlocked.size === SKILLS.length) {
      st.allDone = true; sound.chime(); brain.play('cheer');
      setTimeout(() => say(`That's *all ${SKILLS.length} skills* I've got. Impressed? *Hire me* 🥲`, { temp: true, ms: 4200 }), 350);
      return;
    }
    if (LINES[n]) say(LINES[n], { temp: true, ms: 1800 });
  }

  // ------------------------------------------------------------------ physics for the skill icons (bounce, then stack in a pile)
  function update(dt) {
    if (!st.icons.length) return;
    const W = innerWidth, H = innerHeight;
    for (const ic of st.icons) {
      if (ic.resting) continue;
      ic.vy += 2300 * dt; ic.x += ic.vx * dt; ic.y += ic.vy * dt; ic.rot += ic.vr * dt;
      const r = ic.size / 2;
      if (ic.x < r) { ic.x = r; ic.vx = Math.abs(ic.vx) * 0.6; } if (ic.x > W - r) { ic.x = W - r; ic.vx = -Math.abs(ic.vx) * 0.6; }
      const bin = Math.round(ic.x / (ic.size * 0.9)), floor = H - r - 12 - (st.floor.get(bin) || 0);
      if (ic.y > floor) {
        ic.y = floor;
        if (Math.abs(ic.vy) > 260) { ic.vy = -ic.vy * 0.42; ic.vx *= 0.75; ic.vr *= 0.6; }
        else { ic.resting = true; ic.vy = 0; ic.rot = Math.round(ic.rot / 15) * 15 % 360; st.floor.set(bin, (st.floor.get(bin) || 0) + ic.size * 0.82); }
      }
      ic.el.style.transform = `translate3d(${ic.x - r}px, ${ic.y - r}px, 0) rotate(${ic.rot}deg)`;
    }
  }

  addEventListener('resize', () => { st.floor.clear(); for (const ic of st.icons) ic.resting = false; });
  return { enter, exit, hit, update, get active() { return st.active; }, get stats() { return { slaps: st.slaps, skills: st.unlocked.size } } };
}
