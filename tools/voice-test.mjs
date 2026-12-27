// Voice assistant check with a fake microphone (Chrome plays a WAV file as the mic input).
//   node tools/voice-test.mjs <outPrefix> <question.wav>
import puppeteer from 'puppeteer-core';
const [, , out, wav] = process.argv;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--hide-scrollbars', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const logs = [];
p.on('pageerror', (e) => logs.push('pageerror ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push('console ' + m.text()); });
p.on('response', async (r) => { if (/\/api\/(stt|tts|chat)/.test(r.url())) { let body = ''; try { body = (r.headers()['content-type'] || '').includes('json') ? JSON.stringify(await r.json()) : `${r.headers()['content-type']} ${(await r.buffer()).length}B`; } catch {} logs.push(`${r.url().split('/api/')[1]} ${r.status()} ${body}`); } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// test hook: the "microphone" plays the question WAV (Chrome's file-based fake mic is unreliable headless)
const wavB64 = (await import('node:fs')).readFileSync(wav).toString('base64');
await p.evaluateOnNewDocument((b64) => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => {
    if (!window.__fakeMic) return real(c);
    const ctx = new AudioContext(); await ctx.resume();
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const buf = await ctx.decodeAudioData(bytes.buffer);
    const src = ctx.createBufferSource(); src.buffer = buf; const dst = ctx.createMediaStreamDestination(); src.connect(dst); src.start(ctx.currentTime + 0.2);
    return dst.stream;
  };
}, wavB64);
await p.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle0' });
await p.evaluate(() => { try { localStorage.removeItem('mp-voice-consent'); } catch {} });
await p.reload({ waitUntil: 'networkidle0' });
await p.waitForFunction(() => !document.getElementById('boot'), { timeout: 20000 });
await p.waitForFunction(() => { const c = document.querySelector('.voice-card'); return c && !c.hidden; }, { timeout: 15000 });
await sleep(700); await p.screenshot({ path: out + '_card.png' });
await p.click('.voice-card [data-yes]'); await sleep(3500);
await p.screenshot({ path: out + '_intro.png' });
await p.evaluate(() => { const f = window.fetch; window.fetch = async (u, o) => { if (String(u).includes('/api/stt')) { const ab = await o.body.arrayBuffer(); let s = ''; new Uint8Array(ab).forEach((x) => { s += String.fromCharCode(x); }); window.__wav = btoa(s); } return f(u, o); }; });
await p.evaluate(() => { window.__fakeMic = true; });
await p.keyboard.down('Meta'); await sleep(1200); await p.screenshot({ path: out + '_listen.png' });
await sleep(2300); await p.keyboard.up('Meta');
await sleep(6000); await p.screenshot({ path: out + '_answer.png' });
logs.push('bubble: ' + await p.evaluate(() => document.querySelector('.mascot-chat__q')?.textContent + ' || ' + document.querySelector('.mascot-bubble__text')?.textContent));
const w = await p.evaluate(() => window.__wav || '');
if (w) (await import('node:fs')).writeFileSync(out + '_sent.wav', Buffer.from(w, 'base64'));
console.log(logs.join('\n'));
await b.close();
