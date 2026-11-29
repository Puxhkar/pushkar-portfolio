import * as THREE from 'three';

// =====================================================================================================
// Mini-Pushkar: a chibi bust built entirely from primitives (no model file to download).
// Units: the head has radius 1. The group's origin is the centre of the head, so the page can place
// him by "where is his head and how big is it" in pixels.
// Colours are chosen for the dither pass: it reads luminance and "redness", not exact hues.
// =====================================================================================================

const COL = {
  skin: 0xf3cfb0, hair: 0x060607, ink: 0x0b0b0d, shirt: 0xd9161e, shirtDark: 0x8c0c11, mouth: 0x3a0608,
  tongue: 0xe2585c, white: 0xffffff, cheek: 0xe23a40, metal: 0x2a2a2e, gold: 0xe9b949,
};

// a 3-step toon ramp gives clean light/mid/shadow bands, which dither into tidy dot densities
const ramp = (() => {
  const d = new Uint8Array([120, 120, 120, 255, 196, 196, 196, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });
const flat = (color) => new THREE.MeshBasicMaterial({ color });
const M = {
  skin: toon(COL.skin), hair: toon(COL.hair), ink: flat(COL.ink), shirt: toon(COL.shirt), shirtDark: toon(COL.shirtDark),
  mouth: flat(COL.mouth), tongue: flat(COL.tongue), white: flat(COL.white), cheek: flat(COL.cheek), metal: toon(COL.metal), gold: toon(COL.gold),
  red: toon(COL.shirt), black: toon(0x1d1d22), visor: toon(0x101014),
};

const sphere = (r, mat, seg = 32) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
const capsule = (r, len, mat) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
const torusArc = (r, tube, arc, mat) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 24, arc), mat);
const group = (name, ...kids) => { const g = new THREE.Group(); g.name = name; kids.forEach((k) => k && g.add(k)); return g; };

export function buildMascot() {
  const root = group('mascot');
  const body = group('body'); root.add(body);              // sways/leans as a whole
  const neck = group('neck'); neck.position.set(0, -0.78, 0); body.add(neck);
  const head = group('head'); head.position.set(0, 0.78, 0); neck.add(head);   // head centre stays at the root origin at rest

  // ------------------------------------------------------------------ head
  const skull = sphere(1, M.skin, 48); skull.scale.set(1, 0.96, 0.92); head.add(skull);
  for (const s of [-1, 1]) { const ear = sphere(0.2, M.skin, 16); ear.scale.set(0.6, 1, 0.6); ear.position.set(s * 0.95, -0.05, -0.02); head.add(ear); }
  const nose = sphere(0.075, M.skin, 12); nose.position.set(0, -0.12, 0.92); head.add(nose);

  // hair: a cap plus tufts — short, thick and a little messy on top with a side-swept fringe
  const hair = group('hair'); head.add(hair);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.045, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair);
  cap.scale.set(1.0, 0.92, 0.96); cap.rotation.x = -0.42; cap.position.set(0, 0.06, -0.04); hair.add(cap);
  const back = sphere(0.99, M.hair, 32); back.scale.set(1.02, 0.92, 0.9); back.position.set(0, 0.04, -0.16); hair.add(back);
  // a little volume on top, swept up at the front (short, thick hair)
  const tufts = [[-0.48, 0.78, 0.42, 0.25], [-0.12, 0.9, 0.42, 0.27], [0.26, 0.86, 0.44, 0.25], [0.6, 0.66, 0.4, 0.2], [0.02, 0.98, 0.02, 0.3], [-0.5, 0.86, -0.08, 0.26], [0.5, 0.86, -0.1, 0.26]];
  const hairTufts = tufts.map(([x, y, z, r]) => { const t = sphere(r, M.hair, 16); t.position.set(x, y, z); t.scale.set(1.15, 0.72, 1); hair.add(t); return t; });
  for (const s of [-1, 1]) { const sb = capsule(0.07, 0.16, M.hair); sb.position.set(s * 0.9, 0.22, 0.3); sb.rotation.z = s * 0.15; hair.add(sb); }   // sideburns

  // ------------------------------------------------------------------ face
  const face = group('face'); head.add(face);
  const mkEye = (s) => {
    const g = group('eye'); g.position.set(s * 0.34, 0.04, 0.86);
    const open = sphere(0.13, M.ink, 20); open.scale.set(0.82, 1.18, 0.45); g.add(open);
    const glint = sphere(0.035, M.white, 8); glint.position.set(s * -0.03 + 0.03, 0.06, 0.06); open.add(glint);
    const happy = torusArc(0.11, 0.032, Math.PI, M.ink); happy.position.y = -0.02; g.add(happy);                    // ^ ^
    const closed = torusArc(0.11, 0.03, Math.PI, M.ink); closed.rotation.z = Math.PI; closed.position.y = 0.05; g.add(closed); // u u (sleepy)
    const squint = group('squint');                                                                                   // > <
    for (const a of [0.5, -0.5]) { const l = capsule(0.028, 0.14, M.ink); l.rotation.z = Math.PI / 2 + a * s; l.position.set(-s * 0.03, a * 0.1, 0); squint.add(l); }
    g.add(squint);
    const dizzy = torusArc(0.09, 0.025, Math.PI * 1.7, M.ink); g.add(dizzy);                                          // @ @
    const states = { open, happy, closed, squint, dizzy };
    return { g, open, states };
  };
  const eyes = [mkEye(-1), mkEye(1)]; eyes.forEach((e) => face.add(e.g));
  const brows = [-1, 1].map((s) => { const b = capsule(0.04, 0.2, M.hair); b.rotation.z = Math.PI / 2; b.position.set(s * 0.34, 0.33, 0.86); face.add(b); return b; });
  const cheeks = [-1, 1].map((s) => { const c = sphere(0.1, M.cheek, 12); c.scale.set(1.2, 0.7, 0.3); c.position.set(s * 0.58, -0.2, 0.74); c.visible = false; face.add(c); return c; });

  // slap damage (hidden until he gets slapped): swollen cheek puffs, a forehead bump, a plaster, dizzy stars
  const puffs = [-1, 1].map((s) => { const p = sphere(1, M.skin, 24); p.position.set(s * 0.6, -0.24, 0.5); p.scale.setScalar(0.01); p.visible = false; face.add(p); return p; });
  const bump = sphere(1, M.cheek, 16); bump.position.set(0.28, 0.56, 0.78); bump.scale.setScalar(0.01); bump.visible = false; face.add(bump);
  const plaster = group('plaster'); plaster.position.set(-0.36, 0.5, 0.86); plaster.rotation.set(-0.35, -0.3, 0.5); plaster.visible = false; face.add(plaster);
  for (const r of [0.6, -0.6]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.03), M.white); strip.rotation.z = r; plaster.add(strip);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.035), M.cheek); pad.rotation.z = r; plaster.add(pad); }
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.07 : 0.16; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const stars = group('stars'); stars.position.set(0, 1.18, 0); stars.visible = false; head.add(stars);
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.ShapeGeometry(starShape), M.white); const a = (i / 4) * Math.PI * 2; st.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.5); stars.add(st); }

  const mouth = group('mouth'); mouth.position.set(0, -0.36, 0.88); face.add(mouth);
  const smile = torusArc(0.17, 0.035, Math.PI, M.ink); smile.rotation.z = Math.PI; mouth.add(smile);
  const laugh = group('laugh');
  { const shape = new THREE.Shape(); shape.moveTo(-0.24, 0.02); shape.quadraticCurveTo(0, -0.42, 0.24, 0.02); shape.lineTo(-0.24, 0.02);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), M.mouth); laugh.add(m);
    const tg = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), M.tongue); tg.scale.set(1.3, 0.7, 1); tg.position.set(0, -0.15, 0.005); laugh.add(tg); }
  const flatM = capsule(0.03, 0.16, M.ink); flatM.rotation.z = Math.PI / 2;
  const o = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), M.mouth); o.scale.set(0.85, 1.1, 1);
  const grin = group('grin');
  { const shape = new THREE.Shape(); shape.moveTo(-0.22, 0.03); shape.quadraticCurveTo(0, -0.26, 0.22, 0.03); shape.lineTo(-0.22, 0.03);
    grin.add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), M.mouth));
    const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.06), M.white); teeth.position.set(0, -0.005, 0.004); grin.add(teeth); }
  const wobble = group('wobble');
  for (let i = 0; i < 4; i++) { const w = torusArc(0.045, 0.022, Math.PI, M.ink); w.position.x = -0.135 + i * 0.09; w.rotation.z = i % 2 ? Math.PI : 0; wobble.add(w); }
  const mouths = { smile, laugh, flat: flatM, o, grin, wobble };
  Object.values(mouths).forEach((m) => { mouth.add(m); m.visible = false; });

  // ------------------------------------------------------------------ torso (a red tee, cut off by the screen edge like a portrait bust)
  const torso = group('torso'); torso.position.set(0, -1.0, 0); body.add(torso);
  const chest = sphere(1, M.shirt, 40); chest.scale.set(1.12, 0.95, 0.74); chest.position.y = -0.78; torso.add(chest);
  const belly = sphere(1, M.shirt, 36); belly.scale.set(1.04, 0.82, 0.72); belly.position.y = -1.62; torso.add(belly);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 36), M.shirtDark); hem.rotation.x = Math.PI / 2; hem.scale.set(1.08, 0.78, 1); hem.position.y = -2.3; torso.add(hem);
  // trousers, legs and red sneakers — normally below the screen edge, they show when he jumps between sections
  const hips = sphere(1, M.black, 28); hips.scale.set(0.9, 0.42, 0.64); hips.position.y = -2.42; torso.add(hips);
  const legs = [-1, 1].map((s) => {
    const hip = group('hip'); hip.position.set(s * 0.42, -2.5, 0); torso.add(hip);
    const leg = capsule(0.29, 0.62, M.black); leg.position.y = -0.48; hip.add(leg);
    const knee = group('knee'); knee.position.y = -0.92; hip.add(knee);
    const shoe = sphere(0.33, M.red, 20); shoe.scale.set(0.95, 0.62, 1.35); shoe.position.set(0, -0.08, 0.16); knee.add(shoe);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.07, 20), M.white); sole.scale.set(0.95, 1, 1.35); sole.position.set(0, -0.27, 0.16); knee.add(sole);
    return { hip, knee };
  });
  const neckM = capsule(0.24, 0.24, M.skin); neckM.position.y = 0.06; torso.add(neckM);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 10, 28), M.shirtDark); collar.rotation.x = Math.PI / 2 - 0.3; collar.scale.set(1.15, 1, 1); collar.position.set(0, -0.08, 0.06); torso.add(collar);
  // tiny "P" badge on the chest, his initial
  const badge = group('badge'); badge.position.set(0.42, -0.6, 0.74); torso.add(badge);
  { const ring = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), M.ink); badge.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.215, 32), M.white); disc.position.z = 0.003; badge.add(disc);
    // a chunky "P": stem + rounded bowl, with the counter cut out as a hole
    const P = new THREE.Shape();
    P.moveTo(-0.1, -0.16); P.lineTo(-0.1, 0.16); P.lineTo(0.02, 0.16);
    P.absarc(0.02, 0.065, 0.095, Math.PI / 2, -Math.PI / 2, true); P.lineTo(-0.03, -0.03); P.lineTo(-0.03, -0.16); P.lineTo(-0.1, -0.16);
    const hole = new THREE.Path(); hole.moveTo(-0.03, 0.1); hole.lineTo(0.02, 0.1); hole.absarc(0.02, 0.065, 0.035, Math.PI / 2, -Math.PI / 2, true); hole.lineTo(-0.03, 0.03); hole.lineTo(-0.03, 0.1);
    P.holes.push(hole);
    const glyph = new THREE.Mesh(new THREE.ShapeGeometry(P, 12), M.ink); glyph.position.set(0.01, 0, 0.006); badge.add(glyph);
    badge.rotation.y = 0.26; }

  // ------------------------------------------------------------------ arms: shoulder → elbow → wrist → hand (+ fingers that curl)
  const mkArm = (s) => {
    const shoulder = group('shoulder'); shoulder.position.set(s * 0.98, -0.62, 0.02); torso.add(shoulder);
    const cuff = sphere(0.34, M.shirt, 20); cuff.scale.set(1, 1.1, 1); shoulder.add(cuff);
    const upper = capsule(0.25, 0.52, M.shirt); upper.position.y = -0.36; shoulder.add(upper);
    const elbow = group('elbow'); elbow.position.y = -0.78; shoulder.add(elbow);
    const fore = capsule(0.19, 0.5, M.skin); fore.position.y = -0.3; elbow.add(fore);
    const wrist = group('wrist'); wrist.position.y = -0.64; elbow.add(wrist);
    const hand = group('hand'); wrist.add(hand);
    const palm = sphere(0.21, M.skin, 20); palm.scale.set(1.05, 1, 0.62); palm.position.y = -0.14; hand.add(palm);
    const fingers = [-0.12, -0.04, 0.04, 0.12].map((x, i) => {
      const f = group('finger'); f.position.set(x * s, -0.28, 0.02); hand.add(f);
      const m = capsule(0.05, i === 0 || i === 3 ? 0.12 : 0.16, M.skin); m.position.y = -0.1; f.add(m);
      f.rotation.z = (x * s) * 0.9; return f;
    });
    const thumb = group('thumb'); thumb.position.set(-s * 0.18, -0.12, 0.05); hand.add(thumb);
    { const m = capsule(0.055, 0.14, M.skin); m.position.y = -0.11; thumb.add(m); }
    return { s, shoulder, elbow, wrist, hand, fingers, thumb };
  };
  const arms = { L: mkArm(-1), R: mkArm(1) };

  // ------------------------------------------------------------------ outfits (hidden until a section asks for one)
  const items = {};
  const helmet = group('helmet');            // racing helmet for the Porsche project
  { // open-face racing helmet: red shell over the top and sides, black centre stripe, peak visor above the eyes
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.17, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), M.red); shell.rotation.x = -0.58; shell.position.set(0, 0.02, -0.04); helmet.add(shell);
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.185, 40, 6, Math.PI / 2 - 0.13, 0.26, 0, Math.PI * 0.6), M.black); stripe.rotation.x = -0.58; stripe.position.set(0, 0.02, -0.04); helmet.add(stripe);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 4, Math.PI / 2 - 1.0, 2.0, 1.17, 0.16), M.visor); visor.scale.set(1, 1, 1.1); visor.position.set(0, 0.0, 0.0); helmet.add(visor);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 6, 40, Math.PI * 0.8), M.black); strap.rotation.set(Math.PI / 2 + 0.45, 0, Math.PI * 0.1 + Math.PI); strap.position.set(0, -0.62, 0.12); strap.scale.set(1, 0.7, 1); helmet.add(strap); }
  items.helmet = helmet;
  const headset = group('headset');          // call-centre headset for Kavach
  { const band = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.085, 10, 40, Math.PI), M.red); band.position.set(0, 0.0, 0.05); band.rotation.x = -0.12; headset.add(band);
    for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 24), M.black); cup.rotation.z = Math.PI / 2; cup.position.set(s * 1.08, -0.05, 0); headset.add(cup);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 24), M.red); pad.rotation.z = Math.PI / 2; pad.position.set(s * 1.14, -0.05, 0); headset.add(pad); }
    const boom = capsule(0.035, 0.75, M.black); boom.position.set(-0.85, -0.45, 0.45); boom.rotation.set(0.9, 0, -0.95); headset.add(boom);
    const mic = sphere(0.09, M.red, 12); mic.position.set(-0.45, -0.68, 0.85); headset.add(mic); }
  items.headset = headset;
  const glasses = group('glasses');          // smart specs for Splitr.AI (the money-maths one)
  { for (const s of [-1, 1]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 28), M.ink); rim.position.set(s * 0.34, 0.04, 0.97); glasses.add(rim); }
    const bridge = capsule(0.025, 0.12, M.ink); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, 0.08, 1.0); glasses.add(bridge);
    for (const s of [-1, 1]) { const arm = capsule(0.025, 0.5, M.ink); arm.rotation.x = Math.PI / 2; arm.position.set(s * 0.58, 0.08, 0.68); glasses.add(arm); } }
  items.glasses = glasses;
  const gradcap = group('gradcap');          // graduation cap for StudentCodeBox
  { const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.38, 28), M.black); crown.position.y = 0.95; gradcap.add(crown);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 1.75), M.black); board.position.y = 1.16; board.rotation.y = Math.PI / 4; gradcap.add(board);
    const button = sphere(0.07, M.red, 10); button.position.y = 1.22; gradcap.add(button);
    const cord = capsule(0.025, 0.55, M.red); cord.position.set(0.6, 1.02, 0.55); cord.rotation.set(0.2, 0, 0.35); gradcap.add(cord);
    const tassel = capsule(0.06, 0.16, M.red); tassel.position.set(0.72, 0.68, 0.62); gradcap.add(tassel);
    gradcap.rotation.z = -0.12; }
  items.gradcap = gradcap;
  const shades = group('shades');            // for the outro: cool guy
  { for (const s of [-1, 1]) { const lens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), M.ink); lens.scale.set(1.15, 0.8, 1); lens.position.set(s * 0.34, 0.06, 0.98); shades.add(lens); }
    const bar = capsule(0.03, 0.62, M.ink); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.18, 0.99); shades.add(bar); }
  items.shades = shades;
  const party = group('party');              // party hat for tricks
  { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 24), M.red); cone.position.y = 1.35; party.add(cone);
    const pom = sphere(0.13, M.white, 12); pom.position.y = 1.88; party.add(pom); party.rotation.z = 0.25; party.position.x = -0.2; }
  items.party = party;
  for (const it of Object.values(items)) { it.visible = false; head.add(it); }

  // ------------------------------------------------------------------ the tiny Porsche 911 GT3 RS (rides between two sections)
  const car = group('car'); car.position.y = -2.35; car.visible = false; root.add(car);
  const carWheels = [];
  { const bodyM = capsule(0.58, 3.1, M.red); bodyM.rotation.z = Math.PI / 2; bodyM.scale.set(0.82, 1, 1.9); car.add(bodyM);     // long rounded body
    const hood = sphere(0.9, M.red, 28); hood.scale.set(1.25, 0.42, 1.05); hood.position.set(1.15, 0.28, 0); car.add(hood);
    const tail = sphere(0.9, M.red, 28); tail.scale.set(1.35, 0.5, 1.05); tail.position.set(-1.05, 0.32, 0); car.add(tail);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.5), M.visor); shield.position.set(0.55, 0.78, 0); shield.rotation.z = -0.55; car.add(shield);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.09, 0.02), M.black); stripe.position.set(0, -0.05, 1.1); car.add(stripe);
    const lamp = sphere(0.17, M.white, 14); lamp.scale.set(0.7, 1, 0.6); lamp.position.set(2.05, 0.15, 0.62); car.add(lamp);
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.4), M.shirtDark); tailLamp.position.set(-2.12, 0.28, 0); car.add(tailLamp);
    // the GT3 RS swan-neck wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 1.9), M.black); wing.position.set(-1.75, 1.18, 0); wing.rotation.z = 0.08; car.add(wing);
    for (const z of [-0.45, 0.45]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), M.black); post.position.set(-1.62, 0.9, z); post.rotation.z = -0.25; car.add(post); }
    for (const x of [-1.35, 1.35]) {
      const w = group('carWheel'); w.position.set(x, -0.52, 0.95); car.add(w);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 24), M.black); tyre.rotation.x = Math.PI / 2; w.add(tyre);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 5), M.white); hub.rotation.x = Math.PI / 2; w.add(hub);
      carWheels.push(w);
      const arch = sphere(0.55, M.shirtDark, 16); arch.scale.set(1.05, 0.62, 0.3); arch.position.set(x, -0.22, 0.98); car.add(arch);
    }
  }

  // ------------------------------------------------------------------ his coffee mug (always in one hand; it spills when he jumps)
  const cup = group('cup');
  const coffeeM = new THREE.MeshBasicMaterial({ color: 0x3b200e });
  { const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.36, 24, 1, true), M.white); mug.material = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp, side: THREE.DoubleSide }); cup.add(mug);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), M.white); bottom.rotation.x = Math.PI / 2; bottom.position.y = -0.18; cup.add(bottom);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.205, 0.1, 24, 1, true), M.red); band.position.y = -0.02; cup.add(band);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), M.white); handle.position.set(0.24, 0.0, 0); cup.add(handle);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 6, 28), M.ink); rim.rotation.x = Math.PI / 2; rim.position.y = 0.18; cup.add(rim);
  }
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.195, 24), coffeeM); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.14; cup.add(coffee);
  const steam = [0, 1].map((i) => { const s = capsule(0.025, 0.14, M.white); s.position.set(-0.06 + i * 0.12, 0.34 + i * 0.05, 0); cup.add(s); return s; });
  cup.position.set(0, -0.22, 0.3);
  arms.R.hand.add(cup);

  root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return { root, body, neck, head, hair, hairTufts, legs, hips, car, carWheels, cup, coffee, steam, puffs, bump, plaster, stars, face, eyes, brows, cheeks, mouth, mouths, torso, arms, items, badge };
}
