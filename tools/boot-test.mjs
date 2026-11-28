// Loader check: screenshots at fixed times after navigation (first paint → run → leap → landed).
import puppeteer from 'puppeteer-core';
const [, , out, url = 'http://127.0.0.1:5180/', w = '1440', h = '900'] = process.argv;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); const mob = +w < 600; await p.setViewport({ width: +w, height: +h, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
const logs = []; p.on('pageerror', (e) => logs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
const t0 = Date.now(); p.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {});
const at = async (ms, name) => { const d = ms - (Date.now() - t0); if (d > 0) await new Promise((r) => setTimeout(r, d)); await p.screenshot({ path: `${out}_${name}.png` }).catch((e) => logs.push('shot ' + e.message)); logs.push(`${name} @${Date.now() - t0}ms boot=${await p.evaluate(() => !!document.getElementById('boot')).catch(() => '?')}`); };
await at(400, 'a'); await at(1500, 'c'); await at(1850, 'd'); await at(2400, 'e'); await at(4200, 'f');
console.log(logs.join('\n'));
await b.close();
