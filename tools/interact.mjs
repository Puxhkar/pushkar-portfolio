// Interaction check: drag the mascot, triple-click for the trick menu, and catch a hop mid-scroll.
import puppeteer from 'puppeteer-core';
const out = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const box = await p.evaluate(() => { const r = document.querySelector('.mascot-hit').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.3 }; });
// drag him up and to the left, circling (to make him dizzy)
await p.mouse.move(box.x, box.y); await p.mouse.down();
for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 4; await p.mouse.move(box.x - 160 + Math.cos(a) * 140, box.y - 120 + Math.sin(a) * 140); await sleep(16); }
await p.screenshot({ path: out + '_drag.png' });
await p.mouse.up(); await sleep(700);
await p.screenshot({ path: out + '_drop.png' });
await sleep(2200);
// triple click → trick menu
for (let i = 0; i < 3; i++) { await p.mouse.click(box.x, box.y + 40); await sleep(90); }
await sleep(600); await p.screenshot({ path: out + '_menu.png' });
// pick "dance"
await p.evaluate(() => document.querySelector('.mascot-menu button[value="dance"]').click()); await sleep(900);
await p.screenshot({ path: out + '_dance.png' });
// mid-hop between hero and about
const y = await p.evaluate(() => { const a = document.querySelector('#about').getBoundingClientRect().top + scrollY; return a - innerHeight * 0.55; });
await p.evaluate((y) => window.__site.lenis.scrollTo(y, { immediate: true }), y); await sleep(700);
await p.screenshot({ path: out + '_hop.png' });
console.log(logs.join('\n') || 'no errors');
await b.close();
