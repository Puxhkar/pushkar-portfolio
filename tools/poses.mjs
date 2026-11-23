// Pose sheet: hero mascot in each pose, cropped side by side.
import puppeteer from 'puppeteer-core';
const out = process.argv[2], list = (process.argv[3] || 'rest,sip,think,thumbs,wave,cheer').split(',');
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 3500));
let i = 0;
for (const pose of list) {
  if (pose !== 'rest') await p.evaluate((n) => window.pushkar[n]?.(), pose);
  await new Promise((r) => setTimeout(r, pose === 'rest' ? 200 : 900));
  await p.screenshot({ path: `${out}_${i++}.png`, clip: { x: 860, y: 260, width: 520, height: 640 } });
}
await b.close();
