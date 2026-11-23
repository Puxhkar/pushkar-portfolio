// Visual check: screenshots at scroll positions + console errors.
//   node tools/look.mjs <outPrefix> <width> <height> <y1,y2,...|#sel1,#sel2> [extraJs]
import puppeteer from 'puppeteer-core';
const [, , out = '/tmp/look', w = '1440', h = '900', list = '0', extra = ''] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage();
const mobile = +w < 600;
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const logs = [];
page.on('console', (m) => { if (['error', 'warning', 'warn'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`); });
await page.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0', timeout: 60000 }).catch((e) => logs.push('goto ' + e.message));
await new Promise((r) => setTimeout(r, 2200));
if (extra) logs.push('eval→ ' + JSON.stringify(await page.evaluate(extra)));
let i = 0;
for (const pos of list.split(',')) {
  await page.evaluate((p) => {
    const y = isNaN(+p) ? (p.includes('+') ? document.querySelector(p.split('+')[0]).getBoundingClientRect().top + scrollY + +p.split('+')[1] : document.querySelector(p).getBoundingClientRect().top + scrollY) : +p;
    if (window.__site?.lenis) window.__site.lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
  }, pos);
  await new Promise((r) => setTimeout(r, 1700));
  await page.screenshot({ path: `${out}_${i++}.png` });
}
console.log(logs.slice(0, 30).join('\n') || 'no console errors');
await browser.close();
