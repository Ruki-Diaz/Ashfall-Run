/* ---------- Settings ---------- */
// Downhill is -z, right is +x, up is +y. Units are meters and seconds.
const STEP = 1 / 60;
const PHONE = matchMedia('(pointer: coarse)').matches;      // a phone or tablet: touch controls and the lighter picture
const GRAVITY = 24;
const SPEED_MIN = 12, SPEED_MAX = 38;
const CRUISE_AT_18 = 20, CRUISE_AT_32 = 32, TUCK_BONUS = 6, BRAKE = 14;
const GRIP = 0.92;            // share of sideways slip removed on every update
const DRIFT_GRIP = 0.05;      // same, while drifting
const DRIFT_AT = 0.8;         // drift starts when |steering| is over this
const STEER_RATE = 2.5;       // steering builds from 0 to 1 in 0.4 s while a key is held
const TURN_SLOW = 1.9, TURN_FAST = 1.15;  // turn rate in rad/s at lowest and highest speed
const HEADING_MAX = 1.2;      // the board never points back uphill (radians)
const JUMP_SPEED = 9;
const CROUCH_TIME = 0.12;     // shortest crouch before the board leaves the snow
const SPIN_STEPS = 42;        // a 360 takes 0.7 s
const LEAN_MAX = 35 * Math.PI / 180, LEAN_SPRING = 10;
const CAM_BACK = 6, CAM_UP = 3, CAM_SMOOTH = 0.08;
const TUCK_PUSH = 11;         // extra push in m/s2 during a swiped tuck, so 1 second is worth it
const FOV_MIN = 60, FOV_MAX = 85;
const CHUNK = 64, CELLS = 32; // one chunk is 64 x 64 m, one vertex every 2 m
const ROWS_AHEAD = 5, ROWS_BEHIND = 1, COLS_SIDE = 4;
const CENTER = CHUNK / 2;     // x of the middle of the track

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const DEG = 180 / Math.PI;

/* ---------- Terrain: a height field from 3 noise layers ---------- */
const PERM = new Uint8Array(512), GRAD_X = new Float64Array(256), GRAD_Z = new Float64Array(256);
{
  let seed = 7;
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = order[i & 255];
  for (let i = 0; i < 256; i++) {
    GRAD_X[i] = Math.cos(i / 128 * Math.PI);
    GRAD_Z[i] = Math.sin(i / 128 * Math.PI);
  }
}

// Gradient noise. Writes value, d/dx and d/dz, so normals are exact and chunks join without seams.
const noiseOut = new Float64Array(3);
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, X = ix & 255, Z = iz & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const du = 30 * fx * fx * (fx * (fx - 2) + 1), dw = 30 * fz * fz * (fz * (fz - 2) + 1);
  const a = PERM[PERM[X] + Z], b = PERM[PERM[X + 1] + Z];
  const c = PERM[PERM[X] + Z + 1], d = PERM[PERM[X + 1] + Z + 1];
  const ax = GRAD_X[a], az = GRAD_Z[a], bx = GRAD_X[b], bz = GRAD_Z[b];
  const cx = GRAD_X[c], cz = GRAD_Z[c], dx = GRAD_X[d], dz = GRAD_Z[d];
  const va = ax * fx + az * fz, vb = bx * (fx - 1) + bz * fz;
  const vc = cx * fx + cz * (fz - 1), vd = dx * (fx - 1) + dz * (fz - 1);
  const k = va - vb - vc + vd;
  noiseOut[0] = va + u * (vb - va) + w * (vc - va) + u * w * k;
  noiseOut[1] = ax + u * (bx - ax) + w * (cx - ax) + u * w * (ax - bx - cx + dx) + du * (vb - va + w * k);
  noiseOut[2] = az + u * (bz - az) + w * (cz - az) + u * w * (az - bz - cz + dz) + dw * (vc - va + u * k);
}

/* ---------- Zones ---------- */
// length is meters along the slope, slope is degrees, limit is how far the rider can go from the
// middle of the track, tilt leans the sky and sea so the horizon and low sun stay in view.
const ZONES = [
  { name: 'Lava field',     length: 420, slope: 22, limit: 20, tilt: 8 },
  { name: 'Forest',         length: 520, slope: 25, limit: 12, tilt: 17 },
  { name: 'Ice cave',       length: 480, slope: 32, limit: 9,  tilt: 20 },
  { name: 'Harbor village', length: 430, slope: 20, limit: 8,  tilt: 9 },
  { name: 'Ship deck',      length: 340, slope: 18, limit: 13, tilt: 9 },
];
const GRADE_LO = Math.tan(18 / DEG), GRADE_HI = Math.tan(32 / DEG);
let runEnd = 0;
for (const z of ZONES) {
  z.start = runEnd;
  runEnd += z.length * Math.cos(z.slope / DEG);   // horizontal distance covered
  z.end = runEnd;
  z.grade = Math.tan(z.slope / DEG);
  // Bumps only use the room left between this zone's slope and the 18 and 32 degree limits.
  z.rough = 0.7 * Math.max(0, Math.min(z.grade - GRADE_LO, GRADE_HI - z.grade));
}
const RUN_END = runEnd;
// Each fade is 80 m long, measured along the slope and centered on the border between two zones.
const FADES = ZONES.slice(1).map((z, i) => {
  const half = 40 * Math.cos((z.slope + ZONES[i].slope) / 2 / DEG);
  return [z.start - half, z.start + half];
});
const DECK_START = Math.ceil(FADES[3][1] / 2) * 2;   // the ship mesh takes over from the terrain here

// Which two zones meet at distance d, how far the fade is (t), and how fast it changes (dt).
const mix = { a: ZONES[0], b: ZONES[0], ai: 0, bi: 0, t: 0, dt: 0, u: 0, len: 1 };
function zoneMix(d) {
  let i = 0;
  while (i < 4 && d >= FADES[i][1]) i++;
  mix.ai = i; mix.a = ZONES[i];
  if (i < 4 && d > FADES[i][0]) {
    const len = FADES[i][1] - FADES[i][0], u = (d - FADES[i][0]) / len;
    mix.u = u; mix.len = len;
    mix.bi = i + 1; mix.b = ZONES[i + 1];
    mix.t = u * u * (3 - 2 * u); mix.dt = 6 * u * (1 - u) / len;
  } else { mix.bi = i; mix.b = mix.a; mix.t = 0; mix.dt = 0; }
  return mix;
}
const blend = key => mix.a[key] + (mix.b[key] - mix.a[key]) * mix.t;

/* ---------- Terrain shape ---------- */
// Height and slope-distance along the run, summed once into a table with one entry per meter.
const TABLE_FROM = -200, TABLE_SIZE = 3000;
const dropTable = new Float64Array(TABLE_SIZE), lengthTable = new Float64Array(TABLE_SIZE);
const gradeAt = d => { zoneMix(d); return blend('grade'); };
for (let i = 1; i < TABLE_SIZE; i++) {
  const d = TABLE_FROM + i, g = (gradeAt(d - 1) + 4 * gradeAt(d - 0.5) + gradeAt(d)) / 6;
  dropTable[i] = dropTable[i - 1] - g;
  lengthTable[i] = lengthTable[i - 1] + Math.hypot(1, g);
}
function baseY(d) {
  const i = clamp(Math.floor(d) - TABLE_FROM, 0, TABLE_SIZE - 2), u = d - TABLE_FROM - i;
  const y0 = dropTable[i], y1 = dropTable[i + 1], m0 = -gradeAt(TABLE_FROM + i), m1 = -gradeAt(TABLE_FROM + i + 1);
  const u2 = u * u, u3 = u2 * u;
  return y0 * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + y1 * (3 * u2 - 2 * u3) + m1 * (u3 - u2) - dropTable[-TABLE_FROM];
}
function metersRidden(d) {
  const at = clamp(d - TABLE_FROM, 0, TABLE_SIZE - 1.001), i = Math.floor(at);
  return lengthTable[i] + (lengthTable[i + 1] - lengthTable[i]) * (at - i) - lengthTable[-TABLE_FROM];
}

const NOISE_STEEPEST = 2.06;  // measured upper limit of the gradient of noise()
const LAYERS = [
  { size: 80, share: 0.5 },   // rolls
  { size: 28, share: 0.3 },   // dips
  { size: 16, share: 0.2 },   // small bumps
].map((l, i) => ({ freq: 1 / l.size, height: l.share / NOISE_STEEPEST * l.size, offX: 17.3 * i + 0.4, offZ: 5.1 * i }));

// Height and its derivatives on the track. Fills and returns `out`. Used by the physics.
function terrain(x, z, out) {
  const base = baseY(-z);
  zoneMix(-z);
  // Bumps are gone before the slope reaches a limit, and only return once it has left it.
  let rough = mix.a.rough, change = 0;
  if (mix.b !== mix.a) {
    const less = mix.b.rough - mix.a.rough, u = clamp(less < 0 ? mix.u / 0.7 : (mix.u - 0.3) / 0.7, 0, 1);
    rough += less * u * u * (3 - 2 * u);
    change = less * 6 * u * (1 - u) / (0.7 * mix.len);
  }
  let n = 0, nx = 0, nz = 0;
  if (rough > 0) for (const l of LAYERS) {
    noise(x * l.freq + l.offX, z * l.freq + l.offZ);
    n += l.height * noiseOut[0];
    nx += l.height * l.freq * noiseOut[1];
    nz += l.height * l.freq * noiseOut[2];
  }
  out.h = base + rough * n;
  out.hx = rough * nx;
  out.hz = blend('grade') + rough * nz - change * n;
  return out;
}

// Land beside the track, outside the rider's limits: banks uphill, drops to the sea lower down.
// Every zone has its own shape on the left and on the right.
const BANKS = [
  [{ from: 21, height: 46, width: 64, jag: 9, scale: 21 }, { from: 23, height: -16, width: 50, jag: 5, scale: 18 }],
  [{ from: 14, height: 62, width: 32, jag: 7, scale: 16 }, { from: 14, height: 62, width: 32, jag: 7, scale: 16 }],
  [{ from: 9.6, height: 20, width: 13, jag: 2.4, scale: 9 }, { from: 9.6, height: 20, width: 13, jag: 2.4, scale: 9 }],
  [{ from: 42, height: -110, width: 46, jag: 5, scale: 20 }, { from: 42, height: -110, width: 46, jag: 5, scale: 20 }],
  [{ from: 19, height: -110, width: 26, jag: 0, scale: 20 }, { from: 19, height: -110, width: 26, jag: 0, scale: 20 }],
];
function bank(b, u, x, z) {
  let y = b.height * u * u / (u * u + b.width * b.width);
  if (b.jag) { noise(x / b.scale, z / b.scale); y += b.jag * Math.min(u / 14, 1) * (Math.abs(noiseOut[0]) * 2 - 0.25); }
  return y;
}
const landOut = {};
function landY(x, z) {
  let y = terrain(x, z, landOut).h;
  const off = Math.abs(x - CENTER), { ai, bi, t } = mix, side = x < CENTER ? 0 : 1, A = BANKS[ai][side], B = BANKS[bi][side];
  // The edge itself moves during a fade, so banks never start inside the rider's track.
  const u = off - (A.from + (B.from - A.from) * t);
  if (u > 0) y += bank(A, u, x, z) * (1 - t) + (t ? bank(B, u, x, z) * t : 0);
  return -z > DECK_START + 1 ? y - 120 : y;      // below the sea, where the ship takes over
}

let seedNow = 11;
function rnd(lo = 0, hi = 1) {   // repeatable random numbers, so the island is the same every run
  seedNow = (seedNow + 0x6D2B79F5) | 0;
  let t = Math.imul(seedNow ^ seedNow >>> 15, 1 | seedNow);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return lo + (hi - lo) * (((t ^ t >>> 14) >>> 0) / 4294967296);
}
const lerp = (a, b, t) => a + (b - a) * t;

export {
  PHONE, TUCK_PUSH, STEP, GRAVITY, SPEED_MIN, SPEED_MAX, CRUISE_AT_18, CRUISE_AT_32, TUCK_BONUS, BRAKE, GRIP, DRIFT_GRIP, DRIFT_AT, STEER_RATE, TURN_SLOW, TURN_FAST, HEADING_MAX, JUMP_SPEED, CROUCH_TIME, SPIN_STEPS, LEAN_MAX, LEAN_SPRING, CAM_BACK, CAM_UP, CAM_SMOOTH, FOV_MIN, FOV_MAX, CHUNK, CELLS, ROWS_AHEAD, ROWS_BEHIND, COLS_SIDE, CENTER, clamp, DEG, GRAD_X, GRAD_Z, noiseOut, noise, ZONES, GRADE_LO, GRADE_HI, RUN_END, FADES, DECK_START, mix, zoneMix, blend, TABLE_FROM, TABLE_SIZE, dropTable, lengthTable, gradeAt, baseY, metersRidden, NOISE_STEEPEST, LAYERS, terrain, BANKS, bank, landY, rnd, lerp,
};
