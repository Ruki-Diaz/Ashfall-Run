// What a run is made of: where bombs fall, where the coins of the daily run lie, and how hard each lap is.
// Everything that matters for the game comes from generators with a seed, so the daily run is the same all day.
// Sparks, snow and sound only look and sound random. They keep Math.random().
import { CENTER, CRUISE_AT_18, CRUISE_AT_32, DEG, FADES, GRAVITY, JUMP_SPEED, RUN_END, STEP, TUCK_BONUS, ZONES, blend, clamp, lerp, mix, zoneMix } from './core.js';
import { CAVE_FROM, CAVE_TO } from './cave.js';

export const FLIGHT = 132, WARNING = 60;         // updates a bomb is in the air, and how long before the landing its mark shows
const GAP = [[95, 150], [100, 165], null, [85, 145], [75, 125]];   // updates between bombs in each zone, none inside the cave
const LEAD = [0.25, 0.95];                       // a bomb lands this many seconds before you get there
const FIRST = 100;                               // updates after GO until the first one is thrown
const CALM = 72;                                 // meters without a bomb of the daily run at the start, and after digging out
const SPREAD = 4.2;                              // meters to both sides of where you are heading
const RIM_FIRST = 3, RIM_EVERY = 5;              // bombs 3, 8, 13, 18, 23 and 28 of a lap carry coins
/* ---------- Laps ---------- */
// The avalanche moves at a share of the speed you reach by tucking. From lap 4 on, tucking alone is too slow.
const PUSH = 0.90, PUSH_MORE = 0.04, BOMBS_MORE = 0.25, CLOSEST = 24;      // per lap; CLOSEST: meters between two bombs of the daily run
export const pushAt = lap => PUSH + PUSH_MORE * (lap - 1), oftenAt = lap => 1 + BOMBS_MORE * (lap - 1);

/* ---------- Chance ---------- */
export function dice(seed) {
  let s = seed | 0;
  return (lo = 0, hi = 1) => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return lo + (hi - lo) * (((t ^ t >>> 14) >>> 0) / 4294967296);
  };
}
const seedOf = (day, lap, use) => Math.imul(day, 0x9E3779B1) ^ Math.imul(lap, 0x85EBCA6B) ^ Math.imul(use, 0xC2B2AE35);

// day: 0 on a normal run. bombs, next: the daily run's bombs in the order they fall. wait: updates until the next one on a normal run.
export const course = { day: 0, lap: 1, push: PUSH, often: 1, chance: dice(1), bombs: [], next: 0, wait: FIRST, thrown: 0, coins: null };
export function setCourse(day, lap) {            // before every lap
  Object.assign(course, { day, lap, push: pushAt(lap), often: oftenAt(lap), next: 0, wait: FIRST, thrown: 0, bombs: [], coins: null });
  course.chance = dice(day ? seedOf(day, lap, 1) : Math.random() * 2 ** 32);
  if (day) { course.coins = layCoins(dice(seedOf(day, lap, 2))); course.bombs = layBombs(course.chance, course.often, course.coins); }
}

// Dug out of the snow at d: the first bomb comes as late as after the start. On the daily run the same ones fall again.
export function resumeCourse(d) {
  const c = course, first = c.bombs.findIndex(b => b.d > d + CALM);
  c.wait = FIRST; c.next = first < 0 ? c.bombs.length : first;
}

/* ---------- The daily run ---------- */
const MARGIN = 2;                                // meters kept free along the edge of the track
// Each zone has as many coins as on a normal run, in groups of the same size. Only the order, the shape and the place change.
const GROUPS = [{ arcs: 2, rows: [6, 9, 6, 7, 6] }, { arcs: 2, rows: [9, 7, 5, 5] }, { arcs: 1, rows: [7, 6] }, { arcs: 1, rows: [6, 7] }, { arcs: 1, rows: [6, 5] }];
export const LINE_GAP = 3.4, WAVE_GAP = 6;
const cruise = slope => lerp(CRUISE_AT_18, CRUISE_AT_32, clamp((slope - 18) / 14, 0, 1));
export function jumpAt(d) { zoneMix(d); const slope = blend('slope'); return (cruise(slope) + 2) * Math.cos(slope / DEG) * 2 * JUMP_SPEED / GRAVITY; }      // how far a jump goes
function layCoins(chance) {
  const track = [];
  let x = 0;
  GROUPS.forEach(({ arcs, rows }, zone) => {
    const from = zone ? FADES[zone - 1][1] : 42, to = zone < 4 ? FADES[zone][0] : RUN_END - 34, room = ZONES[zone].limit - MARGIN;      // on one steady slope, or an arc would not fit the jump
    const groups = [...Array(arcs).fill(5).map(n => ({ kind: 'arc', n })), ...rows.map(n => ({ kind: n > 5 && chance() < 0.45 ? 'wave' : 'line', n }))];
    for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(chance(0, i + 1)); [groups[i], groups[j]] = [groups[j], groups[i]]; }
    let used = 0;
    for (const g of groups) used += g.long = g.kind === 'arc' ? jumpAt((from + to) / 2) : (g.n - 1) * (g.kind === 'wave' ? WAVE_GAP : LINE_GAP);
    const free = groups.map(() => chance(0.5, 1.5)), share = (to - from - used) / free.reduce((a, b) => a + b);      // the room that is left goes between the groups
    let d = from;
    groups.forEach((g, i) => {
      const gap = free[i] * share, drift = Math.min(0.4 * gap + 2, room);
      d += gap;
      const swing = g.kind === 'wave' ? Math.min(2.8, 0.058 * g.long) : 0;
      x = clamp(x + chance(-drift, drift), swing - room, room - swing);
      const end = g.kind === 'wave' ? x : clamp(x + (g.kind === 'arc' ? chance(-1, 1) : chance(-0.33, 0.33) * g.long), -room, room);
      track.push([g.kind, d, x, swing || end, g.n]);
      d += g.long; x = end;
    });
  });
  return track;
}
// Where the coins lead you: between two groups it is a straight line. Most bombs fall around it, the others anywhere near the middle.
function lineAt(track, d) {
  let d0 = 0, x0 = 0;
  for (const [kind, from, x, x2, n] of track) {
    if (d < from) return lerp(x0, x, (d - d0) / (from - d0));
    const long = kind === 'arc' ? jumpAt(from) : (n - 1) * (kind === 'wave' ? WAVE_GAP : LINE_GAP), end = kind === 'wave' ? x : x2;
    if (d < from + long) return lerp(x, end, (d - from) / long);
    d0 = from + long; x0 = end;
  }
  return x0;
}
const dry = d => (d > CAVE_FROM - 14 && d < CAVE_TO + 12) || d > RUN_END - 8;      // no bomb comes through the roof of the cave, or past the bridge
function layBombs(chance, often, track) {
  const list = [];
  for (let d = chance(CALM, 96); d <= RUN_END - 8;) {
    zoneMix(d);
    const gap = GAP[mix.t > 0.5 ? mix.bi : mix.ai], room = blend('limit') - 0.5, slope = blend('slope');
    if (!gap || dry(d)) { d += 4; continue; }
    const aim = chance() < 0.7 ? lineAt(track, d) : chance(-0.45, 0.45) * room;
    list.push({ d, x: CENTER + clamp(aim + chance(-SPREAD, SPREAD), -room, room), lead: chance(...LEAD), way: [chance(), chance(), chance(), chance()] });
    d += Math.max(CLOSEST, chance(gap[0], gap[1]) / often * STEP * (cruise(slope) + TUCK_BONUS * 0.7) * Math.cos(slope / DEG));
  }
  return list;
}

/* ---------- Bombs, with every update of a run ---------- */
const rims = () => ++course.thrown % RIM_EVERY === RIM_FIRST;
export function stepCourse(rider, throwBomb) {
  const c = course, d = -rider.pos.z, down = -rider.vel.z;
  if (c.day) {                                   // the places are fixed. Only the moment depends on how fast you come
    for (let b; (b = c.bombs[c.next]) && b.d - d < down * (FLIGHT * STEP + b.lead); c.next++) { const rim = !b.seen && rims(); b.seen = true; if (b.d > d + 8) throwBomb(b.x, b.d, rim, ...b.way); }
    return;
  }
  if (--c.wait > 0) return;
  // A normal run: aimed at where you will be.
  const at = d + down * (FLIGHT * STEP + c.chance(...LEAD));
  zoneMix(at);
  const room = blend('limit') - 0.5, gap = GAP[mix.t > 0.5 ? mix.bi : mix.ai];
  c.wait = gap ? c.chance(gap[0], gap[1]) / c.often : 30;
  if (gap && !dry(at)) throwBomb(clamp(rider.pos.x + rider.vel.x * 0.5 + c.chance(-SPREAD, SPREAD), CENTER - room, CENTER + room), at, rims(), c.chance(), c.chance(), c.chance(), c.chance());
}
