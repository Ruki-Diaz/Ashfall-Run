// Zone 3: the ice cave with its beams of daylight.
import * as THREE from 'three';
import { CENTER, DEG, ZONES, baseY, landY, noise, noiseOut, rnd } from './core.js';
import { SHAFT_COUNT, glowMaterial, shared } from './view.js';
import { matrix, place, scatter } from './world.js';
import { puffs } from './sky.js';
import { files } from './assets.js';

export const CAVE_FROM = ZONES[2].start - 6, CAVE_TO = ZONES[2].end + 4;
// Tunnel wall at angle a (0 right, half a turn left), d meters down the run.
export function caveWall(a, d, out, grow = 1) {
  noise(a * 1.5 + 3, d / 23); const big = noiseOut[0];
  noise(a * 4.1, d / 8 + 40); const small = noiseOut[0];
  noise(a * 9.0, d / 3.6 + 90); const fine = noiseOut[0];
  const open = 1 + 0.35 * Math.max(0, 1 - Math.min(d - CAVE_FROM, CAVE_TO - d) / 26);     // wider at both ends
  const r = (1.06 + big * 0.34 + small * 0.13 + fine * 0.045) * open * grow;
  return out.set(CENTER + Math.cos(a) * 16.5 * r, baseY(d) + Math.sin(a) * 14.5 * r, -d);
}
const iceLook = melt => glowMaterial(`
  varying vec3 vW, vN; varying vec2 vAt;
  void main() {
    vAt = uv; vec4 p = vec4(position, 1.); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    p = modelMatrix * p; vW = p.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * p;
  }`, `
  varying vec3 vW, vN; varying vec2 vAt; uniform float uExit, uMelt; uniform sampler2D uRockN;
  void main() {
    vec3 ray = vW - cameraPosition; float dist = length(ray); vec3 v = -ray / dist, n = normalize(vN);
    if (dot(n, v) < 0.) n = -n;
    vec2 p = vAt, side = vAt;
    vec3 a = texture2D(uNoise, p / 53.).rgb, b = texture2D(uNoise, p / 17.).rgb; float fine = texture2D(uNoise, p / 5.).a;
    vec2 k = texture2D(uRockN, side / 11.).xy * 2. - 1. + (texture2D(uRockN, side / 3.7).xy * 2. - 1.) * .5;
    n = normalize(n + vec3(k.x, 0., k.y) * .75 * (1. - smoothstep(40., 120., dist)) + vec3(b.r - .5, b.b - .5, 0.) * .5);
    // Dark teal ice, lighter where the ice is thin, with glowing veins running through it.
    float thin = smoothstep(.30, .80, a.r * .7 + b.b * .4);
    vec3 body = mix(vec3(.0036, .017, .023), vec3(.010, .118, .112), thin * thin) * (.55 + .9 * fine);
    float facing = max(dot(n, normalize(vec3(.55, .62, .35))), 0.), skyward = .5 + .5 * n.y;
    vec3 col = body * (.55 + 1.9 * facing) + vec3(.045, .070, .088) * pow(facing, 2.) * (.4 + fine) + vec3(.014, .030, .042) * skyward;
    float warpd = texture2D(uNoise, p / 78. + (a.rb - .5) * .11 + (b.rb - .5) * .035).g, warp2 = texture2D(uNoise, p / 31. + (b.rb - .5) * .09).g;
    float where = .06 + .94 * smoothstep(.46, .66, texture2D(uNoise, p / 97. + .3).b), vein = (1. - smoothstep(.0, .024, warpd)) * where + (1. - smoothstep(.0, .030, warp2)) * .14 * smoothstep(.50, .68, a.b);
    float halo = (1. - smoothstep(.0, .20, warpd)) * where;
    col += vec3(.075, .62, .50) * (vein * .62 + halo * halo * .09);
    col += pow(1. - abs(dot(n, v)), 4.) * vec3(.02, .13, .14);
    float lit = 0.;
    for (int i = 0; i < ${SHAFT_COUNT}; i++) { vec3 q = (vW - uShafts[i].xyz) * vec3(.8, .55, .8); lit += exp(-dot(q, q) / 46.); }
    lit = min(lit, 1.2);
    col += lit * (body * 2.6 + vec3(.075, .105, .100) * facing + vec3(.030, .036, .032));
    float day = pow(smoothstep(uExit - 80., uExit + 6., -vW.z), 2.);
    col += day * vec3(.62, .30, .27) * (.35 + .65 * max(-n.z, 0.)) * (.4 + .6 * fine);     // daylight at the exit
    if (uMelt > .5) {
      float out_ = smoothstep(3., 20., -vAt.y + (a.r - .5) * 16.);
      vec3 stone = vec3(.030, .025, .036) * (.5 + 1.1 * fine) * (.6 + facing) + vec3(.155, .145, .195) * smoothstep(.34, .62, n.y + (b.r - .5) * .9) * (.5 + .7 * fine);
      col = mix(col, stone, out_ * .93);
    }
    float f = hazeAmount(dist);
    gl_FragColor = vec4(mix(col, hazeColor(ray / dist), f), mix(1., 1. - smoothstep(.45, .96, f), uMelt));
  }`, { side: THREE.DoubleSide, transparent: melt > 0, uniforms: { uExit: { value: CAVE_TO }, uMelt: { value: melt }, uRockN: { value: files.ground.rockN } } });
const iceMaterial = iceLook(0), icicleMaterial = iceLook(0), glacierMaterial = iceLook(1);   // the glacier front fades into the sky when far away
{
  const A0 = -0.35, A1 = Math.PI + 0.35;
  const grid = (rows, cols, material, point, melt) => {
    const pos = new Float32Array(rows * cols * 3), at = new Float32Array(rows * cols * 2), index = [], v = new THREE.Vector3();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      point(r / (rows - 1), c / (cols - 1), v).toArray(pos, (r * cols + c) * 3);
      at[(r * cols + c) * 2] = (A0 + (A1 - A0) * c / (cols - 1)) * 17; at[(r * cols + c) * 2 + 1] = melt(r / (rows - 1));   // meters around and along, for the veins
      if (r < rows - 1 && c < cols - 1) { const i = r * cols + c; index.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(at, 2)); g.setIndex(index); g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  };
  place(grid(Math.round((CAVE_TO - CAVE_FROM) / 1.5), 56, iceMaterial, (r, c, v) => caveWall(A0 + (A1 - A0) * c, CAVE_FROM + (CAVE_TO - CAVE_FROM) * r, v), r => (CAVE_TO - CAVE_FROM) * r), CAVE_FROM, CAVE_TO);
  // The glacier front around the entrance: the tunnel mouth stretched outward into a jagged cliff.
  const mouth = new THREE.Vector3();
  place(grid(30, 90, glacierMaterial, (r, c, v) => {
    const a = A0 + (A1 - A0) * c;
    caveWall(a, CAVE_FROM, v); mouth.set(CENTER, baseY(CAVE_FROM), -CAVE_FROM);
    const grow = 0.93 + 7 * r * r + r * 0.67;     // starts just inside the tunnel, so no gap shows
    noise(c * 14, r * 7); const jag = noiseOut[0]; noise(c * 37, r * 17); const jag2 = noiseOut[0];
    v.sub(mouth).multiplyScalar(grow).add(mouth);
    v.y += (jag * 16 + jag2 * 6) * r; v.z += (jag * 13 + jag2 * 6 + 7 * Math.sin(r * 3.1)) * Math.min(1, r * 3) - r * 22 + 1.5;
    return v;
  }, r => -60 * r), CAVE_FROM, CAVE_FROM + 6, 340);

  /* ---------- Beams of daylight ---------- */
  const shaftMaterial = glowMaterial(`
    varying vec3 vN, vW; varying float vH;
    void main() {
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
      vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vW = w.xyz; vH = position.y + .5;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`, `
    varying vec3 vN, vW; varying float vH;
    void main() {
      vec3 ray = vW - cameraPosition; float dist = length(ray);
      float facing = abs(dot(normalize(vN), ray / dist)), body = smoothstep(.02, 1., facing); body = mix(body, body * body, .75);
      float dusty = .62 + .75 * texture2D(uNoise, vec2(vW.x * .045 + uTime * .008, vW.y * .03 + vW.z * .02 + uTime * .016)).r;
      float rays = .55 + .9 * texture2D(uNoise, vec2(atan(vN.x, vN.z) * .9, vH * .06 + .3)).b;
      float a = body * dusty * rays * mix(.60, 1.25, pow(clamp(vH, 0., 1.), 1.5)) * smoothstep(.0, .10, vH) * smoothstep(1.5, 8., dist) * (1. - hazeAmount(dist) * .45);
      gl_FragColor = vec4(mix(vec3(.74, .80, .70), vec3(1.20, 1.02, .80), vH) * a * .80, clamp(a * .72, 0., 1.));
    }`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const shafts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.80, 1, 1, 40, 1, true), shaftMaterial, SHAFT_COUNT);
  // The hole in the roof each beam comes from, with a ragged edge.
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(1.5, 40).rotateX(Math.PI / 2), glowMaterial(`
    varying vec2 vUv; varying vec3 vRay; varying float vSeed;
    void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vUv = position.xz; vRay = w.xyz - cameraPosition; vSeed = instanceMatrix[3].z * .013; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    varying vec2 vUv; varying vec3 vRay; varying float vSeed;
    void main() {
      float r = length(vUv), a = atan(vUv.y, vUv.x), n = texture2D(uNoise, vec2(a * .48 + vSeed, .2 + vSeed)).a, m = texture2D(uNoise, vec2(a * .16, vSeed)).r;
      float edge = .74 + (n - .5) * .55 + (m - .5) * .45;
      gl_FragColor = vec4(mix(vec3(3.4, 3.1, 2.6), vec3(1.5, 1.5, 1.35), r) * (1. - hazeAmount(length(vRay)) * .6), 1. - smoothstep(edge - .05, edge + .02, r));
    }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SHAFT_COUNT);
  const top = new THREE.Vector3(), foot = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (let i = 0; i < SHAFT_COUNT; i++) {
    const d = CAVE_FROM + 32 + i * 29.5, sideways = [-5, 1, -7, 3, -6, -1, -8, 2, -4, -7, 1, -5, -2][i], wide = [2.7, 1.9, 3.0, 2.2, 1.8, 2.8, 2.3, 1.9, 2.9, 2.1, 2.7, 1.9, 2.4][i];
    foot.set(CENTER + sideways, baseY(d) - 0.6, -d);
    caveWall([1.34, 1.14, 1.40, 1.02, 1.36, 1.18, 1.46, 1.06, 1.30, 1.42, 1.10, 1.34, 1.22][i], d + 7, top, 0.97);
    shared.uShafts.value[i].set(foot.x, foot.y, foot.z, wide * 1.15);
    dir.copy(top).sub(foot);
    const long = dir.length();
    q.setFromUnitVectors(up, dir.normalize());
    holes.setMatrixAt(i, m.compose(top, q, new THREE.Vector3(wide, wide, wide)));
    shafts.setMatrixAt(i, m.compose(foot.add(top).multiplyScalar(0.5), q, new THREE.Vector3(wide, long, wide)));
  }
  shafts.frustumCulled = holes.frustumCulled = false; shafts.renderOrder = 14; holes.renderOrder = 13;
  place(shafts, CAVE_FROM, CAVE_TO, 120); place(holes, CAVE_FROM, CAVE_TO, 120);

  /* ---------- Icicles, rocks and mist ---------- */
  const COUNT = 300, cone = new THREE.ConeGeometry(1, 1, 9, 3).rotateX(Math.PI).translate(0, -0.5, 0);
  const icicles = new THREE.InstancedMesh(cone, icicleMaterial, COUNT), v = new THREE.Vector3();
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(-ZONES[2].tilt / DEG, 0, 0));
  for (let i = 0; i < COUNT; i++) {
    const mouthRow = i < 40, a = mouthRow ? rnd(0.5, Math.PI - 0.5) : rnd(0.75, Math.PI - 0.75), d = mouthRow ? CAVE_FROM + rnd(0, 2) : rnd(CAVE_FROM + 4, CAVE_TO - 4);
    caveWall(a, d, v, 1.02);
    const long = rnd(0.9, 4.0) * (rnd() < 0.15 ? 1.5 : 1), wide = long * rnd(0.05, 0.11) + 0.07;
    icicles.setMatrixAt(i, m.compose(v, lean, new THREE.Vector3(wide, long, wide)));
  }
  icicles.frustumCulled = false;
  place(icicles, CAVE_FROM, CAVE_TO);
  const list = [], small = [];
  for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, d = rnd(CAVE_FROM + 6, CAVE_TO - 4), x = CENTER + s * rnd(11.4, 15.5); list.push(matrix(x, landY(x, -d) - 0.5, -d, rnd(1.4, 3.6), rnd(-0.2, 0.2), rnd(0, 6.28), rnd(-0.2, 0.2), 1, rnd(1.2, 2.6), 1)); }
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, d = rnd(CAVE_FROM, CAVE_TO), x = CENTER + s * rnd(10.2, 14); small.push(matrix(x, landY(x, -d) - 0.1, -d, rnd(5, 14), rnd(-0.2, 0.2), rnd(0, 6.28), 0)); }
  place(scatter('boulderB_0', list, { tint: '#3f6670', snow: 0.45 }), CAVE_FROM, CAVE_TO, 170);
  place(scatter('rockA_1', small, { tint: '#3f6670', snow: 0.4 }), CAVE_FROM, CAVE_TO, 120);
  const mist = [];
  for (let d = CAVE_FROM + 12; d < CAVE_TO; d += 12) for (const s of [-1, 1]) mist.push({ x: CENTER + s * rnd(6, 13), y: landY(CENTER + 8, -d) + 0.6, z: -d });
  place(puffs(mist, 2, { rise: 5, size0: 12, size1: 24, speed: 0.05, lean: 4, cool: 0x5f7f88, hot: 0x54737c, alpha: 0.22, fogged: 0.9, flat: true }), CAVE_FROM, CAVE_TO, 110);
}
