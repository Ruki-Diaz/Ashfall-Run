// Zone 4: the harbor village.
import * as THREE from 'three';
import { CENTER, ZONES, landY, rnd } from './core.js';
import { Parts, lit, makeLamps, matrix, paint, place, scatter } from './world.js';
import { puffs } from './sky.js';

/* ---------- Zone 4: harbor village ---------- */
const HOUSE_COUNT = 12, lights = [], shine = () => rnd() < 0.22 ? 0.12 : rnd(1.0, 2.1);
{
  const start = ZONES[3].start, village = new Parts(), windows = new Parts();
  const walls = [0xa89a90, 0x9c8266, 0x8d949e, 0xa4775a, 0xab9f93, 0x768992], roofs = [0xb02a22, 0x9c221e, 0xbc3326], glass = [0xffb658, 0xffa03c, 0xffc878];
  for (let i = 0; i < HOUSE_COUNT; i++) {
    const s = i % 2 ? 1 : -1, d = start + 52 + Math.floor(i / 2) * 47 + (i % 2) * 13;
    const w = rnd(11, 14), l = rnd(13, 18), h = rnd(6.5, 9), x = CENTER + s * (12.5 + w / 2), rise = rnd(4, 5.2);
    const wall = walls[i % walls.length], roof = roofs[i % 3];
    village.at(x, d, 0, undefined, 15); windows.frame.copy(village.frame);
    village.box(0x7d7078, w + 0.5, 10, l + 0.5, 0, -4.2, 0).box(wall, w, h, l, 0, h / 2, 0);
    // Roof ridge runs toward the street, so its red slopes face up and down the hill.
    const gable = new THREE.Shape([new THREE.Vector2(-l / 2, 0), new THREE.Vector2(l / 2, 0), new THREE.Vector2(0, rise)]);
    village.add(new THREE.ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }), wall, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-w / 2, h, 0));
    const pitch = Math.atan2(rise, l / 2), slab = Math.hypot(rise, l / 2) + 0.9;
    for (const k of [-1, 1]) village.box(roof, w + 1.6, 0.42, slab, 0, h + rise / 2 - 0.12, k * (l / 4 + 0.16), k * pitch);
    village.box(0x8c231f, w + 1.7, 0.4, 0.7, 0, h + rise + 0.16, 0);
    village.box(0x8a5a4c, 1.3, 3.2, 1.3, s * w * 0.22, h + rise * 0.75, l * 0.22).box(0x4a3a3c, 1.6, 0.35, 1.6, s * w * 0.22, h + rise * 0.75 + 1.7, l * 0.22);
    // Door and windows on the street side, windows on the uphill side.
    const face = -s * w / 2;
    village.box(0x5b3326, 0.2, 2.7, 1.5, face, 1.9, -l * 0.02).box(0xf7efe2, 0.14, 3.0, 1.9, face, 2.0, -l * 0.02);
    for (const y of h > 7.4 ? [2.6, 5.9] : [2.8]) {
      for (const z of [-l * 0.32, l * 0.30]) {
        village.box(0xf7efe2, 0.22, 2.0, 1.9, face, y, z); windows.box(glass[i % 3], 0.3, 1.6, 1.5, face, y, z, 0, 0, 0, shine());
        village.box(0xf7efe2, 0.34, 1.6, 0.12, face, y, z).box(0xf7efe2, 0.34, 0.12, 1.5, face, y, z);
      }
      for (const u of [-w * 0.27, w * 0.27]) {
        village.box(0xf7efe2, 1.9, 2.0, 0.22, u, y, l / 2); windows.box(glass[(i + 1) % 3], 1.5, 1.6, 0.3, u, y, l / 2, 0, 0, 0, shine());
        village.box(0xf7efe2, 0.12, 1.6, 0.34, u, y, l / 2).box(0xf7efe2, 1.5, 0.12, 0.34, u, y, l / 2);
      }
    }
  }
  // Two portal cranes, one on each side, with their arms over the street.
  const crane = (s, d, color) => {
    village.at(CENTER + s * 27, d);
    const dark = 0x3a3540, yellow = color, y0 = -6;
    for (const a of [-5, 5]) for (const b of [-5, 5]) village.beam(yellow, [a * 1.15, y0, b * 1.15], [a * 0.8, 15, b * 0.8], 0.9);
    for (const y of [4, 15]) for (const k of [-1, 1]) village.beam(yellow, [-5 * k, y, -5], [-5 * k, y, 5], 0.7).beam(yellow, [-5, y, 5 * k], [5, y, 5 * k], 0.7);
    for (const k of [-1, 1]) village.beam(yellow, [-5, 4, 5 * k], [4, 15, 5 * k], 0.35).beam(yellow, [5 * k, 4, -5], [5 * k, 15, 4], 0.35);
    village.box(dark, 10.5, 1.1, 10.5, 0, 15.6, 0).box(yellow, 6.5, 4.6, 7.5, s * 1.5, 18.4, 0).box(0x9fd0d8, 1.9, 2.2, 2.6, -s * 3.4, 18.6, 3.2).box(dark, 4, 3, 6.5, s * 6, 18, 0);
    for (const k of [-1.5, 1.5]) village.beam(yellow, [s * 2, 20, k], [s * 0.5, 32, k * 0.5], 0.6).beam(yellow, [s * 5.5, 20, k], [s * 0.5, 32, k * 0.5], 0.4);
    // Lattice arm from the cab up and out over the street.
    const at = (t, u, v) => [-s * (2 + 31 * t), 20 + 19 * t + u * (1.5 - t), v * (1.5 - t)], N = 11;
    for (const u of [-1, 1]) for (const v of [-1, 1]) village.beam(yellow, at(0, u, v), at(1, u, v), 0.34);
    for (let i = 0; i < N; i++) for (const k of [-1, 1]) {
      village.beam(yellow, at(i / N, k, -1), at((i + 1) / N, k, 1), 0.17).beam(yellow, at(i / N, -1, k), at((i + 1) / N, 1, k), 0.17);
    }
    village.beam(dark, [s * 0.5, 32, 0], at(0.96, 1, 0), 0.14).beam(dark, [s * 0.5, 32, 0], at(0.55, 1, 0), 0.14);
    const tip = at(1, 0, 0);
    village.beam(dark, tip, [tip[0], 17, 0], 0.12).box(0xc0322a, 1.3, 1.5, 1.3, tip[0], 16.4, 0).box(dark, 0.5, 1.2, 0.5, tip[0], 15.2, 0);
  };
  crane(-1, start + 322, 0xe0a526); crane(1, start + 352, 0xd2452f);
  // Street lamps.
  for (let i = 0; i < 24; i++) {
    const s = i % 2 ? 1 : -1, d = start + 42 + Math.floor(i / 2) * 27, x = CENTER + s * 9.9;
    village.at(x, d).tube(0x2b2630, 0.13, 0.08, 5.2, 0, -0.3, 0, 6).beam(0x2b2630, [0, 4.9, 0], [-s * 1.3, 5.1, 0], 0.11);
    windows.frame.copy(village.frame); windows.box(0xffd9a0, 0.55, 0.3, 0.4, -s * 1.35, 4.95, 0, 0, 0, 0, 5);
    lights.push([new THREE.Vector3(-s * 1.35, 4.85, 0).applyMatrix4(village.frame), 9, 5.2, 2.4, 0.42]);
  }
  // Strings of small lights across the street.
  for (let i = 0; i < 7; i++) {
    const d = start + 74 + i * 42, n = 15;
    village.at(CENTER, d);
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1) * 2 - 1, v = (k + 1) / (n - 1) * 2 - 1, y = q => 6.4 - 1.5 * (1 - q * q);
      if (k < n - 1) village.beam(0x1c1920, [u * 9.9, y(u), 0], [v * 9.9, y(v), 0], 0.05);
      lights.push([new THREE.Vector3(u * 9.9, y(u) - 0.12, 0).applyMatrix4(village.frame), ...[[7, 3.4, 1.2], [6, 1.2, 0.5], [1.2, 4.6, 3.6]][k % 3], 0.11]);
    }
  }
  place(village.mesh(paint), start, ZONES[3].end, 330);
  place(windows.mesh(lit, false), start, ZONES[3].end, 330);
  makeLamps(lights, start, ZONES[3].end, 330);
}

/* ---------- Shore rocks and the smoke that drifts over from the volcano ---------- */
{
  const a = ZONES[3].start, b = ZONES[3].end, near = [], far = [];
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, d = rnd(a + 6, b), x = CENTER + s * rnd(30, 52); near.push(matrix(x, landY(x, -d) - 0.4, -d, rnd(2, 6), 0, rnd(0, 6.28), 0, 1, rnd(1, 1.7), 1)); }
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, d = rnd(a + 20, b), x = CENTER + s * rnd(46, 66); far.push(matrix(x, landY(x, -d) - 2, -d, rnd(7, 13), 0, rnd(0, 6.28), 0, 1, rnd(1, 1.7), 1)); }
  place(scatter('boulderA_1', near, { tint: '#6a5a70', snow: 0.5 }), a - 20, b + 10, 300);
  place(scatter('boulderB_1', far, { tint: '#6a5a70', snow: 0.5 }), a - 20, b + 10, 300);
  const smoke = [];
  for (const [x, d] of [[-34, b - 70], [-40, b - 20], [-36, b + 26], [-44, b - 130]]) smoke.push({ x: CENTER + x, y: landY(CENTER + x, -d) - 6, z: -d });
  place(puffs(smoke, 14, { rise: 34, size0: 12, size1: 30, speed: 0.045, lean: 10, cool: 0x9a6070, hot: 0xd8625a, heat: 0.9, alpha: 0.62, fogged: 0.5, lit: 0.8 }), a + 120, b + 60, 260);
}
