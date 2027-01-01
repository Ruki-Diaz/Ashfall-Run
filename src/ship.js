// Zone 5: the ship. A long wet deck with a helipad, cranes, boats and lights, and the bridge tower at its end.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CENTER, DECK_START, DEG, RUN_END, ZONES, baseY, lerp, rnd } from './core.js';
import { standard } from './view.js';
import { Parts, lit, makeLamps, matrix, paint, place, scatter } from './world.js';
import { PAD_AT, groundMaterial } from './ground.js';
import { seaY, stacks } from './sky.js';

const HALF = 18, END = RUN_END + 62, TOWER = RUN_END + 30, SLOPE = ZONES[4].slope / DEG;
const WHITE = 0xc9ccd4, GREY = 0x6d7484, DARK = 0x16171f, RED = 0xb0201c, YELLOW = 0xe09a1c, RUST = 0x6b2a1e, GLASS = 0x10182a;
const ship = new Parts(), glowing = new Parts(), lights = [];
// A spot on the deck: x to the right, y straight up from the deck, z back toward the rider.
const on = (x, d) => { const f = new THREE.Matrix4().makeRotationX(-SLOPE).setPosition(CENTER + x, baseY(d), -d); ship.frame.copy(f); glowing.frame.copy(f); return ship; };
const lamp = (x, y, z, color, size = 0.13, blink = 0) => lights.push([new THREE.Vector3(x, y, z).applyMatrix4(ship.frame), ...color, size, blink]);
const ICE = [4.4, 6.6, 7.6], MINT = [0.9, 6.2, 4.4], HOT = [8.5, 0.8, 0.5], WARM = [7.5, 4.4, 1.9];
const round = (color, w, h, l, x, y, z, r = 0.1, rx = 0, ry = 0, rz = 0) => ship.add(new RoundedBoxGeometry(w, h, l, 2, r), color, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), true);

/* ---------- Deck and hull ---------- */
{
  const rows = [], pos = [], nor = [], index = [], COLS = 12;
  for (let d = DECK_START; d < END; d += 4) rows.push(d);
  rows.push(END);
  rows.forEach((d, r) => {
    for (let c = 0; c <= COLS; c++) {
      pos.push(CENTER - HALF + 2 * HALF * c / COLS, baseY(d), -d); nor.push(0, Math.cos(SLOPE), -Math.sin(SLOPE));
      if (r < rows.length - 1 && c < COLS) { const i = r * (COLS + 1) + c; index.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
  const deck = new THREE.Mesh(g, groundMaterial);
  deck.receiveShadow = true;
  place(deck, DECK_START, END, 420);
  const long = (END - DECK_START) / Math.cos(SLOPE), mid = (END + DECK_START) / 2;
  on(0, mid);
  for (const s of [-1, 1]) {
    ship.box(0x7e1c18, 0.5, 26, long, s * (HALF + 0.2), -13.4, 0).box(0xc9ccd4, 0.56, 0.5, long, s * (HALF + 0.22), -1.6, 0).box(0x1c1e28, 0.5, 60, long, s * (HALF - 0.1), -56, 0);
    ship.box(YELLOW, 0.34, 0.30, long, s * (HALF - 0.1), 0.15, 0);
  }
  // Rails on both sides, with small lights along them.
  const gap = 3, n = Math.floor((TOWER - 12 - DECK_START) / gap);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const d = DECK_START + 3 + i * gap, run = gap / Math.cos(SLOPE);
    on(s * (HALF - 0.25), d).beam(WHITE, [0, 0, 0], [0, 1.15, 0], 0.09);
    for (const y of [0.45, 0.8, 1.15]) ship.beam(y > 1 ? 0xd8dae2 : GREY, [0, y, run / 2], [0, y, -run / 2], y > 1 ? 0.085 : 0.05);
    if (i % 2 === 0) lamp(0, 1.3, 0, [ICE, HOT, MINT, MINT, HOT, ICE][(i / 2 + (s > 0 ? 2 : 0)) % 6], 0.10, 0);
  }
}

/* ---------- Gear along the sides, outside the riding lane ---------- */
const boat = (x, d, s) => {
  on(x, d); const body = new THREE.CapsuleGeometry(1.15, 4.4, 6, 14).rotateX(Math.PI / 2).scale(1, 0.95, 1);
  ship.add(body, 0xd8481a, new THREE.Matrix4().makeTranslation(0, 2.9, 0), true).box(0xe8e4dc, 2.36, 0.22, 6.1, 0, 2.75, 0);
  round(0xd8481a, 1.5, 0.8, 2.4, 0, 4.0, -0.4, 0.3); ship.box(GLASS, 1.54, 0.34, 1.9, 0, 4.1, -0.4);
  for (const z of [-2.6, 2.6]) ship.beam(WHITE, [-s * 1.5, 0, z], [-s * 1.3, 4.6, z], 0.28).beam(WHITE, [-s * 1.3, 4.6, z], [s * 0.5, 5.1, z], 0.24).beam(DARK, [0, 5.0, z], [0, 3.7, z], 0.06).box(GREY, 0.5, 0.5, 0.5, -s * 1.5, 0.25, z);
  lamp(-s * 1.1, 4.75, 2.6, WARM, 0.12); lamp(-s * 1.1, 4.75, -2.6, HOT, 0.10);
};
for (const [s, d] of [[-1, 58], [-1, 152], [-1, 232], [1, 104], [1, 196]]) boat(s * 15.8, DECK_START + d, s);
{
  const colors = [RED, 0x2c4b52, 0xb9bdc8, 0x38434a, YELLOW, 0x8f2a1e];
  for (let i = 0; i < 62; i++) {
    const s = i % 2 ? 1 : -1, d = DECK_START + 10 + (i >> 1) * 9.1 + rnd(-1.5, 1.5), x = s * rnd(14.3, 16.3), kind = i % 7;
    if ([58, 152, 232].some(q => s < 0 && Math.abs(d - DECK_START - q) < 5.5) || [104, 196].some(q => s > 0 && Math.abs(d - DECK_START - q) < 5.5) || d > TOWER - 24) continue;
    on(x, d);
    if (kind === 0) {                            // ribbed box
      const c = colors[i % 6]; round(c, 2.0, 1.9, 3.6, 0, 0.98, 0, 0.08); for (let j = -3; j <= 3; j++) ship.box(c, 2.1, 1.6, 0.14, 0, 0.98, j * 0.5); ship.box(WHITE, 0.9, 0.5, 0.04, -s * 0.2, 1.2, 1.83);
    } else if (kind === 1) {                     // winch
      ship.add(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 16).rotateZ(Math.PI / 2), 0x4a3a30, new THREE.Matrix4().makeTranslation(0, 0.95, 0), true);
      for (const u of [-0.85, 0.85]) ship.add(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 18).rotateZ(Math.PI / 2), YELLOW, new THREE.Matrix4().makeTranslation(u, 0.95, 0), true);
      ship.box(GREY, 2.2, 0.35, 1.9, 0, 0.18, 0).box(0x2c4b52, 0.7, 0.9, 0.9, 1.0, 0.7, -0.5);
    } else if (kind === 2) {                     // bollards
      for (const z of [-0.6, 0.6]) ship.tube(0x22242e, 0.32, 0.28, 0.95, 0, 0, z, 12).tube(0x22242e, 0.44, 0.44, 0.14, 0, 0.9, z, 12);
      ship.box(0x22242e, 1.1, 0.14, 2.1, 0, 0.08, 0);
    } else if (kind === 3) {                     // fire box and hose
      round(RED, 1.0, 1.3, 0.8, 0, 0.75, 0, 0.06).box(WHITE, 0.5, 0.5, 0.03, 0, 0.9, 0.42); ship.add(new THREE.TorusGeometry(0.42, 0.11, 8, 20), 0xd8b070, new THREE.Matrix4().makeTranslation(s * 0.1, 0.62, 1.1), true);
    } else if (kind === 4) {                     // air vent
      ship.tube(WHITE, 0.34, 0.34, 1.5, 0, 0, 0, 14).add(new THREE.SphereGeometry(0.55, 16, 10, 0, 6.3, 0, 1.8), WHITE, new THREE.Matrix4().makeTranslation(0, 1.5, 0), true);
    } else if (kind === 5) {                     // crates under a net
      round(0x3a4a3c, 1.5, 1.2, 1.5, 0, 0.62, 0.9, 0.12); round(0x6a5238, 1.3, 0.9, 1.3, 0.1, 0.47, -0.7, 0.05); round(0x38434a, 1.0, 0.8, 1.0, 0, 1.6, 0.9, 0.05);
    } else {                                     // life raft drum on its cradle
      ship.add(new THREE.CapsuleGeometry(0.48, 1.1, 5, 14).rotateX(Math.PI / 2), 0xe2e4ea, new THREE.Matrix4().makeTranslation(0, 0.95, 0), true).box(GREY, 0.9, 0.4, 1.3, 0, 0.3, 0).box(RED, 0.99, 0.2, 0.2, 0, 0.95, 0.4);
    }
    if (i % 3 === 0) { ship.beam(GREY, [s * 1.1, 0, 0], [s * 1.1, 2.4, 0], 0.08); lamp(s * 1.1, 2.45, 0, i % 2 ? HOT : ICE, 0.11); }
  }
  // Lamps set into the deck along the lane, and the ring around the pad.
  for (let d = DECK_START + 14; d < TOWER - 12; d += 12) for (const s of [-1, 1]) { on(s * 12.55, d); lamp(0, 0.06, 0, (d / 12 | 0) % 2 ? ICE : MINT, 0.075); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; on(Math.sin(a) * 8.4, PAD_AT + Math.cos(a) * 8.4 * Math.cos(SLOPE)); lamp(0, 0.05, 0, MINT, 0.07); }
  // Windsock.
  on(15.4, PAD_AT + 22).beam(WHITE, [0, 0, 0], [0, 6.2, 0], 0.12, 6); lamp(0, 6.35, 0, HOT, 0.1);
  for (let i = 0; i < 5; i++) ship.add(new THREE.CylinderGeometry(0.50 - i * 0.07, 0.43 - i * 0.07, 0.62, 12, 1, true).rotateZ(Math.PI / 2 + 0.16), i % 2 ? 0xe6e4e0 : 0xc8281c, new THREE.Matrix4().makeTranslation(0.45 + i * 0.6, 5.9 - i * 0.1, 0), true);
}

/* ---------- Cranes ---------- */
const crane = (x, d, s, swing, rise) => {
  on(x, d).tube(WHITE, 1.25, 1.1, 2.6, 0, 0, 0, 20).tube(RED, 1.28, 1.28, 0.35, 0, 1.2, 0, 20).tube(0x2a2c36, 1.5, 1.5, 0.45, 0, 2.6, 0, 20);
  const turn = new THREE.Matrix4().makeRotationY(swing).setPosition(0, 3, 0); ship.frame.multiply(turn);
  round(YELLOW, 1.9, 2.4, 2.2, 0, 1.1, 0, 0.15).box(GLASS, 1.0, 1.0, 1.2, 1.1, 1.5, 0.3).box(0x2a2c36, 1.6, 1.3, 1.1, 0, 0.9, 1.6);
  const a = [0, 1.6, -0.4], elbow = [0, 1.6 + 8.6 * Math.sin(rise), -0.4 - 8.6 * Math.cos(rise)], tip = [0, elbow[1] - 1.1, elbow[2] - 6.4], end = [0, tip[1] - 0.35, tip[2] - 2.6];
  ship.beam(YELLOW, a, elbow, 1.05).beam(YELLOW, elbow, tip, 0.82).beam(0x2a2c36, tip, end, 0.5);
  ship.beam(0xd0d2da, [0, 0.9, -1.1], [0, elbow[1] * 0.55, elbow[2] * 0.52], 0.34, 10).beam(0x2a2c36, [0, elbow[1] * 0.78, elbow[2] * 0.72 - 0.6], [0, tip[1] + 0.3, lerp(elbow[2], tip[2], 0.55)], 0.28, 10);
  ship.add(new THREE.CylinderGeometry(0.62, 0.62, 1.3, 16).rotateZ(Math.PI / 2), 0x2a2c36, new THREE.Matrix4().makeTranslation(...elbow), true);
  for (const u of [0.3, 0.55]) ship.box(DARK, 1.09, 0.5, 0.12, 0, lerp(a[1], elbow[1], u), lerp(a[2], elbow[2], u), -rise);
  ship.beam(DARK, end, [0, end[1] - 3.4, end[2]], 0.07).box(YELLOW, 0.34, 0.5, 0.34, 0, end[1] - 3.6, end[2]).box(DARK, 0.16, 0.5, 0.16, 0, end[1] - 4.0, end[2]);
  lamp(0, elbow[1] + 0.75, elbow[2], HOT, 0.12, 1); lamp(0.7, 2.5, -0.9, WARM, 0.15);
};
crane(-15.4, TOWER - 15, -1, 0.35, 1.22); crane(15.3, TOWER - 27, 1, -0.85, 0.92); crane(-15.6, PAD_AT - 46, -1, 0.5, 0.75);

/* ---------- Bridge tower ---------- */
{
  on(0, TOWER); ship.frame.scale(new THREE.Vector3(1.18, 1.34, 1.18)); glowing.frame.copy(ship.frame);
  const band = (w, y, z, n, h, size) => {        // a row of cabin windows, some of them lit
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (w / n), on_ = rnd() < 0.45;
      ship.box(0x3a3f4c, size + 0.22, h + 0.22, 0.08, x, y, z); (on_ ? glowing : ship).box(on_ ? 0xffd9a0 : GLASS, size, h, 0.10, x, y, z + 0.02, 0, 0, 0, on_ ? rnd(1.2, 3.0) : 1);
    }
  };
  const railing = (w, y, z, depth) => {
    for (const h of [0.5, 1.0]) { ship.beam(WHITE, [-w / 2, y + h, z], [w / 2, y + h, z], 0.07); for (const s of [-1, 1]) ship.beam(WHITE, [s * w / 2, y + h, z], [s * w / 2, y + h, z - depth], 0.07); }
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 1.6)) ship.beam(WHITE, [x, y, z], [x, y + 1, z], 0.06);
  };
  // Hangar block: red wings and a grey door with the ship's number.
  ship.box(RED, 30, 8.2, 16, 0, 4.1, -8).box(0x59606e, 17.6, 7.0, 0.3, 0, 3.6, 0.1).box(0xc9ccd4, 30.4, 0.55, 16.6, 0, 8.3, -8).box(0x7d1512, 30.1, 0.9, 16.1, 0, 0.45, -8);
  for (let i = -5; i <= 5; i++) ship.box(0x474d5a, 0.12, 6.9, 0.1, i * 1.6, 3.6, 0.28);
  for (const s of [-1, 1]) {
    ship.box(0x23252e, 0.7, 7.3, 0.4, s * 9.2, 3.7, 0.2); for (let i = 0; i < 8; i++) ship.box(i % 2 ? YELLOW : DARK, 0.72, 0.88, 0.42, s * 9.2, 0.5 + i * 0.9, 0.22);
    ship.box(0x3a3f4c, 1.7, 3.0, 0.14, s * 12.3, 1.6, 0.06).box(0xd8dae2, 1.3, 2.6, 0.16, s * 12.3, 1.5, 0.08); glowing.box(0xffb050, 0.9, 0.35, 0.2, s * 12.3, 3.9, 0.2, 0, 0, 0, 7); lamp(s * 12.3, 3.9, 0.5, WARM, 0.34);
    ship.box(WHITE, 1.1, 5.2, 0.12, s * 14.4, 4.2, 0.05).box(WHITE, 1.1, 5.2, 0.12, s * 10.4, 4.2, 0.05);
  }
  const digit = (x, rows) => rows.forEach((row, r) => [...row].forEach((c, k) => { if (c === '#') ship.box(0xb4b9c6, 0.52, 0.52, 0.08, x + k * 0.5, 5.2 - r * 0.5, 0.36); }));
  digit(-2.15, ['###', '#.#', '#.#', '#.#', '#.#', '#.#', '###']); digit(0.65, ['####', '...#', '..##', '..#.', '.##.', '.#..', '.#..']);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 3.3; glowing.box(0xdfefff, 1.5, 0.16, 0.16, x, 8.05, 0.42, 0, 0, 0, 6); lamp(x, 7.95, 0.6, ICE, 0.24); }
  railing(30, 8.6, 0.1, 16);
  // Two cabin decks.
  ship.box(WHITE, 23, 3.3, 12.5, 0, 10.2, -8.2).box(0xa9aebb, 24.2, 0.3, 13.6, 0, 11.95, -8.0); band(21, 10.4, -1.94, 11, 0.95, 1.05); railing(24, 12.1, -1.3, 12);
  ship.box(WHITE, 18.5, 3.2, 11, 0, 13.7, -8.6).box(0xa9aebb, 19.6, 0.3, 12, 0, 15.4, -8.4); band(17, 13.9, -3.08, 9, 0.95, 1.05); railing(19.4, 15.5, -2.5, 11);
  for (const s of [-1, 1]) { ship.box(RED, 2.2, 1.0, 0.12, s * 10.2, 9.4, -1.9); for (let i = 0; i < 9; i++) ship.box(GREY, 1.2, 0.07, 0.34, s * 11.1, 8.7 + i * 0.37, -1.2 - i * 0.34); ship.box(0x3a3f4c, 2.0, 1.5, 2.4, s * 13.2, 9.4, -4, 0, 0, 0); }
  // The bridge: wide wings, a dark band of slanted glass, white trim.
  ship.box(0x2c303c, 27, 0.5, 9.5, 0, 16.9, -6.4).box(WHITE, 28, 1.15, 10, 0, 17.6, -6.3);
  ship.add(new THREE.CylinderGeometry(1, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT1_2 * 1, 1, Math.SQRT1_2 * 1), GLASS, new THREE.Matrix4().makeScale(27.4, 2.2, 9.6).setPosition(0, 19.2, -6.2));
  ship.box(WHITE, 29, 0.75, 11.2, 0, 20.6, -6.0).box(0x8f95a4, 28, 0.3, 10.4, 0, 21.1, -6.0);
  for (let i = 0; i <= 14; i++) ship.box(0x8f95a4, 0.16, 2.2, 0.16, (i - 7) * 1.94, 19.2, -1.38, 0.0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ship.box(0x8f95a4, 0.16, 2.2, 0.16, s * 13.7, 19.2, -2.6 - i * 2.4);
  for (let i = 0; i < 6; i++) glowing.box(i % 3 ? 0x6fe0d0 : 0xffb060, 1.1, 0.14, 0.1, (i - 2.5) * 4.1, 18.55, -1.34, 0, 0, 0, 1.6);
  for (let i = 0; i < 7; i++) lamp((i - 3) * 4.4, 17.0, -1.1, ICE, 0.20);
  for (const s of [-1, 1]) { lamp(s * 14.2, 20.7, -0.6, s < 0 ? HOT : MINT, 0.26); lamp(s * 14.0, 17.2, -1.0, ICE, 0.34); }
  railing(28, 21.2, -0.9, 10);
  // Roof: radar domes, mast, funnel.
  for (const [x, r, z] of [[-9.5, 1.25, -6], [-6.0, 0.8, -4], [10.6, 1.0, -5.5]]) ship.tube(WHITE, 0.28, 0.22, 1.5, x, 21.2, z, 10).ball(0xd9dce4, r, x, 22.5 + r * 0.8, z);
  const M = y => 1.5 * (1 - (y - 21) / 19) + 0.16;
  for (const a of [-1, 1]) for (const b of [-1, 1]) ship.beam(WHITE, [a * M(21), 21, -7 + b * M(21)], [a * M(38), 38, -7 + b * M(38)], 0.17);
  for (let i = 0; i < 9; i++) { const y0 = 21 + i * 1.85, y1 = y0 + 1.85, p = M(y0), q = M(y1); for (const k of [-1, 1]) { ship.beam(WHITE, [-p, y0, -7 + k * p], [q, y1, -7 + k * q], 0.085).beam(WHITE, [k * p, y0, -7 - p], [k * q, y1, -7 + q], 0.085).beam(WHITE, [-q, y1, -7 + k * q], [q, y1, -7 + k * q], 0.085).beam(WHITE, [k * q, y1, -7 - q], [k * q, y1, -7 + q], 0.085); } }
  for (const [y, w] of [[27.5, 7], [31.5, 5], [35, 3.2]]) { ship.beam(WHITE, [-w / 2, y, -6.4], [w / 2, y, -6.4], 0.16); for (const s of [-1, 1]) { ship.beam(GREY, [s * w / 2, y, -6.4], [s * w / 2, y + 1.5, -6.4], 0.06); lamp(s * w / 2, y - 0.1, -6.2, s < 0 ? HOT : MINT, 0.24); } }
  ship.box(0xe2e4ea, 4.2, 0.35, 0.5, 0, 29.6, -5.2).box(0xe2e4ea, 2.8, 0.3, 0.4, 0, 33.2, -5.6).beam(GREY, [0, 38, -7], [0, 42, -7], 0.08);
  lamp(0, 38.3, -6.9, HOT, 0.34, 1); lamp(0, 42, -7, ICE, 0.16); lamp(0, 31.7, -6.2, ICE, 0.26);
  const fx = 6.2, fz = -9;
  ship.add(new THREE.CylinderGeometry(1.9, 2.3, 7.6, 20).scale(1, 1, 1.35), RED, new THREE.Matrix4().makeTranslation(fx, 25, fz), true);
  for (const [y, h] of [[24.4, 0.9], [26.3, 0.9]]) ship.add(new THREE.CylinderGeometry(2.14, 2.18, h, 20).scale(1, 1, 1.35), 0xd8dae2, new THREE.Matrix4().makeTranslation(fx, y, fz), true);
  ship.add(new THREE.CylinderGeometry(1.96, 1.96, 0.9, 20).scale(1, 1, 1.35), DARK, new THREE.Matrix4().makeTranslation(fx, 29, fz), true);
  for (const z of [-0.9, 0.7]) ship.tube(DARK, 0.4, 0.4, 1.3, fx, 29, fz + z, 10);
  // Lights that wash the front of the tower and the deck before it.
  for (const s of [-1, 1]) { on(s * 15.6, TOWER - 5).beam(GREY, [0, 0, 0], [0, 5.5, 0], 0.16, 6).box(DARK, 0.8, 0.4, 0.4, 0, 5.6, 0); lamp(0, 5.6, 0.3, ICE, 0.36); }
}

const steelPaint = standard({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide });
steelPaint.onBeforeCompile = paint.onBeforeCompile; steelPaint.customProgramCacheKey = () => 'steel';
place(ship.mesh(steelPaint), DECK_START, END, 420, true);
place(glowing.mesh(lit, false), DECK_START, END, 420, true);
makeLamps(lights, DECK_START, END, 420);

// Life buoys and caged lamps on the rails, from the scanned models.
{
  const buoys = [], cages = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const d = DECK_START + 20 + i * 21, f = new THREE.Matrix4().makeRotationX(-SLOPE).setPosition(CENTER + s * (HALF - 0.42), baseY(d), -d);
    if (d > TOWER - 16) continue;
    buoys.push(f.clone().multiply(matrix(0, 0.78, 0, 1, 0, s * -Math.PI / 2, 0)));
    cages.push(f.clone().multiply(matrix(0, 1.2, 4, 1.4, 0, 0, 0)));
  }
  place(scatter('lifebuoy_0', buoys), DECK_START, END, 160); place(scatter('sconce_0', cages), DECK_START, END, 120);
}

/* ---------- Rock stacks in the surf ---------- */
{
  const rocks = { cliff_0: [], boulderA_0: [], boulderB_0: [] };
  const spots = [[-62, 28, 15], [-96, 66, 24], [-50, 84, 10], [-78, 128, 17], [-128, 150, 30], [-58, 176, 12], [-104, 218, 22], [-150, 250, 30], [-70, 268, 12], [82, 60, 14], [118, 130, 20], [96, 236, 12]];
  spots.forEach(([x, s, r], i) => {
    const d = DECK_START + s;
    stacks[i].set(CENTER + x, -d, r, 1);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + i, out = k ? r * 0.55 : 0, px = CENTER + x + Math.cos(a) * out, pz = -d + Math.sin(a) * out, tall = ((baseY(d) - seaY(d)) * (x < 0 ? 1.05 : 0.45) + 14) * (k ? rnd(0.35, 0.72) : 0.86) / r, turn = rnd(0, 6.28);
      if (k % 3 === 0) rocks.boulderB_0.push(matrix(px, seaY(-pz) - 4, pz, r * 1.75, rnd(-0.1, 0.1), turn, rnd(-0.1, 0.1), 1, tall * 1.45, 1.2));
      else if (k % 3 === 1) rocks.boulderA_0.push(matrix(px, seaY(-pz) - 4, pz, r * 1.1, rnd(-0.1, 0.1), turn, rnd(-0.1, 0.1), 1, tall * 1.7, 1));
      else rocks.cliff_0.push(matrix(px, seaY(-pz) - 4, pz, r * 0.18, 0, turn, 0, 1, tall * 1.25, 1));
    }
  });
  for (const name in rocks) place(scatter(name, rocks[name], { tint: '#57485e', shadows: false }), ZONES[3].start + 60, END, 420);
}
