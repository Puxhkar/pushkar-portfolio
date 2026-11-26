// Make the 1200×630 social preview (public/og.png) from the live hero.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 3500));
await p.evaluate(() => window.__site.mascot.say('Hey, I\'m *Pushkar*. *Click me* — ask me anything about my work!'));
await new Promise((r) => setTimeout(r, 2200));
await p.evaluate(() => { document.querySelector('.mute')?.remove(); });
await p.screenshot({ path: 'public/og.png' });
await b.close();
