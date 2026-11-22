// Make the responsive WebP set from full-size sources in public/media (run after re-capturing screenshots).
//   *-desktop.webp → also *-desktop-800.webp;  *-mobile.webp → 560px wide
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const dir = 'public/media';
for (const f of readdirSync(dir).filter((f) => /-(desktop|mobile)\.webp$/.test(f))) {
  const src = `${dir}/${f}`, img = sharp(src), meta = await img.metadata();
  if (f.includes('-desktop')) await sharp(src).resize({ width: 800 }).webp({ quality: 72, effort: 6 }).toFile(src.replace('.webp', '-800.webp'));
  else if (meta.width > 560) { const buf = await sharp(src).resize({ width: 560 }).webp({ quality: 74, effort: 6 }).toBuffer(); await sharp(buf).toFile(src); }
  console.log(f, meta.width, 'x', meta.height);
}
