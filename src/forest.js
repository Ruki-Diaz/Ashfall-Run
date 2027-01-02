// Zone 2: 3,000 bare dead trees in a dark gorge.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { PHONE, CENTER, DEG, FADES, ZONES, blend, landY, noise, noiseOut, rnd, zoneMix } from './core.js';
import { scene, standard } from './view.js';
import { graphics, onGraphics } from './graphics.js';
import { matrix, place, scatter } from './world.js';
import { puffs } from './sky.js';

const TREE_COUNT = 3000, KINDS = 3;
// A dead tree of height 1: a bent trunk with a broken top and a few bare branches, as tapered tubes.
function deadTree(kind, simple) {
  const pos = [], nor = [], uv = [], v = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3();
  let seed = 50 + kind * 17;
  const any = (lo, hi) => { seed = (seed * 16807) % 2147483647; return lo + (hi - lo) * (seed / 2147483647); };
  const tube = (points, radii, sides) => {
    const rings = points.map((p, i) => {
      up.copy(points[Math.min(i + 1, points.length - 1)]).sub(points[Math.max(i - 1, 0)]).normalize();
      side.set(0, 0, 1).cross(up); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); q.crossVectors(up, side);
      return Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * 6.2832; v.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a)); return [p.x + v.x * radii[i], p.y + v.y * radii[i], p.z + v.z * radii[i], v.x, v.y, v.z, k / sides, p.y]; });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k], d = rings[i + 1][k + 1];
      for (const t of radii[i + 1] < 1e-4 ? [a, b, c] : [a, b, c, b, d, c]) { pos.push(t[0], t[1], t[2]); nor.push(t[3], t[4], t[5]); uv.push(t[6], t[7]); }
    }
  };
  const grow = (from, dir, length, radius, depth, sides, parts) => {
    const points = [from.clone()], radii = [radius], d = dir.clone(), end = depth === 0 ? 0.30 : 0;
    for (let i = 1; i <= parts; i++) {
      d.x += any(-0.16, 0.16) * (depth ? 1.7 : 0.55); d.z += any(-0.16, 0.16) * (depth ? 1.7 : 0.55); d.y += depth ? 0.10 : 0; d.normalize();
      points.push(points[i - 1].clone().addScaledVector(d, length / parts)); radii.push(radius * (1 - (1 - end) * i / parts));
    }
    tube(points, radii, sides);
    return { points, radii };
  };
  const trunk = grow(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(any(-0.05, 0.05), 1, any(-0.05, 0.05)), 1, [0.021, 0.026, 0.017][kind], 0, simple ? 3 : 7, simple ? 2 : 7);
  if (!simple) tube([new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(0, 0.035, 0)], [0.050, 0.020], 7);        // spread roots
  const count = simple ? 4 : [8, 5, 10][kind];
  for (let i = 0; i < count; i++) {
    const t = kind === 1 ? any(0.45, 0.95) : any(0.28, 0.97), at = t * (trunk.points.length - 1), k = Math.min(Math.floor(at), trunk.points.length - 2);
    const from = trunk.points[k].clone().lerp(trunk.points[k + 1], at - k), a = i * 2.4 + any(-0.5, 0.5), rise = any(0.25, 1.0);
    const long = (kind === 1 ? 0.16 : 0.27) * any(0.6, 1.25) * (1.25 - t * 0.55), thick = 0.0085 * (1.3 - t * 0.6);
    const arm = grow(from, new THREE.Vector3(Math.cos(a), rise, Math.sin(a)).normalize(), long, thick, 1, simple ? 2 : 4, simple ? 1 : 4);
    if (!simple) for (let j = 0; j < 2; j++) {
      const b = a + any(0.5, 1.1) * (j ? -1 : 1);
      grow(arm.points[1 + j], new THREE.Vector3(Math.cos(b), any(0.3, 1.1), Math.sin(b)).normalize(), long * any(0.35, 0.6), thick * 0.5, 2, 3, 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return mergeVertices(g);                          // triangles share their corners, so the graphics card works on a third of the points
}
const bark = standard({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }, s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBark;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vBark = vec3(uv, 0.);
    #ifdef USE_INSTANCING
      vBark.z = fract(instanceMatrix[3].x * .37 + instanceMatrix[3].z * .11);
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBark; uniform sampler2D uNoise;').replace('#include <color_fragment>', `#include <color_fragment>
    float grain = texture2D(uNoise, vec2(vBark.x * .5 + vBark.z, vBark.y * .55)).b, split = texture2D(uNoise, vec2(vBark.x * 1. + vBark.z, vBark.y * .12 + vBark.z)).a, patch_ = texture2D(uNoise, vec2(vBark.x * .5 + vBark.z * 3., vBark.y * 1.3)).r;
    vec3 wood = mix(vec3(.50, .43, .41), vec3(.92, .82, .76), grain) * mix(.42, 1., smoothstep(.34, .52, split));
    wood = mix(wood, vec3(.085, .066, .072), smoothstep(.52, .64, patch_) * .85);
    diffuseColor.rgb *= wood * mix(.45, 1., smoothstep(-.02, .22, vBark.y));`)
  .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.105, .095, .125) * pow(max(dot(normal, normalize(vViewPosition)), 0.), 1.3);');
});

// The trees stand in a table sorted by distance. Fixed pools show the ones near the rider: full trees
// that cast shadows, full trees without, and simple ones. Nothing is created in a run.
let TREE_SHADOW, TREE_FULL;                      // a shadow is up to 40 m long, so trees to 100 m can reach the 60 m where shadows end
const TREE_FAR = 300;
export const trees = { m: new Float32Array(TREE_COUNT * 16), c: new Float32Array(TREE_COUNT * 3), x: new Float32Array(TREE_COUNT), d: new Float32Array(TREE_COUNT), kind: new Uint8Array(TREE_COUNT), shownAt: NaN };
const shapes = Array.from({ length: KINDS }, (_, k) => [deadTree(k, false), deadTree(k, true)]);
// forest[kind * 3 + level]: 0 casts shadows, 1 full without shadow, 2 simple.
export const forest = shapes.flatMap(([full, plain]) => [full, full, plain].map((shape, level) => {
  const mesh = new THREE.InstancedMesh(shape, bark, Math.ceil(TREE_COUNT / KINDS) + 1);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = level === 0; mesh.receiveShadow = level === 0; mesh.frustumCulled = false; mesh.count = 0;
  scene.add(mesh);
  return mesh;
}));
{
  const from = FADES[0][0], to = ZONES[1].end - 4, list = [];
  const q = new THREE.Quaternion(), yaw = new THREE.Quaternion(), lean = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  while (list.length < TREE_COUNT) {
    const d = rnd(from, to), off = 13.9 + 84 * Math.pow(rnd(), 1.35);
    if (d < FADES[0][1] && rnd() > (d - from) / (FADES[0][1] - from)) continue;   // thins out toward the lava
    const x = CENTER + (rnd() < 0.5 ? -off : off), size = rnd(8, 18) * (off > 40 ? 1.1 : 1);
    noise(x / 21, d / 21); if (noiseOut[0] < -0.16 && off > 20) continue;          // stands and clearings
    zoneMix(d);
    lean.setFromAxisAngle(new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).normalize(), rnd() < 0.10 ? rnd(0.25, 0.55) : rnd(0, 0.10));
    q.setFromAxisAngle(X, -blend('tilt') / DEG).multiply(lean).multiply(yaw.setFromAxisAngle(Y, rnd(0, 6.28)));
    const wide = size * rnd(0.85, 1.35), shade = rnd(0.62, 1.15);
    list.push({ x, d, m: new THREE.Matrix4().compose(new THREE.Vector3(x, landY(x, -d), -d), q, new THREE.Vector3(wide, size, wide)), c: [shade, shade * rnd(0.93, 1), shade * rnd(0.92, 1.05)] });
  }
  list.sort((a, b) => a.d - b.d).forEach((t, i) => { trees.x[i] = t.x; trees.d[i] = t.d; trees.kind[i] = i % KINDS; trees.m.set(t.m.elements, i * 16); trees.c.set(t.c, i * 3); });
}
onGraphics(() => { const { low } = graphics; TREE_SHADOW = PHONE ? low ? 45 : 70 : low ? 60 : 100; TREE_FULL = PHONE ? low ? 60 : 95 : low ? 80 : 150; trees.shownAt = NaN; });
export function showTrees(d) {                   // runs again every 3 m
  if (Math.abs(d - trees.shownAt) < 3) return;
  trees.shownAt = d;
  for (const mesh of forest) mesh.count = 0;
  for (let i = 0; i < TREE_COUNT; i++) {
    const ahead = trees.d[i] - d;
    if (ahead < -14) continue;
    if (ahead > TREE_FAR) break;
    const dist = Math.hypot(ahead, trees.x[i] - CENTER), mesh = forest[trees.kind[i] * 3 + (dist < TREE_SHADOW ? 0 : dist < TREE_FULL ? 1 : 2)];
    const n = mesh.count++, m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
    for (let k = 0; k < 16; k++) m[n * 16 + k] = trees.m[i * 16 + k];
    for (let k = 0; k < 3; k++) c[n * 3 + k] = trees.c[i * 3 + k];
  }
  for (const mesh of forest) {
    mesh.visible = mesh.count > 0;
    if (!mesh.count) continue;
    for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, mesh.count * size); a.needsUpdate = true; }   // send only the part in use
  }
}

/* ---------- Cliffs, boulders, fallen wood and ground mist ---------- */
{
  const a = ZONES[1].start, b = ZONES[1].end, sets = {};
  const put = (name, x, d, size, sink, ry = rnd(0, 6.28), flat = 1, lean = 0.12) => (sets[name] ||= []).push(matrix(x, landY(x, -d) - size * sink, -d, size, rnd(-lean, lean), ry, rnd(-lean, lean), 1, flat, 1));
  for (let d = a + 30; d < b + 4; d += 11) for (const s of [-1, 1]) {
    put('cliff_0', CENTER + s * rnd(25, 31), d + rnd(-4, 4), rnd(2.8, 4.6), 0.25, -s * Math.PI / 2 + rnd(-0.5, 0.5), rnd(0.9, 1.35), 0.08);
    put('cliff_1', CENTER + s * rnd(40, 58), d + rnd(-5, 5), rnd(3.0, 4.6), 0.3, -s * Math.PI / 2 + rnd(-0.5, 0.5), rnd(0.9, 1.3), 0.08);
  }
  for (let i = 0; i < 90; i++) { const s = rnd() < 0.5 ? -1 : 1, x = CENTER + s * rnd(15.5, 27), d = rnd(a + 10, b); rnd() < 0.5 ? put('boulderA_1', x, d, rnd(0.7, 1.7), 0.06) : put('boulderB_1', x, d, rnd(1.2, 3.4), 0.06); }
  for (const name in sets) place(scatter(name, sets[name], { tint: '#736a80', snow: 1 }), a - 60, b + 6, 230);
  const wood = { log_0: [], snag_0: [], branchA_0: [], branchB_0: [], branchC_0: [] };
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, d = rnd(a + 24, b - 6), x = CENTER + s * rnd(15.2, 24); wood.log_0.push(matrix(x, landY(x, -d) + 0.25, -d, rnd(0.9, 1.9), rnd(-0.1, 0.1), rnd(0, 6.28), rnd(-0.1, 0.25))); }
  for (let i = 0; i < 56; i++) { const s = i % 2 ? 1 : -1, d = rnd(a + 20, b - 4), x = CENTER + s * rnd(14.2, 22); wood.snag_0.push(matrix(x, landY(x, -d) - 0.3, -d, rnd(1.2, 3.4), -0.28 + rnd(-0.12, 0.12), rnd(0, 6.28), rnd(-0.16, 0.16), 1.15, 1.25, 1.15)); }
  for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, d = rnd(a + 20, b - 4), x = CENTER + s * rnd(13.6, 21); wood['branch' + 'ABC'[i % 3] + '_0'].push(matrix(x, landY(x, -d) + 0.05, -d, rnd(1.2, 2.8), rnd(-0.3, 0.3), rnd(0, 6.28), rnd(-0.3, 0.3))); }
  for (const name in wood) place(scatter(name, wood[name], { tint: '#d8c8c4', snow: 0.5 }), a - 60, b + 6, 150);
  const mist = [];
  for (let d = a + 20; d < b + 6; d += 12) for (const s of [-1, 0, 1]) { const x = CENTER + s * 17 + rnd(-6, 6); mist.push({ x, y: landY(x, -d) + 1.2, z: -d }); }
  place(puffs(mist, 2, { rise: 2.5, size0: 15, size1: 26, speed: 0.045, lean: 3, cool: 0x8f85a6, hot: 0x857b9c, alpha: 0.50, fogged: 0.9, flat: true }), a - 40, b + 6, 130);
}
