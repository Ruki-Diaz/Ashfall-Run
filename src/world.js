// Building blocks for everything that stands on the land: shape collector, scattered models, lamps.
import * as THREE from 'three';
import { DEG, blend, landY, mix, zoneMix } from './core.js';
import { dress, glowMaterial, renderer, scene, standard } from './view.js';
import { MIRROR_LAYER } from './ground.js';
import { files } from './assets.js';

// Collects colored shapes into one mesh, so a whole village costs a single draw call.
export class Parts {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.frame = new THREE.Matrix4(); }
  // Stand upright (as the tilted horizon sees it) on the land at this point.
  at(x, d, turn = 0, y = landY(x, -d), tilt = 0) {
    zoneMix(d);
    this.frame.makeRotationFromEuler(new THREE.Euler(-Math.max(tilt, blend('tilt')) / DEG, 0, 0)).multiply(new THREE.Matrix4().makeRotationY(turn)).setPosition(x, y, -d);
    return this;
  }
  add(geo, color, local, smooth = false, light = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4().multiplyMatrices(this.frame, local || new THREE.Matrix4());
    g.applyMatrix4(m);
    if (!smooth) g.computeVertexNormals();
    const c = new THREE.Color(color).multiplyScalar(light), n = g.attributes.position.count;
    for (const v of g.attributes.position.array) this.pos.push(v);
    for (const v of g.attributes.normal.array) this.nor.push(v);
    for (let i = 0; i < n; i++) this.col.push(c.r, c.g, c.b);
    return this;
  }
  box(color, w, h, l, x, y, z, rx = 0, ry = 0, rz = 0, light = 1) {
    return this.add(new THREE.BoxGeometry(w, h, l), color, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), false, light);
  }
  tube(color, r0, r1, h, x, y, z, sides = 10) {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, sides), color, new THREE.Matrix4().makeTranslation(x, y + h / 2, z), sides > 9);
  }
  ball(color, r, x, y, z, flat = 1) { return this.add(new THREE.SphereGeometry(r, 14, 10).scale(1, flat, 1), color, new THREE.Matrix4().makeTranslation(x, y, z), true); }
  beam(color, a, b, thick, sides = 0) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const shape = sides ? new THREE.CylinderGeometry(thick / 2, thick / 2, dir.length(), sides) : new THREE.BoxGeometry(thick, dir.length(), thick);
    return this.add(shape, color, new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), sides > 0);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  mesh(material, shadows = true) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = shadows; m.receiveShadow = shadows;
    return m;
  }
}

const withPlace = s => {                          // gives the shader the place and the real normal of each pixel
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vUpN;').replace('#include <project_vertex>', `#include <project_vertex>
    vec4 wPlace = vec4(transformed, 1.); vec3 wNormal = objectNormal;
    #ifdef USE_INSTANCING
      wPlace = instanceMatrix * wPlace; wNormal = mat3(instanceMatrix) * wNormal;
    #endif
    vW = (modelMatrix * wPlace).xyz; vUpN = normalize(mat3(modelMatrix) * wNormal);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vUpN; uniform sampler2D uNoise;');
};
// Paint with a little dirt and wear, so large walls are not one flat color.
export const paint = standard({ vertexColors: true, roughness: 0.62 }, s => {
  withPlace(s);
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    vec2 side = abs(vUpN.x) > .6 ? vW.zy : abs(vUpN.y) > .7 ? vW.xz : vW.xy;
    float dirt = texture2D(uNoise, side / 13.).r * .6 + texture2D(uNoise, side * vec2(1., .25) / 3.1).b * .4;
    diffuseColor.rgb *= .58 + .84 * dirt;`);
});
export const lit = dress(new THREE.MeshBasicMaterial({ vertexColors: true }));

// Objects are only drawn while the rider is near them.
export const placed = [];
export function place(object, from, to, ahead = 300, mirrored = false) {
  if (mirrored) object.layers.enable(MIRROR_LAYER);
  scene.add(object); placed.push({ object, from, to, ahead });
  return object;
}

/* ---------- Scattered models ---------- */
// Copies of one scanned model in a single draw call, tinted, and with snow on top where asked.
const scanned = new Map();
function scanMaterial(name, tint, snow) {
  const key = name + tint + snow;
  if (scanned.has(key)) return scanned.get(key);
  const from = files.meshes[name].material, m = standard({ map: from.map, normalMap: from.normalMap, normalScale: new THREE.Vector2(1.15, 1.15), color: new THREE.Color(tint), roughness: 0.86 }, s => {
    withPlace(s); s.uniforms.uSnowy = { value: snow };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnowy;').replace('#include <map_fragment>', `
      vec3 scan = texture2D(map, vMapUv).rgb; scan = mix(vec3(dot(scan, vec3(.33))), scan, .38);
      diffuseColor.rgb *= scan;
      if (uSnowy > 0.) {
        float n = texture2D(uNoise, vW.xz / 9. + vW.y / 13.).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .44, .56), smoothstep(.40, .62, vUpN.y + (n - .5) * .7) * uSnowy);
      }`);
  });
  scanned.set(key, m);
  return m;
}
export function scatter(name, matrices, { tint = '#ffffff', snow = 0, shadows = true } = {}) {
  const mesh = new THREE.InstancedMesh(files.meshes[name].geometry, scanMaterial(name, tint, snow), matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = mesh.receiveShadow = shadows;
  mesh.computeBoundingSphere();
  return mesh;
}

/* ---------- Lamps ---------- */
// Small bright points. They never get smaller than two pixels, so the bloom around them stays calm.
export const lamps = [];                         // [place, red, green, blue, size in meters, blink 0 or 1]
export const lampPixels = { value: 400 };
export function makeLamps(list, from, to, ahead) {
  const g = new THREE.BufferGeometry(), at = [], color = [], look = [];
  for (const [p, r, gr, b, size, blink = 0] of list) { at.push(p.x, p.y, p.z); color.push(r, gr, b); look.push(size, blink); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aColor', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 2));
  const m = new THREE.Points(g, glowMaterial(`
    attribute vec3 aColor; attribute vec2 aLook; uniform float uPixels; varying vec3 vLight;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.), eye = viewMatrix * w; float dist = length(eye.xyz);
      float want = aLook.x * 3.4 * uPixels * projectionMatrix[1][1] / dist, size = max(want, 5.);
      vLight = aColor * min(1., pow(want / size, .8)) * (1. - hazeAmount(dist) * .7) * (aLook.y > .5 ? .35 + .65 * step(.5, fract(uTime * .7 + position.z * .013)) : 1.);
      gl_Position = projectionMatrix * eye; gl_Position.z -= .0006 * gl_Position.w; gl_PointSize = size;
    }`, `
    varying vec3 vLight;
    void main() {
      vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), core = 1. - smoothstep(.18, .42, r), halo = pow(max(1. - r, 0.), 2.6);
      float star = pow(max(1. - abs(q.x) * 1.02, 0.), 3.) * exp(-abs(q.y) * 22.) + pow(max(1. - abs(q.y) * 1.02, 0.), 3.) * exp(-abs(q.x) * 22.);
      gl_FragColor = vec4(vLight * (core + halo * .16 + star * .22), 1.);
    }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPixels: lampPixels } }));
  m.frustumCulled = false; m.renderOrder = 16;
  return place(m, from, to, ahead, true);
}
export const updateLamps = () => { lampPixels.value = renderer.domElement.height / 2; };
export const matrix = (x, y, z, size, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(size * sx, size * sy, size * sz));
export { mix };
