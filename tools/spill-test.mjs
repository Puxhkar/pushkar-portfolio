// Spill check: smooth-scroll hero → about → work, capture mid-flight drops, stains and the apology.
import puppeteer from 'puppeteer-core';
const out = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const logs = []; p.on('pageerror', (e) => logs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' }); await sleep(3000);
const go = (sel, dur) => p.evaluate((sel, dur) => window.__site.lenis.scrollTo(document.querySelector(sel), { duration: dur }), sel, dur);
await go('#about', 1.6); await sleep(700); await p.screenshot({ path: out + '_mid.png' });
await sleep(1900); await p.screenshot({ path: out + '_about.png' });
await go('#work', 1.6); await sleep(3200); await p.screenshot({ path: out + '_work.png' });
logs.push('stats ' + JSON.stringify(await p.evaluate(() => window.pushkar.stats())));
console.log(logs.join('\n'));
await b.close();
