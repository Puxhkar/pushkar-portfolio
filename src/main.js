import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;


// ------------------------------------------------------------------ smooth scroll, driven by GSAP's ticker so everything stays in sync
const lenis = reduced ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 1, smoothWheel: true });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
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
        return gsap.from(words ? self.words : self.chars, {
          yPercent: words ? 100 : 110, rotate: words ? 0 : 6, opacity: words ? 0 : 1, duration: words ? 0.8 : 0.9, ease: 'power4.out',
          stagger: words ? 0.018 : 0.014, scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        });
      },
    });
  });
  ScrollTrigger.refresh();
});

if (!reduced) {
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, { y: 36, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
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
// loaded as a separate chunk so the text paints first; three.js arrives a moment later
let mascot = null;
window.__site = { lenis, mascot, ScrollTrigger };
const startMascot = () => import('./mascot/index.js').then(({ createMascotLayer }) => { mascot = window.__site.mascot = createMascotLayer(); })
  .catch((err) => { console.warn('Mascot disabled:', err); document.documentElement.classList.add('no-mascot'); });
if (document.createElement('canvas').getContext('webgl2')) {
  // wait for the page itself to finish loading, then wake him up when the browser is idle
  const go = () => (window.requestIdleCallback ? requestIdleCallback(startMascot, { timeout: 1200 }) : setTimeout(startMascot, 200));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
} else document.documentElement.classList.add('no-mascot');
addEventListener('load', () => { ScrollTrigger.refresh(); mascot?.measure(); });
