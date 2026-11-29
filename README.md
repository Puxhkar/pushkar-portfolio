# Pushkar Gupta — portfolio

**Live: https://pushkar-gupta.vercel.app**

A scroll-driven portfolio with a live 3D mascot ("Mini Pushkar") that walks between sections,
changes outfit for each project, talks in speech bubbles and reacts when you poke, pet or throw him.

```bash
npm install
npm run dev      # http://127.0.0.1:5180
npm run build    # static site in dist/ (deploy anywhere, e.g. Vercel)
```

## Loading screen

`#boot` in `index.html` is inline HTML + CSS, so the red screen and Mini Pushkar driving his little GT3 RS (helmet on,
coffee held high) paint on the very first frame — the 8-frame drive cycle is a ~6 KB sprite embedded as a data URL. `main.js` tracks real progress (fonts, mascot code,
first render, page load), keeps it up for at least ~0.9 s, then the runner leaps onto the live mascot's spot — wherever
he is on the page — and the hero animates in. Regenerate the sprite after changing the character:
`node tools/sprite.mjs` (with `npm run dev` running), then re-embed `public/loader-run.png` in `index.html`.

## ☕ The coffee gag

He carries a mug (`src/mascot/coffee.js`). Jumps between sections, the Porsche ride, fast scrolling, being thrown,
cheering and dancing slosh it: drops fly out and splat into coffee stains that stick to the section they land on
(behind the text, max 26). He says sorry the first time (speech + synth sounds), looks guilty after that, sips when idle, runs dry and refills.
Tricks menu: ☕ Sip · 💦 Spill · 🧽 Clean up (console: `pushkar.sip()`, `pushkar.spill()`, `pushkar.clean()`).

## "Ask Mini Pushkar" (AI chat)

Click the mascot (or press `/`) to chat. Answers come from Claude (`claude-opus-5-5`, low effort, streamed)
through `api/chat.js`, using only the facts in `src/mascot/knowledge.js` — edit that file to change what he knows.

```bash
cp .env.example .env.local      # then put your key in ANTHROPIC_API_KEY
npm run dev                     # /api/chat works locally too (vite.config.js mounts the same handler)
```

On Vercel: add `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables. Without a key (or when a
visitor hits the rate limit) he still answers, from the same fact sheet, offline in the browser.
Guard rails in `server/chat-core.js`: 400-char questions, last 8 turns, 6 questions/min and 40/day per visitor,
`CHAT_DAILY_CAP` per server instance (in-memory — use a KV store if traffic ever grows), refusal fallback enabled.

## How it's built

| Part | Where |
|---|---|
| Page, content, sections | `index.html` |
| Styles (red / black / paper theme) | `src/style.css` |
| Smooth scroll (Lenis), text reveals (GSAP SplitText), parallax | `src/main.js` |
| The mascot, built from primitives (no model file) | `src/mascot/build.js` |
| Poses, gestures, faces, blinking, reactions | `src/mascot/brain.js` |
| Print-style dither shader (red + black + paper dots) | `src/mascot/dither.js` |
| Path between sections, bubbles, chat UI, drag/poke/shake, reactions, console tricks | `src/mascot/index.js` |
| Synthesised sounds + mute (no audio files) | `src/mascot/sound.js` |
| What he knows (chat facts + offline answers) | `src/mascot/knowledge.js` |
| Chat API (Claude, streaming, rate limits) | `api/chat.js`, `server/chat-core.js` |

## Directing the mascot from HTML

Put these attributes on any section or element — no JS changes needed:

| Attribute | Effect |
|---|---|
| `data-mascot="hero \| left \| right \| center"` | where he stands while this section is on screen |
| `data-mascot-outfit="helmet \| headset \| glasses \| gradcap \| shades \| party"` | what he wears there |
| `data-mascot-say="Text with *red words*"` | his speech bubble |
| `data-mascot-gesture="wave \| thumbs \| think \| point \| peace \| cheer \| shrug \| ears"` | plays when the element crosses the middle of the screen |
| `data-mascot-ride="porsche"` | he drives the little GT3 RS to this section instead of hopping |

Easter eggs: triple-click (or right-click, or focus + Enter) him for a trick menu; open the console and
try `pushkar.wave()`, `pushkar.dance()`, `pushkar.sneeze()`, `pushkar.vanish()`…

## Media

`public/media/` holds the project screenshots (WebP, with 800px variants) and the estate clip. `tools/capture.mjs` re-takes
screenshots of live sites, `tools/webp.mjs` makes the responsive set, `tools/og.mjs` the social preview; `tools/look.mjs`, `tools/interact.mjs` and `tools/chat-test.mjs` are headless visual checks.

Lighthouse (production build): desktop 100 / 100 / 100 / 100, mobile 98 / 100 / 100 / 100.

Credits: the Porsche in the estate clip is "Porsche 911 GT3" by ChevroletSS (CC BY 4.0).
