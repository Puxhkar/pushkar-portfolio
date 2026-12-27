import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// the loading screen (inline in index.html) holds the hero animations back until it lifts
const boot = document.getElementById('boot');
const booted = boot ? new Promise((res) => addEventListener('boot:done', res, { once: true })) : Promise.resolve();
// play a reveal tween now, or — if it's in the hero and the loader is still up — right after the loader lifts
const gate = (el, tween) => { if (boot && el.closest('.hero')) { tween.pause(); booted.then(() => tween.play()); } return tween; };

// ------------------------------------------------------------------ smooth scroll, driven by GSAP's ticker so everything stays in sync
const lenis = reduced ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
// the header turns solid once you've scrolled (see .scrolled in style.css)
const markScrolled = () => document.documentElement.classList.toggle('scrolled', scrollY > 30);
addEventListener('scroll', markScrolled, { passive: true }); markScrolled();
document.querySelectorAll('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (!id?.startsWith('#')) return;
  const el = id === '#top' ? document.body : document.querySelector(id); if (!el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 }); else el.scrollIntoView();
}));

// ------------------------------------------------------------------ header colour follows the section underneath it
document.querySelectorAll('[data-theme]').forEach((sec) => {
  ScrollTrigger.create({ trigger: sec, start: 'top 48px', end: 'bottom 48px', onToggle: ({ isActive }) => { if (isActive) document.documentElement.dataset.head = sec.dataset.theme; } });
});

// ------------------------------------------------------------------ text reveals
document.fonts.ready.then(() => {
  document.querySelectorAll('[data-split]').forEach((el) => {
    const words = el.dataset.split === 'words';
    SplitText.create(el, {
      type: words ? 'lines,words' : 'lines,words,chars', linesClass: 'split-line', wordsClass: 'split-word', autoSplit: true, mask: 'lines',
      aria: words ? 'none' : 'auto',     // paragraphs can't carry aria-label; split words still read naturally
      onSplit: (self) => {
        if (reduced) return;
        const hero = boot && el.closest('.hero');
        return gate(el, gsap.from(words ? self.words : self.chars, {
          yPercent: words ? 100 : 110, rotate: words ? 0 : 6, opacity: words ? 0 : 1, duration: words ? 0.8 : 0.9, ease: 'power4.out',
          stagger: words ? 0.018 : 0.014, ...(hero ? {} : { scrollTrigger: { trigger: el, start: 'top 85%', once: true } }),
        }));
      },
    });
  });
  ScrollTrigger.refresh();
});

if (!reduced) {
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    const hero = boot && el.closest('.hero');
    gate(el, gsap.from(el, { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out', delay: hero ? 0.35 : 0, ...(hero ? {} : { scrollTrigger: { trigger: el, start: 'top 88%', once: true } }) }));
  });
  gsap.utils.toArray('[data-reveal-group]').forEach((el) => {
    gsap.from(el.children, { y: 44, opacity: 0, rotate: -1.5, duration: 0.8, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });
  // device frames drift at different speeds
  gsap.utils.toArray('[data-parallax]').forEach((el) => {
    const k = parseFloat(el.dataset.parallax || '0.06') || 0.06;
    gsap.fromTo(el, { yPercent: k * 60 }, { yPercent: -k * 60, ease: 'none', scrollTrigger: { trigger: el.closest('.media') || el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // the skills marquee leans into your scroll speed
  const rows = gsap.utils.toArray('.marquee__row');
  ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onUpdate: (s) => {
    const v = gsap.utils.clamp(-1, 1, s.getVelocity() / 2500);
    rows.forEach((r) => gsap.to(r, { skewX: v * -6, duration: 0.4, overwrite: true }));
  } });
}

// counters
document.querySelectorAll('[data-count]').forEach((el) => {
  const n = +el.dataset.count, o = { v: 0 };
  ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(o, { v: n, duration: 1.4, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } }) });
});

// videos only play while visible
document.querySelectorAll('video').forEach((v) => {
  new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.2 }).observe(v);
});

// ------------------------------------------------------------------ the mascot (WebGL); the page works fine without it
let mascot = null;
window.__site = { lenis, mascot, ScrollTrigger };
const webgl = !!document.createElement('canvas').getContext('webgl2');
const startMascot = () => import('./mascot/index.js').then(({ createMascotLayer }) => { mascot = window.__site.mascot = createMascotLayer({ loader: !!boot }); return mascot; })
  .catch((err) => { console.warn('Mascot disabled:', err); document.documentElement.classList.add('no-mascot'); return null; });
if (!webgl) document.documentElement.classList.add('no-mascot');
addEventListener('load', () => { ScrollTrigger.refresh(); mascot?.measure(); });

if (boot) runBoot();
else if (webgl) {
  // no loader: wait for the page to finish loading, then wake him up when the browser is idle
  const go = () => (window.requestIdleCallback ? requestIdleCallback(startMascot, { timeout: 1200 }) : setTimeout(startMascot, 200));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

// ------------------------------------------------------------------ loading screen: he runs while things load, then leaps into place
function runBoot() {
  lenis?.stop();
  const pctEl = boot.querySelector('.boot__text b'), bar = boot.querySelector('.boot__bar i'), runner = boot.querySelector('.boot__runner');
  const shown = { v: 0 }; let target = 8;
  const paint = () => { const v = Math.round(shown.v); pctEl.textContent = `${v}%`; bar.style.width = `${v}%`; boot.setAttribute('aria-valuenow', v); };
  const bump = (v) => { target = Math.max(target, v); gsap.to(shown, { v: target, duration: 0.35, ease: 'power1.out', onUpdate: paint, overwrite: true }); };
  bump(12);
  const timeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
  const fonts = timeout(document.fonts.ready, 2500).then(() => bump(40));
  const loaded = timeout(new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }))), 5000).then(() => bump(70));
  const him = webgl ? startMascot().then((m) => { bump(85); return m && new Promise((r) => { const wait = () => (m.ready ? r(m) : requestAnimationFrame(wait)); wait(); }); }) : Promise.resolve(null);
  const minShow = new Promise((r) => setTimeout(r, reduced ? 0 : 900));       // long enough to see him run, short enough to feel instant
  Promise.all([fonts, loaded, him, minShow]).then(([, , m]) => { bump(100); setTimeout(() => leap(m), 260); });
  setTimeout(() => { if (document.getElementById('boot')) leap(mascot); }, 8000);          // never hang on a slow network

  let leapt = false;
  function leap(m) {
    if (leapt) return; leapt = true;
    const done = () => {
      boot.remove(); document.documentElement.classList.remove('booting'); lenis?.start();
      ScrollTrigger.refresh(); dispatchEvent(new Event('boot:done'));
    };
    if (!m || reduced) { m?.land(); gsap.to(boot, { opacity: 0, duration: 0.35, onComplete: done }); return; }
    m.measure();
    // aim the runner's head at the live mascot's head: wherever he stands right now (hero, or wherever the page is scrolled to)
    const t = m.heroTarget(), r = runner.getBoundingClientRect(), unit = r.height / 5.4;        // the sprite frame spans 5.4 head-radius units
    const hx = r.left + r.width / 2, hy = r.top + r.height * 0.306;
    const k = t.r / unit, dx = t.x - hx, dy = t.y - hy;
    boot.querySelectorAll('.boot__dust, .boot__lines').forEach((el) => { el.style.animation = 'none'; el.style.opacity = '0'; });
    boot.querySelectorAll('.boot__text, .boot__ground').forEach((el) => gsap.to(el, { opacity: 0, duration: 0.2 }));   // wheels keep spinning mid-air
    const tl = gsap.timeline({ onComplete: () => { m.land({ helmet: true }); gsap.to(boot, { opacity: 0, duration: 0.3, ease: 'power1.out', onComplete: done }); gsap.set(runner, { opacity: 0 }); } });
    tl.to(runner, { x: dx, duration: 0.78, ease: 'power1.inOut' }, 0)
      .to(runner, { y: Math.min(dy, 0) - Math.max(120, innerHeight * 0.18), duration: 0.38, ease: 'power2.out' }, 0)
      .to(runner, { y: dy, duration: 0.4, ease: 'power2.in' }, 0.38)
      .to(runner, { scale: k, duration: 0.78, ease: 'power1.inOut' }, 0)
      .to(runner, { rotate: dx > 0 ? 8 : -8, duration: 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0.1);
  }
}
