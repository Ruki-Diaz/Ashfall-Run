// Sky, sea, mountains, volcano, birds and every kind of smoke.
import * as THREE from 'three';
import { PHONE, DEG, FADES, RUN_END, ZONES, baseY, clamp, noise, noiseOut, rnd, lerp } from './core.js';
import { GLSL, STACK_COUNT, SUN_SIDE, camera, glowMaterial, look, scene, shared } from './view.js';
import { files } from './assets.js';

// Everything in this group follows the camera and leans with the slope.
export const sky = new THREE.Group();
scene.add(sky);

const closed = { value: 0 };                     // how much the gorge's gloom covers the sky
/* ---------- Dome: the real sunset photo, colored like the reference ---------- */
const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), glowMaterial(`
  varying vec3 vDir, vLocal;
  void main() { vLocal = position; vDir = mat3(modelMatrix) * position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }`, `
  uniform sampler2D uSky; uniform float uClosed; varying vec3 vDir, vLocal;
  void main() {
    vec3 dir = normalize(vDir), at = normalize(vLocal);
    float up = at.y, side = atan(at.x, -at.z);
    vec3 photo = pow(textureLod(uSky, vec2(.604 - ${(SUN_SIDE / 2 / Math.PI).toFixed(5)} + side / 6.2831853, clamp(asin(clamp(up, 0., 1.)) / 1.5707963, .002, .998)), 0.).rgb, vec3(2.2));
    photo /= max(1. - photo, .02);
    float light = dot(photo, vec3(.3, .5, .2));
    vec3 col = skyColor(dir) * clamp(mix(1., light / 1.6, .62), .48, 1.22);
    // Thin dark streaks of cloud, lit from below near the sun.
    vec2 q = vec2(side * 1.15, up * 7.5);
    float wide = texture2D(uNoise, q * vec2(.42, .62) + vec2(uTime * .0008, .13)).r, fine = texture2D(uNoise, q * vec2(.9, 2.6) + wide * .10).b;
    float streak = smoothstep(.585, .69, wide * .72 + fine * .34) * smoothstep(.055, .16, up) * (1. - smoothstep(.55, .9, up));
    float edge = smoothstep(.53, .60, wide * .72 + fine * .34) * smoothstep(.05, .14, up) * (1. - smoothstep(.5, .8, up));
    float s = max(dot(dir, uSun), 0.);
    col += edge * (1. - streak) * vec3(.16, .055, .060) * (.25 + 1.1 * pow(s, 4.));
    col = mix(col, vec3(.066, .046, .112) + vec3(.20, .08, .06) * pow(s, 8.), streak * .74);
    float veil = 1. - .55 * streak;
    col += (vec3(1., .50, .26) * pow(s, 16.) * .16 + vec3(1., .74, .50) * pow(s, 220.) * .8) * veil;
    col += vec3(5., 4.2, 3.2) * smoothstep(.99965, .99985, s) * veil;
    col = mix(col, hazeColor(dir), (1. - smoothstep(-.01, .075, up)) * .55);
    gl_FragColor = vec4(mix(col, uHaze * .8, uClosed * (1. - .25 * smoothstep(.0, .3, up))), 1.);
  }`, { side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: files.sky }, uClosed: closed } }));
dome.renderOrder = 10; dome.frustumCulled = false;     // after the land and the sea, so only the sky you can see is computed
sky.add(dome);

/* ---------- Soft puffs of smoke and mist ---------- */
// They always face the camera, rise, grow and fade. Everything moves on the graphics card.
const puffMaterial = o => glowMaterial(`
  attribute vec3 aFrom; attribute vec4 aRand;
  uniform float uRise, uSize0, uSize1, uSpeed, uLean, uFlat, uThin;
  varying vec2 vUv; varying float vAge, vHigh; varying vec3 vRay; varying vec4 vRand;
  void main() {
    if (uThin > .5 && gl_InstanceID % 2 == 1) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float age = fract(aRand.x + uTime * uSpeed * (.8 + .4 * aRand.y));
    vec3 at = aFrom + uUp * (uRise * age) + vec3(-uLean * age * age + (aRand.z - .5) * uSize0, 0., (aRand.w - .5) * uSize0);
    vec4 world = bend(modelMatrix * vec4(at, 1.)), eye = viewMatrix * world;
    float turn = uFlat > .5 ? (aRand.w - .5) * .5 : aRand.z * 6.28 + uTime * .05 * (aRand.w - .5), size = mix(uSize0, uSize1, sqrt(age)) * (.7 + .6 * aRand.y);
    vec2 wing = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size * vec2(1., uFlat > .5 ? .42 : 1.);
    eye.xy += wing; vHigh = uFlat > .5 ? uRise * age + wing.y : 9.;
    vUv = position.xy; vAge = age; vRand = aRand; vRay = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * eye;
  }`, `
  uniform vec3 uCool, uHot; uniform float uAlpha, uFogged, uFade, uLit;
  varying vec2 vUv; varying float vAge, vHigh; varying vec3 vRay; varying vec4 vRand;
  void main() {
    float r = length(vUv) * 2., dist = length(vRay);
    float n = texture2D(uNoise, vUv * .33 + vRand.zw).r, n2 = texture2D(uNoise, vUv * .33 + vRand.zw + vec2(.018, .018)).r, fine = texture2D(uNoise, vUv * 1.1 + vRand.wy).b;
    float a = (1. - smoothstep(.10, 1., r + (n - .5) * 1.15 + (fine - .5) * .35)) * (1. - smoothstep(.62, 1., r)) * smoothstep(0., .07, vAge) * pow(max(1. - vAge, 0.), 1.3) * uAlpha;
    a *= smoothstep(3., 16., dist) * smoothstep(.3, 4.2, vHigh);          // ground mist thins out before it touches the ground
    float s = max(dot(vRay / dist, uSun), 0.), relief = clamp(.5 + (n - n2) * 7. + vUv.y * .5, 0., 1.);
    vec3 col = mix(uHot, uCool, smoothstep(0., .30, vAge)) * (.45 + .95 * relief) + vec3(1., .46, .24) * uLit * (pow(s, 5.) * .8 + relief * .12);
    gl_FragColor = vec4(mix(col, hazeColor(vRay / dist), hazeAmount(dist) * uFogged), a * uFade);
  }`, {
  transparent: true, depthWrite: false,
  uniforms: {
    uRise: { value: o.rise }, uSize0: { value: o.size0 }, uSize1: { value: o.size1 }, uSpeed: { value: o.speed }, uLean: { value: o.lean }, uFlat: { value: o.flat ? 1 : 0 },
    uCool: { value: new THREE.Color(o.cool) }, uHot: { value: new THREE.Color(o.hot).multiplyScalar(o.heat || 1) }, uAlpha: { value: o.alpha }, uFogged: { value: o.fogged }, uLit: { value: o.lit || 0 },
    uFade: o.fade || { value: 1 },
  },
});
export function puffs(columns, perColumn, options) {
  const plane = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index; geo.attributes.position = plane.attributes.position;
  const from = [], rand = [];
  for (const c of columns) for (let i = 0; i < perColumn; i++) {
    const wide = options.spread || 0;
    const at = [c.x + rnd(-wide, wide), c.y, c.z + rnd(-wide, wide)], own = [(i + rnd(0, 0.7)) / perColumn, rnd(), rnd(), rnd()];
    if (PHONE && i % 2) continue;                // half the smoke and mist on a phone
    from.push(...at); rand.push(...own);
  }
  geo.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(from), 3));
  geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(new Float32Array(rand), 4));
  geo.instanceCount = from.length / 3;
  const mesh = new THREE.Mesh(geo, puffMaterial(options));
  mesh.frustumCulled = false; mesh.renderOrder = 15;
  return mesh;
}

/* ---------- Mountains around the bay ---------- */
// One sheet of land around the viewer, lifted where a mountain stands and left out where there is sea.
const PEAKS = [      // degrees right of the middle, meters away, height, width, how ragged
  [-6, 4300, 820, 1150, 1.0], [-15, 4200, 620, 1100, 1.0], [-25, 4000, 560, 950, 1.0], [5, 4600, 640, 950, 1.0], [12, 4800, 460, 750, 1.0], [-38, 3700, 720, 1000, 1.0],
  [-30, 2350, 480, 720, 1.0], [-22, 2300, 300, 520, 1.0], [-15, 2350, 150, 330, 1.0], [-46, 2000, 640, 800, 1.0], [-27, 1500, 260, 380, 1.0], [-19, 1480, 120, 240, 1.0], [-58, 1500, 560, 700, 1.0],
  [36, 2900, 620, 800, 1.0], [47, 2500, 720, 850, 1.0], [30, 3100, 300, 480, 1.0], [62, 2000, 620, 750, 1.0], [13, 2450, 46, 230, 0.4],
];
const mountainFade = { value: 1 };
export const mountains = (() => {
  const ROWS = 150, COLS = 330, pos = new Float32Array(ROWS * COLS * 3), index = [];
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i += 3) {
    const dist = 1000 * Math.pow(6.2, r / (ROWS - 1)), a = (-72 + 144 * c / (COLS - 1)) / DEG, x = Math.sin(a) * dist, z = -Math.cos(a) * dist;
    let h = 0, sum = 0, f = 1 / 760, amp = 1;
    for (let o = 0; o < 6; o++, f *= 2.05, amp *= 0.46) { noise(x * f + o * 7.1, z * f + 3.3); sum += amp * (1 - Math.abs(noiseOut[0]) * 2.6); }
    for (const [az, away, high, wide, rough] of PEAKS) {
      const px = Math.sin(az / DEG) * away, pz = -Math.cos(az / DEG) * away, q = Math.hypot(x - px, z - pz) / wide;
      if (q < 1.5) { const body = Math.exp(-q * q * 3.1) * 1.06 - 0.06; h = Math.max(h, body * high * lerp(1, 0.58 + 0.31 * sum, rough)) + Math.min(h, Math.max(body * high, 0)) * 0.10; }
    }
    pos[i] = x; pos[i + 1] = h - 14; pos[i + 2] = z;
  }
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
    const i = r * COLS + c, y = k => pos[k * 3 + 1];
    if (Math.max(y(i), y(i + 1), y(i + COLS), y(i + COLS + 1)) < -4) continue;
    index.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  const m = new THREE.Mesh(g, glowMaterial(`
    varying vec3 vN, vP, vRay;
    void main() { vN = mat3(modelMatrix) * normal; vP = position; vec4 w = modelMatrix * vec4(position, 1.); vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    varying vec3 vN, vP, vRay;
    void main() {
      if (vP.y < -3.) discard;
      float dist = length(vRay); vec3 dir = vRay / dist, n = normalize(vN);
      vec2 e = vec2(.004, 0.), q = vP.xz / 900. + vP.y / 700.;
      vec2 g = vec2(texture2D(uNoise, q + e.xy).r - texture2D(uNoise, q - e.xy).r, texture2D(uNoise, q + e.yx).r - texture2D(uNoise, q - e.yx).r);
      n = normalize(n + vec3(-g.x, 0., -g.y) * 3.2);
      float detail = texture2D(uNoise, vP.xz / 310. + vP.y / 260.).b;
      vec3 rock = mix(vec3(.030, .026, .048), vec3(.085, .060, .078), detail);
      float facing = max(dot(n, normalize(uSun + uUp * .35)), 0.), open = .5 + .5 * dot(n, uUp);
      vec3 col = rock * (vec3(2.9, 1.45, .95) * facing * 1.15 + vec3(.42, .48, .98) * open);
      float h = max(vP.y, 0.);
      col += vec3(.62, .50, .52) * (1. - smoothstep(0., 5., h + detail * 5. - 3.)) * .35 * (1. - smoothstep(2200., 4200., dist));   // surf line
      float air = 1. - exp(-pow(dist / 5600., 1.5)), mist = exp(-h / 110.) * smoothstep(1300., 3900., dist) * .55;
      vec3 veil = mix(vec3(.125, .140, .290), skyColor(normalize(dir - uUp * (dot(dir, uUp) - .03))), .16 + .30 * pow(max(dot(dir, uSun), 0.), 3.));
      gl_FragColor = vec4(mix(col, veil, clamp(air + mist * (1. - air), 0., 1.)), 1.);
    }`));
  m.frustumCulled = false;
  return m;
})();
sky.add(mountains);

/* ---------- The volcano across the water, seen from the harbor and the ship ---------- */
const volcanoFade = { value: 0 };
export const volcano = new THREE.Group();
{
  const geo = new THREE.CylinderGeometry(1, 1, 1, 120, 40, true), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i));
    noise(Math.cos(a) * 3.1 + 9, Math.sin(a) * 3.1 + t * 1.3); const wide = noiseOut[0];
    noise(Math.cos(a) * 11, Math.sin(a) * 11 + t * 2.2); const ridge = Math.abs(noiseOut[0]);
    const r = 92 + 720 * Math.pow(1 - t, 2.1) * (1 + wide * 0.35) + ridge * 95 * Math.pow(1 - t, 1.3) * (0.25 + t);
    p.setXYZ(i, Math.cos(a) * r, t * 400 + Math.max(0, t - 0.9) * 10 * Math.sin(a * 2 + 1) * 14 - 8, Math.sin(a) * r);
  }
  geo.computeVertexNormals();
  const cone = new THREE.Mesh(geo, glowMaterial(`
    varying vec3 vN, vP, vRay;
    void main() { vN = mat3(modelMatrix) * normal; vP = position; vRay = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
    varying vec3 vN, vP, vRay;
    void main() {
      float h = clamp(vP.y / 392., 0., 1.), around = atan(vP.z, vP.x);
      float n = texture2D(uNoise, vec2(around * 2.2, h * .55)).r;
      vec3 col = vec3(.050, .038, .060) * (.6 + .8 * n) * (vec3(2.9, 1.35, .80) * max(dot(normalize(vN), normalize(uSun + uUp * .25)), 0.) + vec3(.6, .55, .95));
      float river = (1. - smoothstep(.0, .03 + .03 * h, abs(texture2D(uNoise, vec2(around * .75, h * .22)).b - .5))) * smoothstep(.30, .85, h + (n - .5) * .3);
      col += vec3(1., .16, .022) * (river * 2.6 + smoothstep(.84, 1., h) * .5);
      vec3 veil = mix(vec3(.150, .140, .270), skyColor(normalize(vRay - uUp * dot(vRay, uUp))), .30);
      gl_FragColor = vec4(mix(col, veil, (1. - smoothstep(-.05, .7, h)) * .55 + .28), 1.);
    }`));
  const plume = puffs([{ x: 0, y: 385, z: 0 }], 46, { rise: 520, size0: 130, size1: 560, speed: 0.011, lean: 900, cool: 0x5a4560, hot: 0xff6a2a, heat: 1.5, alpha: 0.8, fogged: 0, lit: 0.25, fade: volcanoFade });
  plume.renderOrder = 12;
  volcano.add(cone, plume);
  volcano.position.set(-1750, 0, -3100);
}
sky.add(volcano);

/* ---------- Sea ---------- */
const SEA_TILT = ZONES[4].tilt, SEA_AT_BOW = baseY(RUN_END) - 17;
export const seaY = d => SEA_AT_BOW + (RUN_END - d) * Math.tan(SEA_TILT / DEG);
// Rock stacks beside the ship. The sea shader draws surf around them.
export const stacks = Array.from({ length: STACK_COUNT }, () => new THREE.Vector4(0, 0, 0, 1));
export const SEA_GLSL = `
  uniform vec4 uStacks[${STACK_COUNT}]; uniform float uNear;
  vec3 seaColor(vec3 at, vec3 ray, vec2 flow) {
    float dist = length(ray); vec3 v = ray / dist;
    float far = smoothstep(60., 1100., dist);
    vec2 turned = mat2(.80, .60, -.60, .80) * flow;            // layers at odd angles and sizes hide the repeat
    vec2 a = flow / 61. + uTime * vec2(.007, .016), b = turned / 23. + uTime * vec2(-.022, .012), e = vec2(.012, 0.);
    vec2 wave = vec2(texture2D(uNoise, a + e.xy).r - texture2D(uNoise, a - e.xy).r, texture2D(uNoise, a + e.yx).r - texture2D(uNoise, a - e.yx).r) * 3.4
              + vec2(texture2D(uNoise, b + e.xy).b - texture2D(uNoise, b - e.xy).b, texture2D(uNoise, b + e.yx).b - texture2D(uNoise, b - e.yx).b) * 2.2;
    vec2 swell = vec2(texture2D(uNoise, turned / 410. + uTime * .002).r, texture2D(uNoise, turned.yx / 330. - uTime * .003).b) - .5;
    wave = mix(wave, swell * .22, far) + swell * .16;
    vec3 n = normalize(uUp + vec3(wave.x, 0., wave.y) * .55);
    vec3 r = reflect(v, n); r += uUp * max(0., .03 - dot(r, uUp)); r = normalize(r);
    float fres = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 4.2);
    float crest = texture2D(uNoise, a).r * .6 + texture2D(uNoise, b).b * .4;
    vec3 deep = mix(vec3(.007, .046, .062), vec3(.014, .135, .138), smoothstep(.35, .75, crest));
    float sunny = pow(clamp(dot(normalize(v - uUp * dot(v, uUp)), normalize(uSun - uUp * dot(uSun, uUp))), 0., 1.), 5.);
    vec3 col = mix(deep, skyColor(r) * mix(vec3(.26, .48, .58), vec3(.92, .86, .88), max(sunny, 1. - uNear * .8)), clamp(fres + far * .06, 0., 1.));
    float s = max(dot(r, uSun), 0.);
    vec3 side = normalize(cross(uUp, uSun)); float across = dot(v, side) - dot(uSun, side);
    float path = exp(-across * across * 26.);                  // the bright road under the sun
    float glint = smoothstep(.52, .80, texture2D(uNoise, flow * vec2(1., .45) / mix(13., 90., far) + uTime * vec2(.02, .03)).r * .6 + texture2D(uNoise, turned / mix(7., 60., far) - uTime * .03).b * .5);
    col += vec3(1., .54, .30) * (pow(s, 28.) * .24 + path * .07) + vec3(1., .74, .48) * (pow(s, 260.) * 1.6 + path * glint * (.55 + 1.1 * pow(max(dot(v, uSun), 0.), 12.)));
    // Surf around the rocks and a few whitecaps.
    float foam = smoothstep(.60, .72, crest + (texture2D(uNoise, flow / 7.3).r - .5) * .30) * .62 * (1. - far) * uNear;
    if (uNear > .5) for (int i = 0; i < ${STACK_COUNT}; i++) {
      float q = length(at.xz - uStacks[i].xy) / uStacks[i].z, ring = (1. - smoothstep(.95, 2.1, q)) * smoothstep(.3, .9, q);
      foam = max(foam, ring * smoothstep(.40, .66, texture2D(uNoise, flow / 19. + uTime * .012).r * .55 + texture2D(uNoise, flow / 6.1 - uTime * .02).b * .45 + ring * .16));
    }
    col = mix(col, vec3(.60, .60, .70), clamp(foam, 0., 1.) * .9);
    float air = 1. - exp(-pow(dist / 5200., 1.5));
    return mix(col, skyColor(normalize(v - uUp * (dot(v, uUp) - .012))) * .92 + hazeColor(v) * .05, air);
  }`;
const seaLook = { uStacks: { value: stacks }, uNear: { value: 0 }, uFlow: { value: new THREE.Vector2() } };
export const sea = new THREE.Mesh(new THREE.PlaneGeometry(15000, 15000, 24, 24), glowMaterial(`
  varying vec3 vW; varying vec2 vFlow; uniform vec2 uFlow;
  void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vFlow = position.xy * vec2(1., -1.) + uFlow; gl_Position = projectionMatrix * viewMatrix * w; }`, `
  ${SEA_GLSL} varying vec3 vW; varying vec2 vFlow;
  void main() { gl_FragColor = vec4(seaColor(vW, vW - cameraPosition, vFlow), 1.); }`, { uniforms: seaLook }));
sea.renderOrder = 9; sea.frustumCulled = false;
scene.add(sea);

/* ---------- Birds over the bay ---------- */
const birds = (() => {
  const n = 16, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .18, 1, 0, -.1, 0, 0, -.22, 0, 0, .18, 0, 0, -.22, -1, 0, -.1], 3));
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => rnd()), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, glowMaterial(`
    attribute vec4 aRand;
    void main() {
      float t = uTime * (.05 + .02 * aRand.x) + aRand.y * 1.4, flap = sin(uTime * (7. + 3. * aRand.z) + aRand.w * 30.) * .55 + .15;
      vec3 at = vec3(95. + 75. * cos(t) + 40. * aRand.z, -26. + 30. * aRand.x, -330. - 90. * sin(t) - 120. * aRand.w), p = position * 3.4;
      p.y += abs(p.x) * flap; float turn = t + 1.57;
      p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(at + p, 1.);
    }`, 'void main() { gl_FragColor = vec4(.045, .035, .060, 1.); }', { side: THREE.DoubleSide }));
  m.frustumCulled = false;
  return m;
})();
sky.add(birds);

/* ---------- Per frame ---------- */
const HARBOR = ZONES[3].start;
export function updateSky(d, tilt, warmUp) {
  sky.position.copy(camera.position); sky.rotation.x = -tilt;
  const near = d > ZONES[2].end - 200, hidden = d > ZONES[2].start + 30 && !near;       // nothing outside shows deep inside the cave
  const c = camera.position;
  // High on the mountain the sea lies far below and comes along; at the harbor it is a real surface.
  const drop = near ? (c.y - seaY(-c.z)) * Math.cos(tilt) : look.seaDrop;
  closed.value = clamp((d - FADES[0][0]) / 110, 0, 1) * clamp((ZONES[2].end - d) / 60, 0, 1) * 0.72;
  mountains.position.y = volcano.position.y = -drop;
  mountains.scale.y = near ? 0.72 : 1;
  mountains.visible = warmUp || !hidden; birds.visible = warmUp || d < 430 || d > HARBOR + 60;
  volcano.visible = warmUp || d > HARBOR;
  volcanoFade.value = d > HARBOR ? clamp((d - HARBOR) / 120, 0, 1) : 0;
  sea.visible = warmUp || !hidden;
  seaLook.uNear.value = near ? 1 : 0;
  const t = near ? SEA_TILT / DEG : tilt;
  if (near) sea.position.set(c.x, seaY(-c.z), c.z);
  else sea.position.set(c.x, c.y - drop * Math.cos(tilt), c.z + drop * Math.sin(tilt));
  sea.rotation.x = -Math.PI / 2 - t;
  seaLook.uFlow.value.set(c.x, c.z);
}
export { dome, GLSL };
