// Gold coins: where they lie, how they look, picking them up, the count on the HUD and the wallet.
// All coins are drawn with one call. They spin, appear and fly to the rider in the shader, so a coin costs
// the processor nothing until it is picked up.
import * as THREE from 'three';
import { CENTER, GRAVITY, JUMP_SPEED, PHONE, STEP, clamp, blend, mix, terrain, zoneMix } from './core.js';
import { LINE_GAP, WAVE_GAP, course, jumpAt } from './course.js';
import { glowMaterial, scene } from './view.js';
import { MIRROR_LAYER, drawnY } from './ground.js';
import { play as playSound } from './sound.js';
import { load, save } from './store.js';

/* ---------- Where they lie ---------- */
// Meters down the run and meters right of the middle. A line goes from x to x2. A wave swings x2 to both
// sides of x. An arc starts where you have to jump, and its three middle coins are too high to reach from the snow.
// These are the places of a normal run. course.js makes such a list for every daily run, with the same number of coins.
const LOW = 0.95;
const TRACK = [
  ['line', 45, 0, 3, 6], ['wave', 86, 4, 2.8, 9], ['line', 160, 12, 17, 6], ['arc', 206, 12, 11], ['line', 248, 2, -8, 7], ['arc', 302, -14, -14],      // lava field
  ['line', 362, -5, 3, 6], ['arc', 412, 7, 7], ['wave', 458, 4, 2.8, 9], ['line', 540, -10.6, -10.6, 7], ['arc', 604, -7, -6], ['line', 678, 4, 9.5, 5], ['line', 766, 3, -3, 5],      // forest
  ['wave', 902, 0, 2.6, 7], ['arc', 1008, -5, -5], ['line', 1118, 3, 7.4, 6],      // ice cave
  ['line', 1284, 0, -6, 6], ['arc', 1396, -4, -4], ['wave', 1514, 3, 2.6, 7],      // harbor village
  ['line', 1704, 6, 11, 6], ['arc', 1792, 5, 5], ['line', 1882, -6, -11, 5],      // ship deck
];
const RIM = 2.6, RIM_GROUPS = 6;                 // three coins on the near-miss ring of six bombs, chosen in course.js
function lay(track) {
  const fixed = [];
  for (const [kind, d, x, x2, n = 5] of track) {
    const jump = jumpAt(d), top = JUMP_SPEED * JUMP_SPEED / (2 * GRAVITY);      // the arc is the jump itself
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), f = 0.1 + 0.8 * t;
      if (kind === 'arc') fixed.push({ x: x + (x2 - x) * t, d: d + jump * f, up: 1.3 + top * 4 * f * (1 - f) });
      else if (kind === 'wave') fixed.push({ x: x + x2 * Math.sin(t * 2 * Math.PI), d: d + i * WAVE_GAP, up: LOW });
      else fixed.push({ x: x + (x2 - x) * t, d: d + i * LINE_GAP, up: LOW });
    }
  }
  return fixed.sort((a, b) => a.d - b.d);
}
const usual = lay(TRACK), COUNT = usual.length, MAX = COUNT + RIM_GROUPS * 3, NEVER = 1e6;
export const coins = { fixed: usual, count: COUNT, max: MAX, x: new Float32Array(MAX), y: new Float32Array(MAX), d: new Float32Array(MAX), out: new Uint8Array(MAX), next: 0, groups: 0, chain: 0, chainLeft: 0 };      // out: 1 while it can be picked up

/* ---------- Look ---------- */
const RADIUS = 0.5, LOOKS = `
  attribute vec3 aSpot; attribute vec4 aLand; attribute vec3 aWhen; uniform vec3 uMe; uniform float uSpin;
  // aLand: ground height, its slope sideways and down the run, height above it. aWhen: phase, shown at, taken at.
  float sizeNow(float dist, float got) { return smoothstep(0., .22, uTime - aWhen.y) * (1. - got) * (1. - smoothstep(150., 175., dist)) * (1. + .55 * smoothstep(25., 110., dist)); }`;
const material = glowMaterial(LOOKS + `
  varying vec3 vP, vN, vW;
  void main() {
    float got = clamp((uTime - aWhen.z) / .16, 0., 1.), size = sizeNow(distance(aSpot, cameraPosition), got);
    if (size <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float a = uSpin * uTime * 2.9 + (uSpin > 0. ? aWhen.x : .35), c = cos(a), s = sin(a);
    mat3 turn = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
    vP = position; vN = turn * normal;
    vec4 w = vec4(mix(aSpot, uMe, got * got) + turn * position * size, 1.);
    vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * bend(w);
  }`, `
  varying vec3 vP, vN, vW;
  void main() {
    vec3 ray = vW - cameraPosition, v = -normalize(ray), n = normalize(vN), r = reflect(-v, n);
    float face = smoothstep(.9, .99, abs(normalize(cross(dFdx(vP), dFdy(vP))).z)), edge = 1. - max(dot(n, v), 0.);
    // The sign on both sides: a mountain with a crater.
    vec2 p = vP.xy / ${RADIUS.toFixed(2)}; float x = abs(p.x), soft = fwidth(p.y) + .012;
    float in_ = min(min((.56 - x) * .870 - (p.y + .38) * .494, (.14 + x * 1.143 - p.y + .06) * .658), p.y + .38);
    float sign_ = smoothstep(-soft, soft, in_) * face, line = (1. - smoothstep(.02, .02 + soft * 1.5, abs(in_))) * face, field = face * (1. - smoothstep(.74, .74 + soft, length(p)));
    vec3 gold = mix(vec3(1., .50, .075), vec3(1., .74, .30), clamp(edge * edge + sign_ * .55, 0., 1.));
    float sky = smoothstep(-.35, .95, dot(r, uUp));
    vec3 col = gold * (skyColor(r) * 1.5 + .22 + .85 * sky * sky) * mix(1., .58, field * (1. - sign_)) * (1. - .45 * line);
    col += vec3(1., .78, .42) * (pow(max(dot(n, v), 0.), 42.) * 1.5 + pow(max(dot(r, uSun), 0.), 50.) * 2.5) * (.55 + .45 * sign_);      // it flashes whenever a side turns to you
    gl_FragColor = vec4(mix(col, hazeColor(-v), hazeAmount(length(ray)) * .55), 1.);
  }`, { uniforms: { uMe: { value: new THREE.Vector3() }, uSpin: { value: 1 } } });
// A small shadow and a pool of gold light on the snow under each coin. They show how high it hangs.
const pool = glowMaterial(LOOKS + `
  varying vec2 vUv; varying float vA;
  void main() {
    float dist = distance(aSpot, cameraPosition), size = sizeNow(dist, clamp((uTime - aWhen.z) / .05, 0., 1.)) * (1. + .25 * aLand.w);
    if (size <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vUv = position.xz * 2.; vA = (1. - hazeAmount(dist)) / (1. + .45 * aLand.w);
    vec2 off = position.xz * 2.6 * size;
    gl_Position = projectionMatrix * viewMatrix * bend(vec4(aSpot.x + off.x, aLand.x + off.x * aLand.y + off.y * aLand.z + .05, aSpot.z + off.y, 1.));
  }`, `
  varying vec2 vUv; varying float vA;
  void main() { float r = length(vUv), glow = exp(-r * r * 5.) * smoothstep(1., .7, r), dark = 1. - smoothstep(.12, .46, r); gl_FragColor = vec4(vec3(1., .46, .07) * glow * .55 * vA, dark * .5 * vA); }`,
  { transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uMe: material.uniforms.uMe, uSpin: material.uniforms.uSpin } });
const spot = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), land = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), when = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
{
  const R = RADIUS, profile = [[0, .035], [.76, .035], [.80, .062], [.94, .062], [1, .035], [1, -.035], [.94, -.062], [.80, -.062], [.76, -.035], [0, -.035]].map(([r, h]) => new THREE.Vector2(r * R, -h));
  const disc = new THREE.LatheGeometry(profile, PHONE ? 16 : 24).toNonIndexed().rotateX(Math.PI / 2), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  disc.computeVertexNormals();                   // every bevel keeps its own edge
  coins.meshes = [[disc, material, 0], [flat, pool, 3]].map(([shape, look, order]) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index; g.attributes.position = shape.attributes.position; g.attributes.normal = shape.attributes.normal;
    g.setAttribute('aSpot', spot); g.setAttribute('aLand', land); g.setAttribute('aWhen', when); g.instanceCount = MAX;
    const m = new THREE.Mesh(g, look);
    m.frustumCulled = false; m.renderOrder = order;
    scene.add(m);
    return m;
  });
  coins.meshes[0].layers.enable(MIRROR_LAYER);   // the wet deck of the ship shows them too
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Placing ---------- */
let game;                                        // rider, run, bombs and a few functions, handed over by game.js
const under = {};
function put(i, x, d, up) {
  terrain(x, -d, under);
  const y = drawnY(x, -d);
  coins.x[i] = x; coins.d[i] = d; coins.y[i] = y + up;
  spot.setXYZ(i, x, y + up, -d); land.setXYZW(i, y, under.hx, under.hz, up);
  spot.needsUpdate = land.needsUpdate = true;
}
const time = (i, phase, shown, taken) => { when.setXYZ(i, phase, shown, taken); when.needsUpdate = true; };
export function resetCoins(goesOn) {             // every lap starts with all of them, except the ones behind its start
  bank();
  const here = -game.rider.pos.z;
  coins.fixed = course.coins ? lay(course.coins) : usual;
  coins.fixed.forEach((c, i) => { put(i, CENTER + c.x, c.d, c.up); time(i, i * 0.5, -10, NEVER); coins.out[i] = c.d > here ? 1 : 0; });
  for (let i = COUNT; i < MAX; i++) { coins.out[i] = 0; time(i, 0, NEVER, NEVER); }
  Object.assign(coins, { next: 0, groups: 0, chain: 0, chainLeft: 0 });
  if (!goesOn) game.run.coins = coins.bonus = 0;
  counting = 0;
}
const room = d => { zoneMix(d); return blend('limit') - 0.6; };
// The mark of some bombs carries three coins on its ring: close enough to count as a near miss, just clear of the rock.
function rimCoins(b) {
  const d = -b.to.z, side = b.to.x > CENTER ? -1 : 1, first = COUNT + coins.groups++ * 3;
  for (let k = 0; k < 3; k++) {
    const a = (k - 1) * 0.75, i = first + k;
    put(i, b.to.x + side * RIM * Math.cos(a), d + RIM * Math.sin(a), LOW); time(i, k * 0.5, game.clock() + k * 0.07, NEVER); coins.out[i] = 1;
  }
}
// A bomb that lands on coins throws them out to its ring, so no coin ever lies inside a rock.
function shove(b) {
  for (let i = 0; i < MAX; i++) {
    let x = coins.x[i] - b.to.x, d = coins.d[i] + b.to.z;
    const far = Math.hypot(x, d);
    if (!coins.out[i] || far >= 2.2) continue;
    if (Math.abs(x) < 0.3) x = b.to.x > CENTER ? -0.3 : 0.3;
    const grow = RIM / Math.hypot(x, d), most = room(coins.d[i]);
    let to = b.to.x + x * grow;
    if (Math.abs(to - CENTER) > most) to = b.to.x - x * grow;
    put(i, to, -b.to.z + d * grow, LOW);
  }
}

/* ---------- Picking up ---------- */
const REACH = 1.2, REACH_UP = 0.7;               // how far a coin may be from the body, sideways and above or below it
const TUNE = [0, 2, 4, 7, 9, 12];                // coins in a row climb a scale, in half tones
function take(i) {
  const { rider, run, emit, any, share } = game, x = coins.x[i], y = coins.y[i], z = -coins.d[i], v = rider.vel;
  coins.out[i] = 0; run.coins++; owed++;
  when.setZ(i, game.clock()); when.needsUpdate = true;
  playSound('coin', 1, (x - rider.pos.x) / 5, Math.pow(2, TUNE[Math.min(coins.chain++, TUNE.length - 1)] / 12));
  coins.chainLeft = 1.1 / STEP;
  for (let k = 0; k < 9 * share; k++) {          // sparks fly along with you, so you see them
    const a = any(0, 6.283), out = any(1.2, 4.2);
    emit(x, y, z, v.x * 0.8 + Math.cos(a) * out, v.y * 0.8 + any(0.5, 4), v.z * 0.8 + Math.sin(a) * out * 0.6, any(0.22, 0.5), k ? any(0.05, 0.12) : 0.34, 1, any(0.62, 0.84), any(0.14, 0.34), k ? 1 : 0.35, 0.5);
  }
}
function touches(i) {
  const { rider, normal: n } = game, p = rider.pos, x = coins.x[i] - p.x, y = coins.y[i] - p.y, z = -coins.d[i] - p.z;
  const up = x * n.x + y * n.y + z * n.z, above = up - clamp(up, 0.2, 1.6), flat = x * x + y * y + z * z - up * up;
  return flat / (REACH * REACH) + above * above / (REACH_UP * REACH_UP) < 1;
}
export function stepCoins() {                    // with every update of a run
  const { rider, run, bombs } = game;
  if (run.phase !== 'ride' || run.practice) return;
  if (coins.chainLeft > 0 && --coins.chainLeft <= 0) coins.chain = 0;
  for (const b of bombs) {
    if (b.state === 'flying' && b.t === game.markAt && b.rim && coins.groups < RIM_GROUPS) rimCoins(b);
    else if (b.state === 'landed' && b.t === 0) shove(b);
  }
  const d = -rider.pos.z;
  while (coins.next < COUNT && coins.d[coins.next] < d - 8) coins.next++;
  for (let i = coins.next; i < COUNT && coins.d[i] < d + 8; i++) if (coins.out[i] && touches(i)) take(i);
  for (let i = COUNT; i < COUNT + coins.groups * 3; i++) if (coins.out[i] && touches(i)) take(i);
}

/* ---------- HUD ---------- */
const $ = id => document.getElementById(id), number = n => Math.round(n).toLocaleString('en-US');
let drawn = -1, turn = 0;
export function drawCoins(at, warm) {            // every frame, with the place of the rider in this picture
  const { run } = game, on = warm || (!run.practice && run.phase !== 'menu');
  for (const m of coins.meshes) m.visible = on;
  material.uniforms.uMe.value.set(at.x, at.y + 1, at.z); material.uniforms.uSpin.value = calm.matches ? 0 : 1;
  if (drawn === run.coins) return;
  drawn = run.coins; $('coin-n').textContent = number(drawn);
  $('coins').className = drawn ? (turn ^= 1) ? 'a' : 'b' : '';
}

/* ---------- Wallet ---------- */
// A coin is yours the moment you touch it. Coins are written down when the run ends or is left, and when the
// page is hidden or closes. They are added to what is saved by then, so two open tabs do not lose any.
let owed = 0, counting = 0;
export function bank() {
  if (owed) { save({ coins: Math.min(load().coins + owed, 1e9) }); owed = 0; }
  return load().coins;
}
export function earn(n) { owed += n; coins.bonus += n; bank(); }      // a finished mission pays at once
export function spend(n) {                       // false, and nothing happens, when there are not enough
  const has = bank();
  if (has < n) return false;
  save({ coins: has - n });
  return true;
}
// The result: the coins of this run and its missions tick over into the wallet.
export function showCoins() {
  const got = game.run.coins + coins.bonus, total = bank(), mine = counting = performance.now();
  const box = $('haul'), full = total > 99999 ? 'long full ' : total > 9999 ? 'long ' : '', long = clamp(0.5 + got * 0.014, 0.6, 2) * 1000, wait = 550;
  const write = n => { $('haul-n').textContent = '+' + number(got); $('wallet-n').textContent = number(Math.max(0, total - got + n)); };      // some of them may be spent already
  box.setAttribute('aria-label', `${number(got)} coins this run, ${number(total)} in your wallet`);
  box.className = full;                         // five or six digits need the room of a label
  if (!got || calm.matches) return write(got);
  write(0);
  let shown = 0, heard = 0;
  requestAnimationFrame(function roll(now) {
    if (counting !== mine) return;
    const t = clamp((now - mine - wait) / long, 0, 1), n = Math.round(got * (1 - (1 - t) * (1 - t)));
    if (n !== shown) {
      shown = n; write(n); box.className = full + 'rolling';
      if (now - heard > 75) { heard = now; playSound('coin', 0.34, 0, 0.9 + 0.5 * t); }
    }
    if (t < 1) requestAnimationFrame(roll); else { box.className = full + 'done'; playSound('coin', 0.8, 0, 1.5); }
  });
}
addEventListener('pagehide', bank);
document.addEventListener('visibilitychange', () => { if (document.hidden) bank(); });

export function useCoins(hooks) { game = hooks; }
