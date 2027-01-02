// Every sound of the game, made with the Web Audio API. There are no sound files.
// Short sounds are worked out once while the game loads, so a run only plays them. Wind, board and
// avalanche are endless noise through filters that follow the ride.
import { SPEED_MAX, clamp } from './core.js';
import { load, save } from './store.js';

const RATE = 44100, VOLUME = 0.6, TUNES = 0.67;      // TUNES: the music, a little below the sounds that tell you something
const kept = load();
// muted: the speaker button, for everything. music and sfx: the two switches in Settings.
export const sound = { muted: kept.muted, music: kept.music, sfx: kept.sfx, hushed: false, ctx: null, ready: {}, mixer: null, effects: null, tunes: null, master: null, out: null, played: {} };
const noiseOf = (ctx, seconds, soft = 0) => {     // soft 0 is a bright hiss, 1 a dull one
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate), d = buffer.getChannelData(0);
  for (let i = 0, low = 0; i < d.length; i++) { const white = Math.random() * 2 - 1; low += (white - low) * 0.06; d[i] = white * (1 - soft) + low * 4 * soft; }
  return buffer;
};

/* ---------- Short sounds ---------- */
// `tone` is a note that can slide, `hiss` is noise through a filter that can slide. Both start fast and fade out.
const fade = (ctx, at, attack, seconds, level) => {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  g.connect(ctx.destination);
  return g;
};
function tone(ctx, { at = 0, from, to = from, seconds, level = 1, attack = 0.004, type = 'sine' }) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + seconds);
  o.connect(fade(ctx, at, attack, seconds, level)); o.start(at); o.stop(at + seconds);
}
function hiss(ctx, { at = 0, from, to = from, seconds, level = 1, attack = 0.004, filter = 'bandpass', q = 0.8, soft = 0 }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noiseOf(ctx, seconds, soft); f.type = filter; f.Q.value = q;
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + seconds);
  s.connect(f).connect(fade(ctx, at, attack, seconds, level)); s.start(at);
}
const RECIPES = {
  // The board snaps off the snow, then air rushes past.
  jump: [0.42, c => { tone(c, { from: 210, to: 95, seconds: 0.10, level: 0.8 }); hiss(c, { from: 500, to: 2100, seconds: 0.40, attack: 0.07, level: 0.9 }); }],
  // A thump with packed snow around it.
  land: [0.40, c => { tone(c, { from: 190, to: 62, seconds: 0.22, level: 0.6 }); hiss(c, { from: 1700, to: 420, seconds: 0.36, level: 1.6, q: 0.5 }); hiss(c, { from: 380, to: 160, seconds: 0.16, level: 0.9, filter: 'lowpass' }); }],
  // A deep blast, then stones raining down. The part around 150 to 400 Hz is for phone speakers, which have no bass.
  bomb: [1.7, c => {
    tone(c, { from: 105, to: 32, seconds: 1.2, level: 0.55 }); tone(c, { from: 340, to: 110, seconds: 0.45, level: 0.7, type: 'triangle' });
    hiss(c, { from: 3200, to: 170, seconds: 1.5, level: 2.2, filter: 'lowpass', soft: 0.3 });
    for (let i = 0; i < 16; i++) hiss(c, { at: 0.12 + Math.random() * 1.1, from: 900 + Math.random() * 2600, seconds: 0.03 + Math.random() * 0.05, level: 0.10 + Math.random() * 0.22, q: 4 });
  }],
  // It whips past your ear, and two clear bells say it counted.
  near: [0.75, c => { hiss(c, { from: 3400, to: 600, seconds: 0.36, attack: 0.06, level: 1.1, q: 1.3 }); for (const [at, f, level] of [[0.03, 1174.7, 0.32], [0.11, 1760, 0.36]]) { tone(c, { at, from: f, seconds: 0.55, level }); tone(c, { at, from: f * 2.76, seconds: 0.16, level: level * 0.25 }); } }],
  // A struck gold coin: a short click and a bright ring that is not quite in tune with itself, as metal is.
  coin: [0.42, c => { hiss(c, { from: 6200, seconds: 0.02, level: 0.5, q: 1.5 }); for (const [times, level, seconds] of [[1, 1, 0.40], [1.504, 0.55, 0.30], [2.74, 0.26, 0.16], [4.1, 0.12, 0.08]]) tone(c, { from: 1318.5 * times, seconds, level, attack: 0.002 }); }],
  // In the Locker: a zip that ends in a click, coins counted onto a table, and two dull knocks for "not enough".
  wear: [0.34, c => { hiss(c, { from: 1100, to: 5200, seconds: 0.20, attack: 0.08, level: 0.9, q: 2.2 }); hiss(c, { at: 0.20, from: 3400, seconds: 0.03, level: 1.1, q: 1.2 }); tone(c, { at: 0.20, from: 620, to: 380, seconds: 0.09, level: 0.5 }); }],
  buy: [0.95, c => { for (let i = 0; i < 5; i++) { const at = i * 0.065, f = 1318.5 * 2 ** ([0, 4, 7, 12, 16][i] / 12); hiss(c, { at, from: 6200, seconds: 0.02, level: 0.4, q: 1.5 }); tone(c, { at, from: f, seconds: 0.30 + i * 0.07, level: 0.7, attack: 0.002 }); tone(c, { at, from: f * 1.504, seconds: 0.22, level: 0.3, attack: 0.002 }); } }],
  no: [0.34, c => { for (const at of [0, 0.12]) { tone(c, { at, from: 250, to: 150, seconds: 0.14, type: 'triangle' }); hiss(c, { at, from: 700, to: 300, seconds: 0.05, level: 0.6 }); } }],
  // A mission is done: three warm bells going up, the last one rings on.
  mission: [1.1, c => { for (const [at, f, seconds] of [[0, 784, 0.35], [0.10, 1046.5, 0.40], [0.20, 1568, 0.85]]) { tone(c, { at, from: f, seconds, level: 0.8 }); tone(c, { at, from: f * 2, seconds: seconds * 0.5, level: 0.25 }); tone(c, { at, from: f / 2, seconds: seconds * 0.6, level: 0.35, type: 'triangle' }); } }],
  // The rock breaks on you: a crack, a blow, and bits skittering off.
  crash: [0.95, c => {
    hiss(c, { from: 2400, to: 700, seconds: 0.16, level: 2.2, q: 0.6 }); tone(c, { from: 170, to: 48, seconds: 0.30, level: 0.5 }); tone(c, { from: 520, to: 170, seconds: 0.18, level: 0.4, type: 'square' });
    for (const [at, f, level] of [[0.09, 760, 0.7], [0.17, 1180, 0.55], [0.28, 640, 0.42], [0.41, 980, 0.28], [0.58, 820, 0.16]]) hiss(c, { at, from: f, to: f * 0.7, seconds: 0.07, level, q: 5 });
  }],
  // The snow rolls over you and everything goes dull.
  buried: [2.4, c => { hiss(c, { from: 2400, to: 90, seconds: 2.3, attack: 0.22, level: 1.5, filter: 'lowpass', soft: 0.4 }); tone(c, { from: 88, to: 30, seconds: 1.9, attack: 0.12 }); }],
  count: [0.34, c => { tone(c, { from: 440, seconds: 0.32 }); tone(c, { from: 1320, seconds: 0.09, level: 0.3 }); }],
  go: [0.95, c => { for (const [f, level] of [[880, 1], [1318.5, 0.55], [1760, 0.35]]) tone(c, { from: f, seconds: 0.9, level }); hiss(c, { from: 900, to: 3600, seconds: 0.4, attack: 0.05, level: 0.5 }); }],
};
// How hard each one is pushed. It makes blows denser, and adds the higher tones a phone speaker needs to play them.
const DRIVE = { jump: 1.3, land: 2.4, bomb: 3.2, near: 1.4, coin: 1.1, wear: 1.3, buy: 1.1, no: 1.5, mission: 1.2, crash: 3.6, buried: 2.2, count: 1, go: 1 };
const LEVEL = { jump: 0.66, land: 0.60, bomb: 0.95, near: 0.72, coin: 0.34, wear: 0.42, buy: 0.42, no: 0.50, mission: 0.52, crash: 0.95, buried: 0.90, count: 0.46, go: 0.52 };
async function cook(name) {
  const [seconds, recipe] = RECIPES[name], ctx = new OfflineAudioContext(1, Math.ceil(seconds * RATE), RATE);
  recipe(ctx);
  const buffer = await ctx.startRendering(), d = buffer.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  const push = DRIVE[name];
  for (let i = 0; i < d.length; i++) d[i] = 0.95 * Math.tanh(d[i] / (peak || 1) * push) / Math.tanh(push);
  sound.ready[name] = buffer;
}
// A browser without Web Audio plays the game in silence.
for (const name in RECIPES) try { cook(name).catch(() => {}); } catch { /* no sound here */ }

// loud 0 to 1, pan -1 left to 1 right, pitch 1 as made.
export function play(name, loud = 1, pan = 0, pitch = 1) {
  const { ctx } = sound, buffer = sound.ready[name];
  if (!ctx || ctx.state !== 'running' || sound.muted || sound.hushed || !sound.sfx || !buffer || loud < 0.02) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = buffer; s.playbackRate.value = pitch; g.gain.value = LEVEL[name] * Math.min(loud, 1); p.pan.value = clamp(pan, -1, 1);
  s.connect(g).connect(p).connect(sound.mixer);
  s.onended = () => p.disconnect();
  s.start();
  sound.played[name] = (sound.played[name] || 0) + 1;
}

/* ---------- Wind, board and avalanche ---------- */
// How the ground sounds under the edge in each zone: sand, snow, ice, cobbles, steel.
const GROUND = [780, 1350, 2500, 950, 1900], GROUND_Q = [0.6, 0.5, 1.1, 0.8, 1.6];
let loops = null;
function makeLoops(ctx, mixer) {
  const bright = noiseOf(ctx, 3.1), airy = noiseOf(ctx, 5.3, 0.9), dull = noiseOf(ctx, 4.3, 0.85);
  const loop = (buffer, type, frequency, q, offset) => {
    const s = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    s.buffer = buffer; s.loop = true; filter.type = type; filter.frequency.value = frequency; filter.Q.value = q; gain.gain.value = 0;
    s.connect(filter).connect(gain).connect(mixer); s.start(0, offset);
    return { s, filter, gain };
  };
  const wave = (frequency, depth, param) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = frequency; g.gain.value = depth; o.connect(g).connect(param); o.start(); return g; };
  const made = { wind: loop(airy, 'bandpass', 400, 0.6, 0), whistle: loop(bright, 'bandpass', 1900, 3.5, 1.3), carve: loop(bright, 'bandpass', 1300, 0.6, 2.1), rumble: loop(dull, 'lowpass', 120, 0.7, 0.4) };
  wave(0.23, 70, made.wind.filter.frequency); wave(0.61, 45, made.wind.filter.frequency);      // gusts
  made.shake = wave(7.3, 0, made.rumble.gain.gain); made.roll = wave(2.1, 0, made.rumble.gain.gain);      // the avalanche tumbles
  return made;
}

// Called by every frame, and passes values on 20 times a second. The ears do not notice the difference.
let heardAt = 0;
export function hear(now, r) {                   // r: on, speed, air, edge, skid, brake, zone, gap, slow, buried
  const { ctx } = sound;
  if (!ctx || !loops || now - heardAt < 50) return;
  heardAt = now;
  const t = ctx.currentTime, to = (param, value, ease = 0.09) => param.setTargetAtTime(value, t, ease);
  const fast = clamp(r.speed / SPEED_MAX, 0, 1), gone = r.on ? 0.09 : 0.22, on = r.on ? 1 : 0, rate = r.slow ? 0.55 : 1;
  const rush = on * Math.pow(fast, 2.1) * (r.air ? 1.3 : 1);
  to(loops.wind.gain.gain, 0.52 * rush, gone); to(loops.wind.filter.frequency, 260 + 950 * fast);
  to(loops.whistle.gain.gain, on * 0.13 * clamp((r.speed - 27) / 11, 0, 1), gone); to(loops.whistle.filter.frequency, 1300 + 1300 * fast);
  const scrape = r.air ? 0 : fast * (0.10 + 0.62 * r.edge * r.edge + 0.55 * r.skid + (r.brake ? 0.45 : 0));
  to(loops.carve.gain.gain, on * 0.72 * Math.min(scrape, 1), r.air ? 0.025 : r.on ? 0.05 : 0.2);
  to(loops.carve.filter.frequency, GROUND[r.zone] * (0.75 + 0.45 * fast + 0.25 * r.edge)); to(loops.carve.filter.Q, GROUND_Q[r.zone]);
  const near = r.buried ? 1 : on * Math.pow(clamp(1 - r.gap / 105, 0, 1), 1.5), roar = 0.95 * near;
  to(loops.rumble.gain.gain, roar, r.on ? 0.15 : 0.45); to(loops.shake.gain, roar * 0.20, 0.2); to(loops.roll.gain, roar * 0.25, 0.2);
  to(loops.rumble.filter.frequency, 130 + 420 * near * near, 0.2);      // a low murmur far away, a roar right behind you
  for (const name of ['wind', 'whistle', 'carve']) to(loops[name].s.playbackRate, rate, 0.05);
}

/* ---------- On, off and mute ---------- */
const volume = () => sound.muted || sound.hushed ? 0 : VOLUME;
const resume = () => { const { ctx } = sound; if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); };
// Call this directly inside a tap or a key press, before any await. An iPhone allows sound at no other moment.
export function startSound() {
  if (sound.ctx) return resume();
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' }), limit = ctx.createDynamicsCompressor();
    sound.master = ctx.createGain(); sound.master.gain.value = volume();
    sound.mixer = ctx.createGain(); sound.effects = ctx.createGain(); sound.effects.gain.value = +sound.sfx;
    sound.tunes = ctx.createGain(); sound.tunes.gain.value = sound.music ? TUNES : 0; sound.tunes.connect(sound.master);      // the music goes past the limiter, so a blast never pushes it down
    limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.16;     // many sounds at once never distort
    // The last step rounds off anything that would be too loud, so the sound can never crackle.
    const half = ctx.createGain(), round = sound.out = ctx.createWaveShaper();
    half.gain.value = 0.5;
    round.curve = Float32Array.from({ length: 2049 }, (_, i) => { const v = (i - 1024) / 512, a = Math.abs(v); return Math.sign(v) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); });
    sound.mixer.connect(limit).connect(sound.effects).connect(sound.master).connect(half).connect(round).connect(ctx.destination);
    loops = makeLoops(ctx, sound.mixer);
    sound.ctx = ctx;
    resume();
  } catch { sound.ctx = null; }                  // no Web Audio here
}
// A phone call, or leaving the app, stops the sound. The next touch brings it back.
for (const type of ['pointerup', 'touchend', 'keydown']) addEventListener(type, resume, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.ctx?.suspend().catch(() => {}); else resume(); });

const buttons = document.querySelectorAll('.mute');
function drawMute() {
  document.body.classList.toggle('muted', sound.muted);
  for (const b of buttons) { b.setAttribute('aria-pressed', sound.muted); b.title = sound.muted ? 'Sound is off (M)' : 'Sound is on (M)'; }
}
function mute(on) {
  sound.muted = on; save({ muted: on }); drawMute();
  if (sound.ctx) { resume(); sound.master.gain.setTargetAtTime(volume(), sound.ctx.currentTime, 0.02); }
}
// Silence while an ad plays. What the player chose stays as it is.
export function hush(on) {
  sound.hushed = on;
  if (sound.ctx) sound.master.gain.setTargetAtTime(volume(), sound.ctx.currentTime, 0.02);
}
export function toggleMute() {
  mute(!sound.muted);
  if (!sound.muted) play('count', 0.7);          // you hear at once that it is back
}
// The switches in Settings: 'music' or 'sfx'. Switching one on also ends the mute, or nothing would happen.
export function switchSound(which, on) {
  sound[which] = on; save({ [which]: on });
  startSound();
  if (on && sound.muted) mute(false);
  const [bus, full] = which === 'music' ? [sound.tunes, TUNES] : [sound.effects, 1];
  if (sound.ctx) bus.gain.setTargetAtTime(on ? full : 0, sound.ctx.currentTime, 0.03);
  if (on && which === 'sfx') play('coin');
}
for (const b of buttons) {
  b.addEventListener('mousedown', e => e.preventDefault());      // keeps Space for jumping after a click
  b.addEventListener('click', toggleMute);
}
drawMute();
