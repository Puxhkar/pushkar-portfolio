// Try several arm poses on the cup arm and photograph each (dev helper).
import puppeteer from 'puppeteer-core';
const out = process.argv[2], poses = JSON.parse(process.argv[3]);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 3800));
await p.evaluate(() => { document.querySelector('.mascot-bubble').style.display = 'none'; });
let i = 0;
for (const [sh, el, wr, ex, neck] of poses) {
  await p.evaluate((sh, el, wr, ex, neck) => window.pushkar._pose(sh, el, wr, ex, neck), sh, el, wr || [0, 0], ex || 0, neck || [0, 0, 0]);
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `${out}_${i++}.png`, clip: { x: 900, y: 300, width: 480, height: 600 } });
}
await b.close();
