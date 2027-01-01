// The rider: a rigged body (Quaternius, CC0) in a padded suit, with a helmet and a dark backpack. looks.js holds the colors.
// The skeleton is moved by code from a few pose numbers, so leaning and crouching feel as they always did.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CENTER, LEAN_MAX, clamp, lerp, noise, noiseOut } from './core.js';
import { GLSL, scene, shared, softDot, standard } from './view.js';
import { Parts } from './world.js';
import { MIRROR_LAYER } from './ground.js';
import { files } from './assets.js';
import { boardPaint, glow, suitPaint } from './looks.js';

// Local space of the whole figure: -z is the nose of the board, +y is up.
export const BOARD_HALF = 0.78, BOARD_EDGE = 0.15;
const THIGH = 0.471, SHIN = 0.437, DARK = 0x1b1b22, GLOW = 0xff7a1a;
// Marks in the vertex colors, for parts that change with the look: accent(1) takes the accent color, deck(n) is lane n of the board.
const accent = k => new THREE.Color(1 + k, 0, 1 + k), deckLane = n => new THREE.Color(n, 9, 0);
const ACCENT_GLSL = 'if (vColor.g < .001 && vColor.r > 1.001) diffuseColor.rgb = uAccent * (vColor.r - 1.);';
function capsule(r, length, scaleX = 1, scaleZ = 1) {   // from y = 0 to y = length, plus a round cap at each end
  const points = [];
  for (let i = 0; i <= 6; i++) points.push(new THREE.Vector2(Math.sin(i / 6 * Math.PI / 2) * r, -Math.cos(i / 6 * Math.PI / 2) * r));
  for (let i = 0; i <= 6; i++) points.push(new THREE.Vector2(Math.cos(i / 6 * Math.PI / 2) * r, length + Math.sin(i / 6 * Math.PI / 2) * r));
  return new THREE.LatheGeometry(points, 18).scale(scaleX, 1, scaleZ);
}
const move = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);


export const figure = new THREE.Group(), spinner = new THREE.Group(), leaner = new THREE.Group();
scene.add(figure); figure.add(spinner); spinner.add(leaner);
const gearPaint = standard({ vertexColors: true, roughness: 0.55 }, s => {
  s.uniforms.uAccent = suitPaint.uAccent;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAccent;').replace('#include <color_fragment>', '#include <color_fragment>\n' + ACCENT_GLSL);
});
const FIVE_GLSL = 'vec3 five(float i) { return i < 1. ? vec3(1., .102, .014) : i < 2. ? vec3(.738, .776, 1.) : i < 3. ? vec3(.028, .651, .571) : i < 4. ? vec3(1., .558, .047) : vec3(.823, .044, .084); }\n';
let board;

/* ---------- Body ---------- */
const armature = files.rider, bonesByName = {};
let body;
armature.traverse(o => { if (o.isSkinnedMesh) body = o; if (o.isBone) bonesByName[o.name] = o; });
armature.updateMatrixWorld(true);
// Where every bone is and how it is turned in the resting pose, arms out, facing +z.
const rest = {};
for (const name in bonesByName) { const b = bonesByName[name], p = new THREE.Vector3(), q = new THREE.Quaternion(); b.matrixWorld.decompose(p, q, new THREE.Vector3()); rest[name] = { p, q }; }

// Pad the body out into a thick winter suit, and leave the head as it is under the helmet.
{
  const g = body.geometry, p = g.attributes.position, n = g.attributes.normal;
  const shape = new Float32Array(p.count * 3), resting = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), arm = clamp((ax - 0.20) / 0.06, 0, 1) * (y > 1.25 ? 1 : 0), hand = y > 1.25 && ax > 0.725;
    resting.set([x, y, z], i * 3);
    let thick;
    if (hand) thick = 0.007;
    else if (arm > 0) thick = 0.024 + 0.010 * Math.exp(-(((ax - 0.69) / 0.035) ** 2)) + 0.005 * Math.sin(ax * 62);
    else if (y > 1.545) thick = 0;
    else if (y < 0.31) thick = y < 0.05 ? 0.014 : 0.026;                            // boots
    else if (y < 0.93) thick = 0.030 + 0.014 * Math.exp(-(((y - 0.33) / 0.045) ** 2)) + 0.006 * Math.exp(-(((y - 0.52) / 0.06) ** 2)) + 0.004 * Math.sin(y * 48);
    else thick = 0.030 + 0.012 * Math.exp(-(((y - 1.10) / 0.06) ** 2)) - 0.012 * Math.exp(-(((y - 1.015) / 0.02) ** 2));
    noise(x * 9 + 4, y * 9 + z * 6); thick *= hand ? 1 : 1 + noiseOut[0] * 0.55;
    shape[i * 3] = x + n.getX(i) * thick; shape[i * 3 + 1] = Math.max(y + n.getY(i) * thick, -0.022); shape[i * 3 + 2] = z + n.getZ(i) * thick * (y < 0.31 ? 0.8 : 1);
  }
  g.setAttribute('aRest', new THREE.BufferAttribute(resting, 3));
  g.setAttribute('position', new THREE.BufferAttribute(shape, 3));
  g.computeVertexNormals();
}
const SUIT_GLSL = `
  varying vec3 vRest; uniform sampler2D uNoise; uniform float uFill, uTime; uniform vec3 uA, uB, uC, uHelmet, uStripe; uniform int uPattern;
  ${FIVE_GLSL}  float strip(float v, float at, float half_) { float s = fwidth(v) + .0008; return 1. - smoothstep(half_ - s, half_ + s, abs(v - at)); }
  vec3 dented(vec3 n, float h) {                 // bends the normal by a height, without a texture
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
    return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
  }
  float over(float v) { float s = fwidth(v) + .0008; return smoothstep(-s, s, v); }
  float stripes(float v) { float f = abs(fract(v) - .5) - .25, s = fwidth(v) + .01; return smoothstep(-s, s, f); }
  // Blotches in two sizes, for the camouflage.
  vec3 blotches(vec2 q) { vec3 c = mix(uA, uB, over(texture2D(uNoise, q * 1.9).r - .50)); return mix(c, uC, over(texture2D(uNoise, q * 2.6 + .37).r - .62)); }
  // Cracks that glow and cool in turn, as if something flowed under them. Returns how hot it is here.
  float cracks(vec2 q) { float vein = 1. - smoothstep(.015, .13, texture2D(uNoise, q * 1.15).g); return vein * (.30 + 1.1 * smoothstep(.35, .70, texture2D(uNoise, q * .5 + vec2(0., uTime * .035)).r)); }
  // The color of the cloth. q runs around and along the part, so a pattern has no stretched sides.
  vec3 cloth5(vec3 r, float ax, float armed, float leg, out float hot) {
    float around = armed > .5 ? atan(r.z, r.y - 1.43) * .05 : leg > .5 ? atan(r.z, ax - .088) * .085 : atan(r.x, r.z) * .17, along = armed > .5 ? ax : r.y, torso = (1. - armed) * (1. - leg);
    vec2 q = vec2(around, along); hot = 0.;
    if (uPattern == 1) {
      float yoke = armed > .5 ? .50 - ax : r.y - 1.245 - abs(r.x) * .45;
      vec3 c = mix(uA, uB, (1. - leg) * over(yoke)); c = mix(c, uC, (1. - leg) * strip(yoke, 0., .008));
      return mix(c, uB, leg * strip(atan(r.z, ax - .088), 0., .30) * over(r.y - .34));
    }
    if (uPattern == 2) {
      float slant = stripes((along + around * 1.2) * 11.), band = armed * strip(ax, .560, .085) + leg * (strip(r.y, .400, .055) + strip(r.y, .845, .050)), vee = r.y + ax * .9;
      vec3 c = mix(uA, mix(uB, uC, slant), clamp(band, 0., 1.));
      return mix(c, uB, torso * clamp(strip(vee, 1.400, .026) + strip(vee, 1.325, .011), 0., 1.));
    }
    if (uPattern == 3) return blotches(q + vec2(0., armed * .31));
    if (uPattern == 4) {
      float at = armed > .5 ? (ax - .455) / .038 : leg > .5 ? (.915 - r.y) / .031 : (1.375 - r.y - ax * .35) / .036;
      vec3 c = mix(uA, uB, leg * over(.76 - r.y));
      return mix(c, five(floor(at)), over(at) * over(5. - at));
    }
    if (uPattern == 5) { hot = cracks(q + vec2(armed * .4, 0.)); return mix(uA, uB, texture2D(uNoise, q * 3.).r); }
    return uA;
  }`;
export const fill = { value: 0.2 };              // soft light from behind the camera, like a film crew's reflector
// Everything on the suit is painted per pixel from the place on the resting body, so lines stay sharp.
body.material = standard({ color: 0xffffff, roughness: 0.78 }, s => {
  Object.assign(s.uniforms, suitPaint, { uFill: fill });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + SUIT_GLSL)
  .replace('#include <color_fragment>', `
    vec3 r = vRest; float ax = abs(r.x), armed = step(1.25, r.y) * step(.205, ax), leg = 1. - step(.93, r.y);
    float cloth = texture2D(uNoise, r.xy * 1.3 + r.z * .7).r, weave = texture2D(uNoise, r.xy * 9. + r.z * 7.).a;
    float hot; vec3 col = cloth5(r, ax, armed, leg, hot) * (.72 + .5 * cloth) * (.90 + .2 * weave);
    float dark = 0., bright = 0., deep = 0.;
    deep += (1. - armed) * (1. - leg) * step(1.40, r.y) * .8 + armed * step(ax, .30) * .5;                      // darker shoulders
    dark += (1. - armed) * strip(r.y, 1.012, .020) + leg * strip(atan(r.x - sign(r.x) * .09, r.z), sign(r.x) * 1.57, .16) * step(.34, r.y) * .0;
    dark += leg * step(0., r.z) * strip(r.y, .515, .062) * (1. - smoothstep(.045, .062, abs(ax - .088)));       // knee pads
    dark += armed * strip(ax, .392, .006) + armed * strip(ax, .436, .006) + armed * step(.675, ax);             // arm band edges and cuffs
    bright += armed * strip(ax, .414, .016) + leg * strip(r.y, .74, .014) + (1. - armed) * (1. - leg) * strip(r.y, 1.205, .013);
    dark += leg * step(r.y, .315) + step(.725, ax) * step(1.25, r.y) + (1. - armed) * step(1.515, r.y);         // boots, gloves, collar
    dark += leg * strip(r.y, .76, .004) + leg * strip(r.y, .72, .004);
    col = mix(col, col * vec3(.62, .48, .6), clamp(deep, 0., 1.));
    col = mix(col, vec3(.55, .56, .58), clamp(bright, 0., 1.));
    vec3 black = vec3(.020, .020, .026) * (.7 + .7 * weave);
    black += leg * strip(r.y, .26, .012) * vec3(.05) + leg * strip(r.y, .012, .012) * vec3(.10, .10, .11);
    col = mix(col, black, clamp(dark, 0., 1.));
    diffuseColor.rgb = col;`)
  .replace('#include <normal_fragment_maps>', `{
      // Folds gather at the elbows, knees and waist.
      float bendy = exp(-(ax - .47) * (ax - .47) / .0100) * armed + exp(-(r.y - .50) * (r.y - .50) / .0169) * leg + exp(-(r.y - 1.08) * (r.y - 1.08) / .0081) * (1. - armed) + .35;
      vec2 q = armed > .5 ? vec2(ax * 3.4, r.y * .9 + r.z * 1.1) : vec2(r.y * 3.0, r.x * 1.0 + r.z * .9);
      float h = texture2D(uNoise, q * .45).r * .030 * bendy + texture2D(uNoise, q * 1.0 + .3).r * .010 * bendy;
      float seam = strip(r.x, 0., .003) * (1. - leg) * (1. - armed);
      normal = dented(normal, (h - seam * .002) * (1. - clamp(dark, 0., 1.) * .6));
    }`)
  .replace('#include <emissivemap_fragment>', 'float toward = max(dot(normal, normalize(vViewPosition)), 0.); totalEmissiveRadiance += col * (.07 + uFill * pow(toward, 1.5)) * mix(1., .6, clamp(dark, 0., 1.)) + uC * hot * 2.6 * (1. - clamp(dark + bright, 0., 1.));');      // keeps the suit readable in dark places
});
body.frustumCulled = false; body.castShadow = true; body.receiveShadow = true;
leaner.add(armature);

/* ---------- Helmet and backpack ---------- */
// Built around the resting body, then hung on a bone.
function wear(bone, object) {
  const b = bonesByName[bone];
  object.matrixAutoUpdate = false; object.matrix.copy(b.matrixWorld).invert(); object.castShadow = true; object.receiveShadow = true; object.frustumCulled = false;
  b.add(object);
}
{
  const shell = new THREE.SphereGeometry(1, 48, 32), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const low = clamp(-y, 0, 1);
    p.setXYZ(i, x * 0.134 * (1 - low * 0.16), 1.690 + y * (y > 0 ? 0.142 : 0.150), 0.008 + z * (0.168 - low * 0.018) + (z > 0 ? low * 0.02 : 0) );
  }
  shell.computeVertexNormals();
  wear('Head', new THREE.Mesh(shell, standard({ color: 0xffffff, roughness: 0.28 }, s => {
    Object.assign(s.uniforms, suitPaint, { uFill: fill });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + SUIT_GLSL).replace('#include <color_fragment>', `
      vec3 r = vRest - vec3(0., 1.690, .008);
      vec2 q = vec2(atan(r.x, r.z) * .14, r.y); float hot = uPattern == 5 ? cracks(q * 1.5 + .2) : 0.;
      vec3 col = (uPattern == 3 ? blotches(q * 1.3 + .6) : uHelmet) * (.90 + .16 * texture2D(uNoise, r.xy * 2.).r);
      float stripe = strip(r.x, 0., .020), edge = strip(abs(r.x), .0245, .0045), wing = strip(r.y - abs(r.x) * .35, .062, .007) * step(.055, abs(r.x));
      col = mix(col, uStripe, clamp(stripe + wing, 0., 1.)); col = mix(col, vec3(.015), edge);
      if (uPattern == 4) { float lane = (r.x + .045) / .018; col = mix(col, five(floor(lane)), over(lane) * over(5. - lane)); }
      hot *= 1. - clamp(stripe + edge, 0., 1.);
      float strap = strip(r.y, -.010, .021), rim = 1. - smoothstep(-.090, -.086, r.y), glass = strip(r.y, -.012, .047) * smoothstep(.045, .060, r.z);
      col = mix(col, vec3(.018, .018, .022), clamp(strap + rim + glass, 0., 1.));
      diffuseColor.rgb = col;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.28, .85, clamp(strap + rim, 0., 1.)), .08, glass);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uC * hot * 2.6 * (1. - clamp(strap + rim + glass, 0., 1.));');
  })));
  const collar = new Parts(); collar.add(new THREE.CylinderGeometry(0.076, 0.100, 0.10, 20), 0x23252b, move(0, 1.555, 0.002, 0.12), true).add(new THREE.TorusGeometry(0.084, 0.022, 8, 22).rotateX(Math.PI / 2), accent(.27), move(0, 1.530, 0.0, 0.12), true); wear('neck_01', collar.mesh(gearPaint));
  const goggles = new Parts();
  for (let i = -4; i <= 4; i++) { const a = i / 4 * 1.05; for (const y of [1.726, 1.628]) goggles.add(new RoundedBoxGeometry(0.042, 0.014, 0.022, 1, 0.005), DARK, move(Math.sin(a) * 0.136, y, 0.014 + Math.cos(a) * 0.166, 0, a, 0), true); }
  wear('Head', goggles.mesh(gearPaint));

  const pack = new Parts(), CLOTH = 0x1c211f, LIGHT = 0x2c332e, TAN = 0xb08a4c;
  const soft = (color, w, h, l, x, y, z, r = 0.03, rx = 0, ry = 0, rz = 0) => pack.add(new RoundedBoxGeometry(w, h, l, 4, r), color, move(x, y, z, rx, ry, rz), true);
  soft(CLOTH, 0.31, 0.42, 0.17, 0, 1.265, -0.225, 0.06); soft(LIGHT, 0.29, 0.13, 0.19, 0, 1.475, -0.215, 0.05); soft(LIGHT, 0.22, 0.17, 0.07, 0, 1.165, -0.325, 0.03); soft(CLOTH, 0.20, 0.10, 0.05, 0, 1.335, -0.322, 0.02);
  for (const s of [-1, 1]) {
    soft(LIGHT, 0.07, 0.20, 0.12, s * 0.172, 1.16, -0.21, 0.03);
    soft(DARK, 0.022, 0.44, 0.012, s * 0.085, 1.27, -0.318, 0.005); soft(0x8d8f94, 0.030, 0.018, 0.016, s * 0.085, 1.40, -0.326, 0.005); soft(0x8d8f94, 0.030, 0.018, 0.016, s * 0.085, 1.10, -0.362, 0.005);
    soft(DARK, 0.052, 0.036, 0.26, s * 0.105, 1.522, -0.045, 0.012, -0.10); soft(DARK, 0.050, 0.30, 0.022, s * 0.112, 1.365, 0.158, 0.010, -0.12); soft(DARK, 0.022, 0.020, 0.30, s * 0.182, 1.13, -0.02, 0.006);
  }
  soft(DARK, 0.20, 0.022, 0.016, 0, 1.345, 0.178, 0.006); soft(accent(1), 0.036, 0.030, 0.020, 0, 1.345, 0.182, 0.006);
  pack.add(new THREE.CapsuleGeometry(0.043, 0.27, 6, 16), TAN, move(-0.198, 1.345, -0.235), true).add(new THREE.CylinderGeometry(0.020, 0.020, 0.05, 12), 0x3a3a40, move(-0.198, 1.545, -0.235), true);
  for (const y of [1.25, 1.43]) pack.add(new THREE.TorusGeometry(0.046, 0.008, 6, 18).rotateX(Math.PI / 2), DARK, move(-0.198, y, -0.235), true);
  soft(0xa8201a, 0.060, 0.040, 0.010, 0.045, 1.445, -0.312, 0.004); soft(0xc9ccd0, 0.10, 0.012, 0.010, 0, 1.285, -0.349, 0.003);
  pack.add(new THREE.TorusGeometry(0.030, 0.007, 6, 14, Math.PI), DARK, move(0, 1.540, -0.235), true);
  wear('spine_03', pack.mesh(gearPaint));
}

// The board: a painted deck, and a base and rim that glow.
const glowing = new THREE.MeshBasicMaterial({ fog: false }); glowing.color = glow.base;
const deckPaint = standard({ vertexColors: true, roughness: 0.55 }, s => {
  Object.assign(s.uniforms, boardPaint);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform sampler2D uNoise; uniform vec3 uA, uB, uC, uAccent; uniform int uPattern;\n' + FIVE_GLSL).replace('#include <color_fragment>', `#include <color_fragment>
    ${ACCENT_GLSL}
    if (vColor.g > 5.) {
      float lane = floor(vColor.r + .5), t = (vRest.z + ${BOARD_HALF}) / ${(BOARD_HALF * 2).toFixed(2)}; vec3 c = lane == 2. ? uC : lane == 1. || lane == 3. ? uB : uA;      // t: 0 at the nose, 1 at the tail
      if (uPattern == 1) { float g = texture2D(uNoise, vRest.xz * 1.5 + .13).g; c = mix(mix(uA, uB, texture2D(uNoise, vRest.xz * 1.1).r), uC, 1. - smoothstep(.03, .03 + fwidth(g) + .05, g)); }
      if (uPattern == 2) { float v = (vRest.z + abs(vRest.x)) * 5.5, f = abs(fract(v) - .5) - .25, s = fwidth(v) + .01; c = mix(uB, uA, smoothstep(-s, s, f)); }
      if (uPattern == 3) {
        float sun = length(vec2(vRest.x, vRest.z + .50)), s = fwidth(sun) + .001, hill = vRest.z - .06 - .9 * abs(fract(vRest.x * 5.5 + .2) - .5) * .18, far = fwidth(hill) + .001;
        c = mix(mix(uC, uB, smoothstep(.10, .52, t)), uA, smoothstep(.50, .98, t)); c = mix(c, vec3(1., .86, .62), 1. - smoothstep(.066 - s, .066 + s, sun)); c = mix(c, uA * .45, smoothstep(-far, far, hill));
      }
      if (uPattern == 4) { float v = (t + vRest.x * .5) * 5.; c = mix(five(clamp(floor(v), 0., 4.)), uA, lane == 0. || lane == 4. ? 1. : 0.); }
      diffuseColor.rgb = c;
    }`);
});
{
  const deck = new Parts(), base = new Parts(), ROWS = 30, COLS = [-1, -0.62, -0.2, 0.2, 0.62, 1], rows = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS * 2 - 1, a = Math.abs(t), tip = clamp((a - 0.74) / 0.26, 0, 1);
    rows.push({ z: t * BOARD_HALF, w: Math.max(0.006, (0.122 + 0.022 * Math.min(a / 0.74, 1) ** 2) * Math.sqrt(1 - tip * tip)), y: 0.10 * Math.pow(clamp((a - 0.68) / 0.32, 0, 1), 1.7) });
  }
  const quad = (into, color, a, b, c, d) => into.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)), color);
  for (let i = 0; i < ROWS; i++) {
    const p = rows[i], q = rows[i + 1], low = 0.006, high = 0.030;
    for (let c = 0; c < 5; c++) {
      const u = COLS[c], v = COLS[c + 1];
      quad(deck, deckLane(c), [u * p.w, p.y + high, p.z], [u * q.w, q.y + high, q.z], [v * q.w, q.y + high, q.z], [v * p.w, p.y + high, p.z]);
    }
    quad(base, GLOW, [-p.w, p.y + low, p.z], [p.w, p.y + low, p.z], [q.w, q.y + low, q.z], [-q.w, q.y + low, q.z]);
    for (const s of [-1, 1]) {
      const e = [[s * p.w, p.y + low, p.z], [s * p.w, p.y + high, p.z], [s * q.w, q.y + high, q.z], [s * q.w, q.y + low, q.z]];
      quad(base, GLOW, ...(s > 0 ? e : e.reverse()));
    }
  }
  for (const [z, turn] of [[-0.27, 0.28], [0.27, -0.08]]) {   // bindings; the boots belong to the rider
    deck.frame.copy(move(0, 0, z, 0, turn, 0));
    deck.box(0x3b3845, 0.27, 0.018, 0.15, 0, 0.038, 0).box(accent(1), 0.05, 0.022, 0.135, 0.065, 0.128, 0).box(0x3b3845, 0.05, 0.022, 0.135, -0.02, 0.172, 0);
    for (const k of [-1, 1]) deck.box(DARK, 0.22, 0.045, 0.012, -0.01, 0.065, k * 0.066);
  }
  const top = deck.mesh(deckPaint), under = new THREE.Mesh(base.geometry(), glowing);
  top.receiveShadow = false; top.frustumCulled = under.frustumCulled = false;
  leaner.add(top, under);
  board = { top, under };
}


// Spots on the snow under the board: a soft shadow, and the glow from the base.
const spot = (size, color, order, glow) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: softDot, transparent: true, depthWrite: false, fog: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.material.color = color.isColor ? color : new THREE.Color(color);      // a shared color changes with the board
  m.userData.size = size; m.renderOrder = order; m.frustumCulled = false;
  scene.add(m);
  return m;
};
export const shadow = spot([1.5, 2.5], 0x0b0712, 2), underglow = spot([1.1, 2.3], glow.under, 3, true), spots = [shadow, underglow];


for (const o of [figure]) o.traverse(c => c.layers.enable(MIRROR_LAYER));

/* ---------- Pose ---------- */
// Relaxed hands.
for (const s of ['l', 'r']) for (const [finger, curl] of [['index', 0.28], ['middle', 0.36], ['ring', 0.44], ['pinky', 0.52]]) for (const k of ['01', '02', '03']) { const b = bonesByName[`${finger}_${k}_${s}`]; if (b) b.rotateX(curl); }

const AXIS_Z = new THREE.Vector3(0, 0, 1), J = {};
for (const k of ['hip', 'up', 'faceHip', 'faceChest', 'left', 'foot', 'knee', 'elbow', 'hand', 'arm', 'pole', 'a', 'b', 'x', 'y', 'z', 'toe', 'eyes', 'front']) J[k] = new THREE.Vector3();
const turns = {}, at = {};                       // how far each bone is turned from rest, and where it is
for (const k of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle', 'upperarm', 'lowerarm', 'thigh', 'calf', 'foot']) { turns[k] = new THREE.Quaternion(); at[k] = new THREE.Vector3(); }
const basisA = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), rootQ = rest.root.q.clone(), rootInverse = bonesByName.root.matrixWorld.clone().invert();
function frameOf(dir, front, out) {
  J.y.copy(dir).normalize(); J.z.copy(front).addScaledVector(J.y, -front.dot(J.y)).normalize(); J.x.crossVectors(J.y, J.z);
  return out.setFromRotationMatrix(basisA.makeBasis(J.x, J.y, J.z));
}
// The frame of each bone at rest, prepared once.
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), restFrame = {};
for (const s of ['l', 'r']) for (const [bone, next] of [['thigh', 'calf'], ['calf', 'foot'], ['upperarm', 'lowerarm'], ['lowerarm', 'hand']]) {
  restFrame[`${bone}_${s}`] = frameOf(J.a.copy(rest[`${next}_${s}`].p).sub(rest[`${bone}_${s}`].p), Z, new THREE.Quaternion()).invert();
}
const turnTo = (name, dir, front, out) => frameOf(dir, front, out).multiply(restFrame[name]);
const upright = (dir, front, out) => frameOf(dir, front, out);          // the body's own rest frame has no turn
// Hang a bone: world turn from rest -> local rotation under its parent.
function setBone(name, turn, parentTurn, parentName) {
  qa.copy(turn).multiply(rest[name].q); qb.copy(parentTurn).multiply(rest[parentName].q).invert();
  bonesByName[name].quaternion.copy(qb.multiply(qa));
}
// Where a child joint ends up when its parent is turned.
const carry = (out, parentAt, parentTurn, child, parent) => out.copy(rest[child].p).sub(rest[parent].p).applyQuaternion(parentTurn).add(parentAt);
// Two-bone reach: finds the knee or elbow between a and b, bending toward `pole`. Pulls b in if it is too far.
function reach(a, b, l1, l2, pole, middle) {
  J.a.copy(b).sub(a);
  let d = J.a.length();
  const far = (l1 + l2) * 0.998;
  J.a.divideScalar(d);
  if (d > far) { d = far; b.copy(a).addScaledVector(J.a, d); }
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  J.b.copy(pole).addScaledVector(J.a, -pole.dot(J.a)).normalize();
  middle.copy(a).addScaledVector(J.a, along).addScaledVector(J.b, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
}
const face = (out, angle) => out.set(Math.cos(angle), 0, -Math.sin(angle));   // 0 faces the right edge, 90 degrees faces the nose


export function poseFigure(p) {
  const leanShare = Math.abs(p.lean) / LEAN_MAX, edge = Math.sign(p.lean) * BOARD_EDGE;
  // Roll the whole figure over the edge that is cutting the snow, so the board rises instead of sinking.
  spinner.rotation.set(0, p.spin, 0);
  leaner.rotation.set(p.pitch, 0, -p.lean);
  leaner.position.set(edge - edge * Math.cos(p.lean), edge * Math.sin(p.lean) + 0.021 + 0.004 * leanShare, 0);

  // Hips sink and move back as the knees bend, and push toward the inside of the turn.
  const fold = clamp(p.bend, 0, 1);
  J.hip.set(-0.05 - 0.17 * fold + Math.sin(p.lean) * 0.07, 0.17 + lerp(0.79, 0.37, fold), -0.02 - 0.05 * p.tuck);
  face(J.faceHip, 0.62 + p.twist * 0.10);
  face(J.faceChest, 1.16 - p.twist * 0.30 + p.tuck * 0.10);
  // The back tips forward with the crouch, and stays a little more upright than the legs in a turn.
  const tip = lerp(0.14, 0.92, fold) * (1 - 0.45 * p.air) + 0.22 * p.tuck - 0.10 * p.air + Math.sin(p.clock * 15) * 0.30 * p.hurt;
  J.up.set(0, Math.cos(tip), 0).addScaledVector(J.faceChest, Math.sin(tip)).applyAxisAngle(AXIS_Z, p.lean * 0.38);
  J.pole.copy(J.up).add(J.a.set(0, 1.4, 0));
  upright(J.pole, J.faceHip, turns.pelvis); upright(J.up, J.faceChest, turns.spine_03);
  turns.spine_01.copy(turns.pelvis).slerp(turns.spine_03, 0.36); turns.spine_02.copy(turns.pelvis).slerp(turns.spine_03, 0.72);
  at.pelvis.copy(J.hip);
  carry(at.spine_01, at.pelvis, turns.pelvis, 'spine_01', 'pelvis'); carry(at.spine_02, at.spine_01, turns.spine_01, 'spine_02', 'spine_01'); carry(at.spine_03, at.spine_02, turns.spine_02, 'spine_03', 'spine_02');
  bonesByName.pelvis.position.copy(J.hip).applyMatrix4(rootInverse);
  qa.copy(turns.pelvis).multiply(rest.pelvis.q); bonesByName.pelvis.quaternion.copy(qb.copy(rootQ).invert().multiply(qa));
  setBone('spine_01', turns.spine_01, turns.pelvis, 'pelvis'); setBone('spine_02', turns.spine_02, turns.spine_01, 'spine_01'); setBone('spine_03', turns.spine_03, turns.spine_02, 'spine_02');

  // Legs: feet stay strapped in, knees point over the toes.
  J.left.set(J.faceHip.z, 0, -J.faceHip.x);
  for (const s of ['l', 'r']) {
    const k = s === 'l' ? 1 : -1, hip = carry(at.thigh, at.pelvis, turns.pelvis, 'thigh_' + s, 'pelvis');
    J.pole.copy(J.faceHip).addScaledVector(J.left, 0.42 * k); J.front.copy(J.pole);
    J.foot.set(-0.065, 0.132, -0.27 * k);
    reach(hip, J.foot, THIGH, SHIN, J.pole, J.knee);
    turnTo('thigh_' + s, J.a.copy(J.knee).sub(hip), J.front, turns.thigh); turnTo('calf_' + s, J.a.copy(J.foot).sub(J.knee), J.front, turns.calf);
    face(J.toe, k > 0 ? 0.28 : -0.08); upright(Y, J.toe, turns.foot);
    setBone('thigh_' + s, turns.thigh, turns.pelvis, 'pelvis'); setBone('calf_' + s, turns.calf, turns.thigh, 'thigh_' + s); setBone('foot_' + s, turns.foot, turns.calf, 'calf_' + s);
  }

  // Arms: spread wider as the lean grows and tilted the other way, like someone on a tightrope.
  J.left.crossVectors(J.up, J.faceChest).normalize();
  for (const s of ['l', 'r']) {
    const k = s === 'l' ? 1 : -1, arm = carry(J.arm, at.spine_03, turns.spine_03, 'upperarm_' + s, 'spine_03'), hand = J.hand;
    const wide = lerp(0.37, 0.50, Math.max(leanShare, p.air)) - 0.18 * p.tuck;
    const sway = Math.sin(p.clock * 8 + k) * 0.014 * p.pace + Math.sin(p.clock * 2.1 + k * 2) * 0.012;
    hand.copy(J.left).multiplyScalar(wide * k).addScaledVector(J.faceChest, 0.17 - 0.30 * p.load);
    hand.y += lerp(-0.27, -0.08, leanShare) + 0.36 * p.air - 0.12 * p.load + 0.05 * p.tuck + sway + (0.30 + 0.22 * Math.sin(p.clock * 21 + k * 1.5)) * p.hurt;
    hand.applyAxisAngle(AXIS_Z, p.lean * 1.45);
    J.pole.copy(J.faceChest).multiplyScalar(0.27).addScaledVector(J.left, -0.02 * k).addScaledVector(J.up, -0.16);   // pulled in for a spin
    hand.lerp(J.pole, p.tight * 0.85).add(arm);
    J.pole.copy(J.faceChest).multiplyScalar(-0.5); J.pole.y -= 1; J.pole.addScaledVector(J.left, 0.35 * k);
    J.front.copy(J.pole).negate();
    reach(arm, hand, 0.283, 0.271, J.pole, J.elbow);
    turnTo('upperarm_' + s, J.a.copy(J.elbow).sub(arm), J.front, turns.upperarm); turnTo('lowerarm_' + s, J.a.copy(hand).sub(J.elbow), J.front, turns.lowerarm);
    setBone('upperarm_' + s, turns.upperarm, turns.spine_03, 'clavicle_' + s); setBone('lowerarm_' + s, turns.lowerarm, turns.upperarm, 'upperarm_' + s);
  }

  // Head: eyes down the hill, kept closer to level than the body. It looks ahead into a spin.
  J.pole.set(0, 1, 0).applyAxisAngle(AXIS_Z, p.lean * 0.55).addScaledVector(J.up, 0.35);
  face(J.eyes, Math.PI / 2 - 0.16 - p.twist * 0.28); J.eyes.y = 0.02;
  upright(J.pole, J.eyes, turns.Head); turns.neck_01.copy(turns.spine_03).slerp(turns.Head, 0.5);
  setBone('neck_01', turns.neck_01, turns.spine_03, 'spine_03'); setBone('Head', turns.Head, turns.neck_01, 'neck_01');
}
export { CENTER, GLSL, bonesByName, shared };
