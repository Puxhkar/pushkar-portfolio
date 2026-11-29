// Slap mode check: enter, slap N times on alternating cheeks, screenshot at milestones.
import puppeteer from 'puppeteer-core';
const out = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const logs = []; p.on('pageerror', (e) => logs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' }); await p.waitForFunction(() => !document.getElementById('boot'), { timeout: 20000 }); await sleep(2500);
await p.evaluate(() => window.pushkar.slap()); await sleep(600);
const head = await p.evaluate(() => { const r = document.querySelector('.mascot-hit').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.33, w: r.width }; });
let n = 0;
const slapN = async (k, gap = 220) => { for (let i = 0; i < k; i++) { const s = n % 2 ? 1 : -1; await p.mouse.click(head.x + s * head.w * 0.22, head.y); n++; await sleep(gap); } };
await slapN(3, 350); await sleep(300); await p.screenshot({ path: out + '_3.png' });
await slapN(7, 180); await sleep(50); await p.screenshot({ path: out + '_10mid.png' });
await sleep(1200); await p.screenshot({ path: out + '_10.png' });
await slapN(12, 260); await sleep(1500); await p.screenshot({ path: out + '_22.png' });
logs.push('stats ' + JSON.stringify(await p.evaluate(() => window.pushkar.slapStats())));
console.log(logs.join('\n'));
await b.close();
