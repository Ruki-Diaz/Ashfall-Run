// Zone 1: fountains of lava, smoke, basalt and boulders.
import * as THREE from 'three';
import { PHONE, CENTER, ZONES, landY, rnd, clamp } from './core.js';
import { VENT_COUNT, fireLight, glowMaterial, shared } from './view.js';
import { graphics, onGraphics } from './graphics.js';
import { matrix, place, scatter } from './world.js';
import { puffs } from './sky.js';

const z = ZONES[0];
/* ---------- Fountains ---------- */
const vents = [[-27, 52], [-33, 112], [36, 158], [-27, 204], [-36, 268], [34, 312], [-29, 356]].slice(0, VENT_COUNT)
  .map(([x, d]) => new THREE.Vector4(CENTER + x, landY(CENTER + x, -d), -d, x < -32 ? 1.1 : 1.3));
vents.forEach((v, i) => shared.uVents.value[i].copy(v));
{
  const PER = 420, n = PER * vents.length, g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1);
  const from = new Float32Array(n * 4), rand = Float32Array.from({ length: n * 4 }, () => rnd());
  for (let i = 0; i < n; i++) vents[i % vents.length].toArray(from, i * 4);      // in turns, so a phone can draw the first half
  g.index = plane.index; g.attributes.position = plane.attributes.position;
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4)); g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4)); onGraphics(() => { g.instanceCount = n * (PHONE ? 0.5 : 1) * (graphics.low ? 0.5 : 1); });
  const drops = new THREE.Mesh(g, glowMaterial(`
    attribute vec4 aFrom, aRand; varying vec2 vUv; varying vec3 vLight;
    void main() {
      float life = 1.7 + 2.3 * aRand.y, age = fract(aRand.x + uTime / life), t = age * life, round = floor(aRand.x + uTime / life);
      vec4 r = fract(aRand * 7.31 + round * vec4(.37, .71, .13, .59));
      float a = r.x * 6.283, out_ = (r.y * r.y) * 8.5, beat = .78 + .22 * sin(uTime * 2.1 + aFrom.z);
      vec3 v = vec3(cos(a) * out_, (11. + 20. * r.z) * aFrom.w * beat, sin(a) * out_);
      vec3 at = aFrom.xyz + vec3(cos(a), 0., sin(a)) * 1.6 * r.w + v * t + vec3(-1.6, -8.2, 0.) * t * t;
      vec3 now = v + vec3(-3.2, -16.4, 0.) * t;
      vec4 place = bend(vec4(at, 1.)), eye = viewMatrix * place, ahead = viewMatrix * (place + vec4(now * .05, 0.));
      vec2 dir = ahead.xy - eye.xy; float fast = length(dir); dir = fast > 1e-4 ? dir / fast : vec2(0., 1.);
      float size = mix(.08, .42, pow(r.w, 4.)) * (1. - age * .5), dist = length(eye.xyz);
      size = max(size, dist * .0015);
      eye.xy += dir * position.y * (size * 1.5 + fast * .8) + vec2(-dir.y, dir.x) * position.x * size;
      vUv = position.xy * 2.;
      vLight = mix(mix(vec3(5.5, 2.0, .34), vec3(4., .62, .06), smoothstep(0., .25, age)), vec3(1.5, .12, .02), smoothstep(.35, 1., age)) * smoothstep(1., .85, age) * (1. - hazeAmount(dist) * .6);
      gl_Position = projectionMatrix * eye;
    }`, `
    varying vec2 vUv; varying vec3 vLight;
    void main() { float r = length(vUv); gl_FragColor = vec4(vLight * (1. - smoothstep(.35, 1., r)), 1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  drops.frustumCulled = false; drops.renderOrder = 16;
  place(drops, -100, z.end, 400);

  // The body of the fountain: a sheet of fire that always faces the camera.
  const sheet = new THREE.InstancedBufferGeometry();
  sheet.index = plane.index; sheet.attributes.position = plane.attributes.position;
  sheet.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(vents.flatMap(v => v.toArray())), 4)); sheet.instanceCount = vents.length;
  const fire = new THREE.Mesh(sheet, glowMaterial(`
    attribute vec4 aFrom; varying vec2 vUv; varying float vSeed, vDist;
    void main() {
      vec2 q = vec2(position.x, position.y + .5); vUv = vec2(q.x * 2., q.y); vSeed = aFrom.z * .137;
      vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
      vec3 at = aFrom.xyz + right * q.x * 20. + vec3(0., 1., 0.) * (q.y * 23. * aFrom.w - 1.4);
      vec4 eye = viewMatrix * bend(vec4(at, 1.)); vDist = length(eye.xyz); gl_Position = projectionMatrix * eye;
    }`, `
    varying vec2 vUv; varying float vSeed, vDist;
    void main() {
      float y = vUv.y, sway = (texture2D(uNoise, vec2(y * .22 - uTime * .16, vSeed)).r - .5) * .7 * y, x = vUv.x - sway;
      float n = texture2D(uNoise, vec2(x * .26 + vSeed, y * .34 - uTime * .30)).r, m = texture2D(uNoise, vec2(x * .70 - vSeed, y * .62 - uTime * .55)).b, k = texture2D(uNoise, vec2(x * 1.9, y * 1.1 - uTime * .9) + vSeed).a;
      float wide = mix(.34, .62, pow(max(y, 0.), .7)) * (1. - smoothstep(.55, 1., y)) + .05;
      float body = 1. - abs(x) / wide, power = body * 1.1 + (n - .5) * 1.5 + (m - .5) * .9 - y * .75;
      float a = smoothstep(.0, .55, power) * smoothstep(0., .05, y);
      vec3 col = mix(vec3(.75, .050, .012), vec3(2.1, .30, .030), smoothstep(.15, .75, power + (k - .5) * .5));
      col = mix(col, vec3(3.6, 1.15, .16), smoothstep(.75, 1.25, power + (k - .5) * .7 + (1. - y) * .15));
      gl_FragColor = vec4(col * (1. - hazeAmount(vDist) * .5), a * .88 * smoothstep(14., 34., vDist));
    }`, { transparent: true, depthWrite: false }));
  fire.frustumCulled = false; fire.renderOrder = 14;
  place(fire, -100, z.end, 400);
}
const columns = vents.map(v => ({ x: v.x, y: v.y + 5, z: v.z }));
place(puffs(columns, 24, { rise: 40, size0: 7, size1: 30, speed: 0.075, lean: 17, cool: 0x6e4354, hot: 0xff4a1a, heat: 1.15, alpha: 0.72, fogged: 0.8, lit: 0.5, spread: 1.5 }), -100, z.end, 420);
// Thin smoke from cracks beside the track, and haze that creeps over the sand.
{
  const list = [];
  for (let i = 0; i < 18; i++) { const d = 20 + i * 23 + rnd(-8, 8), x = CENTER + (i % 2 ? 1 : -1) * rnd(23, 60); list.push({ x, y: landY(x, -d) - 0.5, z: -d }); }
  place(puffs(list, 9, { rise: 15, size0: 2.5, size1: 12, speed: 0.07, lean: 7, cool: 0x8a6f7c, hot: 0xb0705c, alpha: 0.34, fogged: 0.9, lit: 0.45 }), -100, z.end, 260);
}

/* ---------- Boulders and broken basalt ---------- */
{
  const sets = {};
  const put = (name, x, d, size, sink, flat = 1) => (sets[name] ||= []).push(matrix(x, landY(x, -d) - size * sink, -d, size, rnd(-0.18, 0.18), rnd(0, 6.28), rnd(-0.18, 0.18), 1, flat, 1));
  for (let i = 0; i < 120; i++) {
    const d = rnd(-14, z.end + 26), s = rnd() < 0.5 ? -1 : 1, off = 22.5 + 46 * Math.pow(rnd(), 1.9), x = CENTER + s * off, near = off < 44;
    const pick = rnd();
    if (pick < 0.34) put('boulderA_' + (near ? 0 : 1), x, d, rnd(1.5, 3.6), 0.10, rnd(1, 1.5));
    else if (pick < 0.68) put('boulderB_' + (near ? 0 : 1), x, d, rnd(2.4, 6.5), 0.10, rnd(1, 1.5));
    else if (pick < 0.86) put('rockA_' + (near ? 0 : 1), x, d, rnd(10, 26), 0.02);
    else put('cliff_' + (near ? 0 : 1), x + s * 7, d, rnd(0.8, 1.8), 0.1);
  }
  for (let i = 0; i < 150; i++) { const d = rnd(-10, z.end + 20), x = CENTER + (rnd() < 0.5 ? -1 : 1) * rnd(20.6, 30); put('rockB_1', x, d, rnd(4, 13), 0.005); }
  for (const name in sets) place(scatter(name, sets[name], { tint: '#8b6f78' }), -100, z.end + 20, 420);
}
// A real light at the fountain nearest to the rider. Fixed in number, so no shader ever has to change.
export function updateFire(d, now) {
  let near = vents[0], far = Infinity;
  for (const v of vents) { const q = Math.abs(-v.z - d - 12); if (q < far) { far = q; near = v; } }
  fireLight.position.set(near.x, near.y + 7, near.z);
  fireLight.intensity = 340 * clamp(1 - (far - 20) / 60, 0, 1) * (0.86 + 0.14 * Math.sin(now * 9) * Math.sin(now * 5.3));
  fireLight.intensity *= clamp((z.end - d) / 40, 0, 1);
}
