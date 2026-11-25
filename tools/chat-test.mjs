// Chat + reactions check: open chat by clicking him, ask a question, catch the Porsche ride, idle render stats.
import puppeteer from 'puppeteer-core';
const out = process.argv[2];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const logs = []; p.on('pageerror', (e) => logs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' }); await sleep(2500);
const box = await p.evaluate(() => { const r = document.querySelector('.mascot-hit').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.35 }; });
await p.mouse.click(box.x, box.y); await sleep(1500);
await p.screenshot({ path: out + '_open.png' });
await p.type('#mp-ask', 'What did you build at MindreaderBio?'); await p.keyboard.press('Enter'); await sleep(2600);
await p.screenshot({ path: out + '_answer.png' });
await p.keyboard.press('Escape'); await sleep(400);
// idle: no input for 9 s → should stop rendering
await p.mouse.move(5, 5); await sleep(300);
const s0 = await p.evaluate(() => window.pushkar.stats()); await sleep(16000); const s1 = await p.evaluate(() => window.pushkar.stats());
logs.push(`idle 16s: frames +${s1.frames - s0.frames}, rendered +${s1.rendered - s0.rendered}`);
// mid-ride between estate and kavach
const y = await p.evaluate(() => { const a = document.querySelector('#p-kavach').getBoundingClientRect().top + scrollY; return a - innerHeight * 0.55; });
await p.evaluate((y) => window.__site.lenis.scrollTo(y, { immediate: true }), y); await sleep(900);
await p.screenshot({ path: out + '_ride.png' });
// at kavach: ears
await p.evaluate(() => window.__site.lenis.scrollTo(document.querySelector('#p-kavach').getBoundingClientRect().top + scrollY + 420, { immediate: true })); await sleep(1500);
await p.evaluate(() => window.pushkar.ears()); await sleep(700);
await p.screenshot({ path: out + '_ears.png' });
console.log(logs.join('\n') || 'no errors');
await b.close();
