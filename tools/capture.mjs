// Capture helper: screenshots and screen recordings of pages, used to make the project media.
//   node tools/capture.mjs shot  <url> <out.png> [width] [height] [waitMs] [scrollY]
//   node tools/capture.mjs video <url> <out.webm> <width> <height> <stepsJson>
import puppeteer from 'puppeteer-core';

const [, , mode, url, out, w = '1440', h = '900', a = '2500', b = '0', js = ''] = process.argv;
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'],
});
const page = await browser.newPage();
const mobile = +w < 600;
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: mobile ? 3 : 1.5, isMobile: mobile, hasTouch: mobile });
if (mobile) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 }).catch(() => {});

if (mode === 'shot') {
  await sleep(+a);
  if (js) { await page.evaluate(js).catch(() => {}); await sleep(1200); }
  if (+b) { await page.evaluate((y) => window.scrollTo(0, y), +b); await sleep(1200); }
  await page.screenshot({ path: out });
} else {
  // steps: [["wait", ms] | ["eval", js] | ["down", key] | ["up", key]]
  const steps = JSON.parse(a);
  try { await page.waitForFunction(() => !document.getElementById('loader'), { timeout: 120000 }); } catch { /* */ }
  await sleep(800);
  let rec = null;
  for (const [k, v] of steps) {
    if (k === 'rec') rec = await page.screencast({ path: out });
    if (k === 'wait') await sleep(v);
    if (k === 'eval') await page.evaluate(v);
    if (k === 'down') await page.keyboard.down(v);
    if (k === 'up') await page.keyboard.up(v);
  }
  if (rec) await rec.stop();
}
await browser.close();
