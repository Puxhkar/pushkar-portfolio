import * as THREE from 'three';

// =====================================================================================================
// Print-style dither pass. The 3D scene is rendered small (one texel per "dot"), then a full-screen
// shader turns each texel into ink: black for shadows and hair, red for the shirt and accents, paper
// for skin highlights — using an 8×8 Bayer matrix, so shading becomes dot density, like a riso print.
// A paper "sticker" border plus an ink outline keep him readable on red, black or paper sections.
// =====================================================================================================

const vert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const frag = /* glsl */`
precision highp float;
uniform sampler2D tScene; uniform vec2 uSize; uniform vec3 uInk, uRed, uPaper; uniform float uDevelop, uTime;
varying vec2 vUv;
float bayer8(vec2 p){
  ivec2 i = ivec2(mod(p, 8.0));
  int m[64] = int[64](0,32,8,40,2,34,10,42, 48,16,56,24,50,18,58,26, 12,44,4,36,14,46,6,38, 60,28,52,20,62,30,54,22,
                      3,35,11,43,1,33,9,41, 51,19,59,27,49,17,57,25, 15,47,7,39,13,45,5,37, 63,31,55,23,61,29,53,21);
  return (float(m[i.y * 8 + i.x]) + 0.5) / 64.0;
}
float A(vec2 c){ return texture2D(tScene, (c + 0.5) / uSize).a; }
void main(){
  vec2 cell = floor(vUv * uSize);
  vec4 s = texture2D(tScene, (cell + 0.5) / uSize);
  float th = bayer8(cell);
  // "develop": dots appear in Bayer order when he materialises (and vanish the same way)
  float dev = step(th, uDevelop * 1.02);
  if (s.a < 0.5) {
    // sticker border: paper ring 2 dots wide around the silhouette
    float near = 0.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { if (abs(float(x)) + abs(float(y)) > 3.0) continue; near = max(near, A(cell + vec2(x, y))); }
    if (near > 0.5 && dev > 0.5) { gl_FragColor = vec4(uPaper, 1.0); return; }
    discard;
  }
  if (dev < 0.5) discard;
  // ink outline: a silhouette texel touching the outside
  float edge = 1.0 - min(min(A(cell + vec2(1, 0)), A(cell - vec2(1, 0))), min(A(cell + vec2(0, 1)), A(cell - vec2(0, 1))));
  if (edge > 0.5) { gl_FragColor = vec4(uInk, 1.0); return; }
  vec3 c = s.rgb;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  bool isRed = c.r > 0.12 && max(c.g, c.b) < c.r * 0.32;
  vec3 col;
  if (isRed) {
    // red family: red ink, with black dots in the shadows and a few paper dots on the brightest highlights
    float v = c.r;                         // linear: ~0.25 shadow … 0.7 lit
    float dark = clamp((0.62 - v) / 0.5, 0.0, 1.0);
    float hi = clamp((v - 0.8) / 0.2, 0.0, 1.0);
    col = th < dark * 0.85 ? uInk : (th > 1.0 - hi * 0.5 ? uPaper : uRed);
  } else {
    // everything else: paper vs ink by brightness
    float ink = clamp(1.0 - pow(luma, 0.55) * 1.12, 0.0, 1.0);
    col = th < ink ? uInk : uPaper;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function createDitherRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;        // the shader decides the final colours
  const target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const css = getComputedStyle(document.documentElement);
  // raw sRGB values on purpose: output is not colour-managed, so the dots match the CSS palette exactly
  const hex = (v, d) => { const x = parseInt(((css.getPropertyValue(v) || d).trim()).replace('#', ''), 16); return new THREE.Vector3((x >> 16 & 255) / 255, (x >> 8 & 255) / 255, (x & 255) / 255); };
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: target.texture }, uSize: { value: new THREE.Vector2(4, 4) }, uInk: { value: hex('--ink', '#0d0d0f') }, uRed: { value: hex('--red', '#e3131b') },
      uPaper: { value: hex('--paper', '#f8f4ee') }, uDevelop: { value: 1 }, uTime: { value: 0 } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let dot = 3, w = 1, h = 1;

  function setSize(width, height, dotPx) {
    w = width; h = height; dot = dotPx;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    const tw = Math.ceil(width / dot), th = Math.ceil(height / dot);
    target.setSize(tw, th); mat.uniforms.uSize.value.set(tw, th);
  }
  function render(scene, camera) {
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(post, postCam);
  }
  return { renderer, setSize, render, uniforms: mat.uniforms, get dot() { return dot; } };
}
