// The ground: one material for the whole run, the chunks that carry it, and the mirror in the wet deck.
import * as THREE from 'three';
import { PHONE, CELLS, CENTER, CHUNK, COLS_SIDE, DECK_START, DEG, RUN_END, ROWS_AHEAD, ROWS_BEHIND, ZONES, baseY, landY } from './core.js';
import { GLSL, SHAFT_COUNT, VENT_COUNT, camera, renderer, scene, shared, standard } from './view.js';
import { graphics } from './graphics.js';
import { files } from './assets.js';

const g = files.ground;
export const mirror = { uMirror: { value: null }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } };
export const PAD_AT = RUN_END - 92;              // middle of the helipad
const num = v => v.toFixed(2);

// Each pixel works out how much it belongs to each zone, so the surface itself changes over the
// 80 m fade, broken up by noise.
export const groundMaterial = standard({ color: 0xffffff, roughness: 1 }, s => {
  Object.assign(s.uniforms, mirror, {
    uSand: { value: g.sand }, uSandN: { value: g.sandN }, uRock: { value: g.rock }, uRockN: { value: g.rockN },
    uSnow: { value: g.snow }, uSnowN: { value: g.snowN }, uMetal: { value: g.metal },
  });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vUpN;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vUpN = mat3(modelMatrix) * objectNormal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}
    varying vec3 vW, vUpN;
    uniform sampler2D uSand, uSandN, uRock, uRockN, uSnow, uSnowN, uMetal, uMirror; uniform mat4 uMirrorAt; uniform float uMirrorOn;
    float band(float x, float at, float halfWidth, float soft) { return 1. - smoothstep(halfWidth - soft, halfWidth + soft, abs(x - at)); }
    float box(vec2 q, vec2 half_, float soft) { vec2 e = smoothstep(half_ + soft, half_ - soft, abs(q)); return e.x * e.y; }
    float fadeTo(int i, float d, float n) {
      vec2 f = i == 0 ? uFades[0] : i == 1 ? uFades[1] : i == 2 ? uFades[2] : uFades[3];
      return smoothstep(0., 1., clamp(clamp((d - f.x) / (f.y - f.x), 0., 1.) * 1.7 - .7 * n, 0., 1.));
    }
    vec3 two(sampler2D t, vec2 p, float size, float n) { return mix(texture2D(t, p / size).rgb, texture2D(t, p.yx / (size * 2.7) + .37).rgb, n); }   // two sizes hide the repeat
    vec2 bumps(sampler2D t, vec2 p, float size) { return texture2D(t, p / size).xy * 2. - 1.; }`)
  .replace('#include <color_fragment>', `
    vec2 p = vec2(vW.x - ${num(CENTER)}, -vW.z);
    float off = abs(p.x), d = p.y, soft = max(fwidth(p.x), .01), softD = max(fwidth(p.y), .01), eye = length(vW - cameraPosition);
    vec3 N = normalize(vUpN);
    vec4 wide = texture2D(uNoise, p / 173.), mid = texture2D(uNoise, p / 47.), fine = texture2D(uNoise, p / 11.);
    float f1 = fadeTo(0, d, mid.r), f2 = fadeTo(1, d, mid.r), f3 = fadeTo(2, d, mid.r), f4 = fadeTo(3, d, fine.r);
    float wLava = 1. - f1, wSnow = f1 - f2, wIce = f2 - f3, wTown = f3 - f4, wDeck = f4;
    vec3 col = vec3(0.), glow = vec3(0.); float rough = 0., bump = 0., wet = 0., shade = 1.; vec2 tilt = vec2(0.);
    // Steep land shows bare rock, looked up from the side so it does not smear.
    float steep = 1. - smoothstep(.66, .84, N.y + (mid.b - .5) * .30);
    vec2 cliffAt = abs(N.x) > .5 ? vW.zy : vW.xy;
    vec3 cliff = steep > .01 ? texture2D(uRock, cliffAt / 9.).rgb * 2.4 * (.55 + .8 * wide.b) : vec3(0.);
    if (wLava > .001) {
      float left = smoothstep(9., 27., -p.x + (mid.r - .5) * 22.), flow = 0., heat = 0.;
      for (int i = 0; i < ${VENT_COUNT}; i++) {                    // lava runs down from every fountain, and its light falls on the land around
        vec2 q = p - vec2(uVents[i].x - ${num(CENTER)}, -uVents[i].z); q.x += (mid.b - .5) * 18. + (wide.r - .5) * 20.;
        float run = q.y * (1. / 46.);
        flow = max(flow, (1. - smoothstep(.3, 1., abs(q.x) / (7.5 + 5. * max(run, 0.)))) * smoothstep(-.16, .04, run) * (1. - smoothstep(.5, 1.1, run)));
        vec3 to = vW - uVents[i].xyz; heat += uVents[i].w * exp(-dot(to, to) / 420.);
      }
      vec2 q = p / 52. + (mid.rb - .5) * .16;
      float edge = texture2D(uNoise, q).g + (fine.a - .5) * .07, edge2 = texture2D(uNoise, p / 19. + (fine.rb - .5) * .05).g;
      float crust = clamp(max(flow, left * smoothstep(.42, .60, wide.r + (mid.b - .5) * .5) * .9) + smoothstep(.68, .80, wide.b + (mid.r - .5) * .4) * .30, 0., 1.);
      float pulse = .80 + .20 * sin(uTime * 1.3 + wide.b * 30.);
      float crack = (1. - smoothstep(.010, .062, edge)) + (1. - smoothstep(.0, .034, edge2)) * .4 * smoothstep(.40, .65, mid.r);
      float halo = 1. - smoothstep(.0, .42, edge);
      vec3 sand = two(uSand, p, 7., .35 + .3 * mid.r) * vec3(1.02, .80, .98) * (.38 + .95 * mid.r);
      vec3 rock = two(uRock, p, 8., .4) * (.55 + .55 * fine.r);
      float stony = clamp(crust * 1.25 + steep, 0., 1.);
      col += wLava * mix(mix(sand, rock, stony), cliff, steep);
      vec3 lava = vec3(1., .1022, .0137);                          // #ff5a1f in linear light
      float live = crust * (1. - steep * .7);
      glow += wLava * (pulse * (lava * (crack * 2.6 + halo * halo * .20) + vec3(1., .36, .05) * smoothstep(.8, 1.3, crack) * 1.7) * live + lava * heat * .17 * (.4 + sand * 2.));
      tilt += wLava * mix(bumps(uSandN, p, 5.) * .75, bumps(uRockN, p, 8.) * 1.1, stony);
      rough += wLava * mix(.88, .72, stony); bump += wLava * 1.2;
    }
    if (wSnow > .001) {
      vec3 snow = two(uSnow, p, 6., .4) * mix(vec3(.34, .33, .46), vec3(.62, .60, .74), mid.r * .6 + fine.r * .4);
      float dirt = smoothstep(.54, .70, mid.b * .7 + fine.b * .35) * .75;
      snow = mix(snow, two(uSand, p, 5., .4) * vec3(1.25, 1.12, 1.5), dirt);
      col += wSnow * mix(snow, cliff * vec3(.80, .74, .92), steep);
      tilt += wSnow * mix(bumps(uSnowN, p, 4.5) * .9, bumps(uSandN, p, 5.) * .8, dirt);
      rough += wSnow * .84; bump += wSnow * .8;
    }
    if (wIce > .001) {
      vec3 snow = two(uSnow, p, 5., .4) * mix(vec3(.105, .185, .275), vec3(.20, .33, .44), mid.r * .6 + fine.b * .4);
      float veins = (1. - smoothstep(.0, .05, texture2D(uNoise, p / 37. + (mid.rb - .5) * .16).g)) * smoothstep(.45, .7, wide.r);
      col += wIce * snow; glow += wIce * vec3(.02, .30, .25) * veins * .5;
      // Where a beam of daylight lands.
      for (int i = 0; i < ${SHAFT_COUNT}; i++) {
        vec2 q = (vW.xz - uShafts[i].xz) / vec2(1., 1.45); float r = length(q) / uShafts[i].w + (fine.r - .5) * .55 + (mid.b - .5) * .5;
        float patch_ = 1. - smoothstep(.72, 1.06, r), spill = exp(-r * r * .55);
        glow += wIce * (vec3(1., .84, .62) * patch_ * .80 * (.55 + .6 * fine.a) * (.6 + snow * 2.) + vec3(.10, .17, .17) * spill * .55);
      }
      tilt += wIce * bumps(uSnowN, p, 4.); rough += wIce * .62; bump += wIce * .9;
    }
    if (wTown > .001) {
      float street = 1. - smoothstep(8.6 - soft, 8.6 + soft, off), curb = band(off, 8.85, .25, soft);
      vec2 stone = vec2(p.x / .9 + step(.5, fract(p.y / 1.8)) * .5, p.y / .9), cell = abs(fract(stone) - .5);
      float joint = smoothstep(.40, .47, max(cell.x, cell.y)) * (1. - smoothstep(14., 50., eye));
      float puddle = smoothstep(.44, .60, mid.r * .65 + fine.b * .35);
      vec3 road = mix(vec3(.030, .031, .046), vec3(.066, .062, .084), fine.r) * (1. - .45 * joint) * mix(1., .5, puddle);
      vec3 yard = mix(two(uSand, p, 5., .4) * vec3(2.2, 1.7, 1.8), two(uSnow, p, 6., .4) * vec3(.62, .62, .80), smoothstep(.36, .54, mid.b + smoothstep(10., 22., off) * .25));
      yard = mix(yard, cliff, steep);
      col += wTown * mix(mix(yard, vec3(.16, .14, .17), curb), road, street);
      wet += wTown * street * mix(.45, 1., puddle) * (1. - .35 * joint);
      tilt += wTown * bumps(uSnowN, p, 5.) * (1. - street) * .8;
      rough += wTown * mix(.9, .5, street); bump += wTown * mix(.8, mix(.30, .04, puddle), street);
    }
    if (wDeck > .001) {
      float s = d - ${num(DECK_START)}, toPad = d - ${num(PAD_AT)};
      vec2 plate = abs(fract(vec2(p.x / 4., p.y / 9.)) - .5);
      float seam = max(smoothstep(.5 - .010, .5, plate.x + soft * .1), smoothstep(.5 - .005, .5, plate.y)) * (1. - smoothstep(30., 90., eye));
      float walk = smoothstep(12.35 - soft, 12.35 + soft, off);       // the side decks, where the winches and boats stand
      float scuff = smoothstep(.56, .80, mid.b * .7 + fine.r * .35), worn = .62 + .38 * smoothstep(.22, .46, fine.a * .6 + mid.r * .5);
      vec3 steel = mix(vec3(.030, .041, .078), vec3(.062, .078, .128), fine.r * .6 + wide.r * .4) * (.85 + 4. * texture2D(uMetal, p / 6.).g) * (1. - .55 * seam);
      vec3 side_ = mix(vec3(.085, .032, .026), vec3(.17, .062, .040), fine.r) * (1. - .5 * seam);
      float slats = smoothstep(.40, .48, abs(fract(p.x / .55) - .5)) * (1. - smoothstep(10., 40., eye));
      steel = mix(steel, side_ * (1. - .6 * slats), walk);
      steel = mix(steel, steel * vec3(1.5, 1.0, .85), scuff * .35);
      // Painted lines.
      float ring = length(vec2(p.x, toPad)), pad = step(ring, 13.5), dash = step(.40, fract(d / 6.)), dash2 = step(.5, fract(d / 9.));
      float white = band(off, 11.7, .13, soft) + band(off, 8.6, .09, soft) * dash * (1. - pad) + band(abs(toPad), 14.2, .15, softD) * step(off, 11.7);
      white += band(fract(s / 48.) * 48., 24., .13, softD) * step(off, 11.7) * (1. - pad);
      vec2 h = vec2(off, abs(toPad));
      float H = max(box(h - vec2(1.75, 0.), vec2(.42, 2.7), soft), box(h, vec2(1.75, .42), soft));
      float yellow = band(ring, 7.6, .28, max(soft, softD)) + band(p.x, 0., .13, soft) * dash2 * (1. - pad) + band(off, 12.2, .10, soft);
      float red = band(off, 10.2, .16, soft) * (1. - pad);
      float warn = band(abs(toPad + 21.), 0., 1.5, softD) * step(off, 11.2) * step(.5, fract((p.x + d) / 2.2)) + band(off, 12.75, .32, soft) * step(.5, fract((off + d) / 1.6));
      steel = mix(steel, vec3(.50, .52, .60), clamp(white + H, 0., 1.) * worn);
      steel = mix(steel, vec3(.56, .36, .060), clamp(yellow, 0., 1.) * worn);
      steel = mix(steel, vec3(.42, .035, .025), clamp(red, 0., 1.) * worn);
      steel = mix(steel, vec3(.52, .15, .030), clamp(warn, 0., 1.) * worn * .85);
      col += wDeck * steel;
      float puddle = smoothstep(.36, .62, mid.r * .55 + fine.b * .45);
      wet += wDeck * mix(mix(.55, 1., puddle), .18, walk); rough += wDeck * mix(.46, .7, walk); bump += wDeck * mix(.16, .03, puddle);
      shade = mix(shade, .35, wDeck);
    }
    diffuseColor.rgb = col;`)
  .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .05, 1.);')
  .replace('#include <normal_fragment_maps>', `
    {
      vec2 a = p / 9., e = vec2(.012, 0.);
      float near = 1. - smoothstep(20., 90., eye);
      if (near > 0. && bump > 0.) {
      vec2 k = vec2(texture2D(uNoise, a + e.xy).r - texture2D(uNoise, a - e.xy).r, texture2D(uNoise, a + e.yx).r - texture2D(uNoise, a - e.yx).r) * bump * near * 2.0;
      normal = normalize(normal + (viewMatrix * vec4(-k.x + tilt.x * near, 0., k.y - tilt.y * near, 0.)).xyz);
      }
    }`)
  .replace('#include <emissivemap_fragment>', `
    if (wet > .003) {                          // wet street and steel mirror the sky, the sun and the lights
      vec3 n = inverseTransformDirection(normal, viewMatrix), v = normalize(vW - cameraPosition), r = reflect(v, n);
      float fres = .07 + .93 * pow(1. - max(dot(-v, n), 0.), 3.2), s = max(dot(r, uSun), 0.);
      vec3 side = normalize(cross(uUp, uSun)); float across = dot(r, side) - dot(uSun, side);
      float streak = exp(-across * across * 70.) * smoothstep(-.25, .1, dot(r, uSun));
      vec3 seen = skyColor(r) * vec3(.62, .70, .86) * mix(vec3(1.), vec3(.42, .46, .58), wTown);
      if (uMirrorOn > .5 && wDeck > .001) {
        vec4 at = uMirrorAt * vec4(vW, 1.); vec2 uv = at.xy / at.w, shake = (n.xz - vUpN.xz) * .22 + (fine.ra - .5) * .012;
        float blur = mix(3.1, 1.0, wet);
        vec3 a = textureLod(uMirror, uv + shake, blur).rgb, b = textureLod(uMirror, uv + shake * 1.8 + vec2(0., .012), blur + 1.4).rgb;
        seen = mix(seen, mix(a, b, .45), wDeck);
      }
      glow += (seen * fres * 1.15 + vec3(1., .56, .32) * (streak * .10 + pow(s, 24.) * .07) * (.3 + .7 * fres)) * wet;
    }
    totalEmissiveRadiance += glow;`)
  .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= shade; reflectedLight.indirectSpecular *= mix(.55, .2, clamp(wet, 0., 1.));');
});

/* ---------- Chunks ---------- */
// A fixed pool of 72 chunks in a grid that wraps around: a chunk that falls behind is refilled as
// the one that appears in front, so a run creates nothing. New rows start 24 m early and are built a
// few lines per frame. They appear past the fog, so nobody sees them arrive.
const N = CELLS + 1, W = N + 2, ROWS = ROWS_BEHIND + ROWS_AHEAD + 2, COLS = 2 * COLS_SIDE + 1, EARLY = 24, LINES = 7;
const chunkIndex = [], chunkUV = new Float32Array(N * N * 2);
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
  const i = r * N + c;
  chunkUV[i * 2] = c / CELLS; chunkUV[i * 2 + 1] = r / CELLS;
  if (r < CELLS && c < CELLS) chunkIndex.push(i, i + 1, i + N, i + 1, i + N + 1, i + N);
}
const chunkHeights = new Float64Array(W * W);
const sharedIndex = new THREE.Uint16BufferAttribute(chunkIndex, 1);
const sharedUV = new THREE.BufferAttribute(chunkUV, 2);
const wrap = (v, n) => (v % n + n) % n;

export const chunks = {
  pool: Array.from({ length: ROWS * COLS }, () => {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(sharedIndex);
    geo.setAttribute('uv', sharedUV);
    for (const name of ['position', 'normal']) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(N * N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere();
    const mesh = new THREE.Mesh(geo, groundMaterial);
    mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.visible = false;
    scene.add(mesh);
    return { mesh, row: NaN, col: NaN };
  }),
  row: 0, col: 0, filled: 0, job: null, line: 0,

  at(row, col) { return this.pool[wrap(row, ROWS) * COLS + wrap(col, COLS)]; },
  has(row, col) { const c = this.at(row, col); return c.row === row && c.col === col && c !== this.job; },

  // Row r covers z from -r*64 down to -(r+1)*64. Column c covers x from c*64 to (c+1)*64.
  start(row, col) {
    const c = this.at(row, col);
    c.row = row; c.col = col; c.mesh.visible = false;
    this.job = c; this.line = 0;
  },
  work(lines) {
    const { mesh, row, col } = this.job, x0 = col * CHUNK, z0 = -row * CHUNK, y0 = baseY(-z0), cell = CHUNK / CELLS;
    // One extra vertex on every side, so normals match across chunk borders.
    const stop = Math.min(W, this.line + lines);
    for (let r = this.line; r < stop; r++) for (let c = 0; c < W; c++) chunkHeights[r * W + c] = landY(x0 + (c - 1) * cell, z0 - (r - 1) * cell) - y0;
    this.line = stop;
    if (stop < W) return;
    const geo = mesh.geometry, pos = geo.attributes.position, nor = geo.attributes.normal;
    let lo = Infinity, hi = -Infinity;
    for (let r = 0, i = 0; r < N; r++) for (let c = 0; c < N; c++, i += 3) {
      const k = (r + 1) * W + c + 1, y = chunkHeights[k];
      const nx = chunkHeights[k - 1] - chunkHeights[k + 1], nz = chunkHeights[k + W] - chunkHeights[k - W];
      const len = Math.hypot(nx, 2 * cell, nz);
      pos.array[i] = c * cell; pos.array[i + 1] = y; pos.array[i + 2] = -r * cell;
      nor.array[i] = nx / len; nor.array[i + 1] = 2 * cell / len; nor.array[i + 2] = nz / len;
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    pos.needsUpdate = nor.needsUpdate = true;
    geo.boundingSphere.center.set(CHUNK / 2, (lo + hi) / 2, -CHUNK / 2);
    geo.boundingSphere.radius = Math.hypot(CHUNK / 2, (hi - lo) / 2, CHUNK / 2);
    mesh.position.set(x0, y0, z0);
    mesh.updateMatrix();
    mesh.visible = true;
    this.filled++;
    this.job = null;
  },
  next() {                                       // the missing chunk nearest to the rider
    let found = false, near = Infinity, row = 0, col = 0;
    for (let r = this.row - ROWS_BEHIND - 1; r <= this.row + ROWS_AHEAD; r++) for (let c = this.col - COLS_SIDE; c <= this.col + COLS_SIDE; c++) {
      const s = this.at(r, c), far = Math.abs(r - this.row) + Math.abs(c - this.col) * 1.01;
      if ((s.row !== r || s.col !== c) && far < near) { found = true; near = far; row = r; col = c; }
    }
    if (found) this.start(row, col);
    return found;
  },
  update(x, z, all) {
    this.row = Math.floor((-z + EARLY) / CHUNK); this.col = Math.floor(x / CHUNK);
    if (all) { this.job = null; for (const c of this.pool) if (c.mesh.visible === false) c.row = NaN; while (this.next()) this.work(W); }
    else if (this.job || this.next()) this.work(LINES);
  },
};

// Height of the ground as drawn. Chunks are flat triangles between points 2 m apart, so this can
// differ from terrain() by a centimeter or two. Anything that must touch the snow uses it.
export function drawnY(x, z) {
  if (-z >= DECK_START) return baseY(-z);
  const cell = CHUNK / CELLS, c = Math.floor(x / cell), r = Math.floor(-z / cell), u = x / cell - c, v = -z / cell - r;
  const right = landY((c + 1) * cell, -r * cell), next = landY(c * cell, -(r + 1) * cell);
  if (u + v <= 1) { const y = landY(c * cell, -r * cell); return y + u * (right - y) + v * (next - y); }
  const y = landY((c + 1) * cell, -(r + 1) * cell);
  return y + (1 - u) * (next - y) + (1 - v) * (right - y);
}

/* ---------- Mirror ---------- */
// The deck is one flat plane, so the ship, its lights and the sky are drawn once more upside down at a
// lower resolution. The deck reads that picture through its ripples and puddles.
export const MIRROR_LAYER = 1;
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
mirror.uMirror.value = target.texture;
const eyeBelow = new THREE.PerspectiveCamera(); eyeBelow.layers.set(MIRROR_LAYER);
const deckUp = new THREE.Vector3(0, Math.cos(ZONES[4].slope / DEG), -Math.sin(ZONES[4].slope / DEG)), deckAt = new THREE.Vector3(CENTER, baseY(DECK_START + 30), -(DECK_START + 30));
const flip = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
const mirrored = new THREE.Matrix4(), turnY = new THREE.Matrix4().makeScale(1, 1, 1);
export function resizeMirror() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const share = PHONE || graphics.low ? 0.3 : 0.4;
  target.setSize(Math.max(4, Math.round(size.x * share)), Math.max(4, Math.round(size.y * share)));
}
addEventListener('resize', resizeMirror); resizeMirror();
export function drawMirror(on) {
  mirror.uMirrorOn.value = on ? 1 : 0;
  if (!on) return;
  camera.updateMatrixWorld();
  const k = deckUp.dot(deckAt), n = deckUp;
  flip.set(1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * k * n.x, -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * k * n.y, -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 2 * k * n.z, 0, 0, 0, 1);
  // A mirrored camera would turn every triangle inside out, so its picture is flipped left to right as well.
  mirrored.multiplyMatrices(flip, camera.matrixWorld).multiply(turnY.makeScale(-1, 1, 1));
  eyeBelow.matrixAutoUpdate = false; eyeBelow.matrix.copy(mirrored); eyeBelow.matrixWorld.copy(mirrored); eyeBelow.matrixWorldInverse.copy(mirrored).invert();
  mirrored.decompose(eyeBelow.position, eyeBelow.quaternion, eyeBelow.scale);
  eyeBelow.matrixWorldAutoUpdate = false;
  eyeBelow.projectionMatrix.copy(camera.projectionMatrix);
  mirror.uMirrorAt.value.copy(bias).multiply(eyeBelow.projectionMatrix).multiply(eyeBelow.matrixWorldInverse);
  // Cut everything below the deck out of the picture.
  plane.setFromNormalAndCoplanarPoint(n, deckAt).applyMatrix4(eyeBelow.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const P = eyeBelow.projectionMatrix.elements;
  q4.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
  clip.multiplyScalar(2 / clip.dot(q4));
  P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1 - 0.003; P[14] = clip.w;
  eyeBelow.projectionMatrixInverse.copy(eyeBelow.projectionMatrix).invert();
  const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eyeBelow); renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = shadows;
}
