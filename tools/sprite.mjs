// Renders tools/sprite.html in headless Chrome and writes the loader's running sprite:
//   public/loader-run.png  (palette PNG)  — and prints its size. Needs `npm run dev` running.
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage(); await p.setViewport({ width: 1100, height: 500, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.error('pageerror', e.message));
await p.goto('http://127.0.0.1:5180/tools/sprite.html', { waitUntil: 'networkidle0' });
await p.waitForFunction(() => window.__sprite, { timeout: 20000 });
const url = await p.evaluate(() => window.__sprite);
await b.close();
const png = await sharp(Buffer.from(url.split(',')[1], 'base64')).png({ palette: true, colors: 8, compressionLevel: 9, effort: 10 }).toBuffer();
writeFileSync('public/loader-run.png', png);
console.log('loader-run.png', (png.length / 1024).toFixed(1), 'KB');
