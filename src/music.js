// The music, made in code like every other sound: no files. The instruments are worked out once after loading. Then a
// small player strikes them note by note, a moment ahead of time, so a late picture never makes the beat stumble.
// Every zone has its own chords, tune and lead instrument. The closer the avalanche, the more drums, bass and strings.
import { clamp } from './core.js';
import { sound } from './sound.js';

const NOTE = 0.125, BAR = 16, AHEAD = 0.2;       // 120 beats a minute: a 16th note in seconds, notes in a bar, and how far ahead they are struck
const FAR = 100, NEAR = 12;                      // meters to the avalanche: calm at the first, everything at the second
const HEAT = [0.18, 0.42, 0.70];                 // where the next level of drums and bass begins

/* ---------- Notes ---------- */
// Everything is in D minor, so any zone can follow any other. Chords are half tones above D3, `root` is the bass above D2.
const CHORDS = {
  Dm: { root: 0, tones: [0, 7, 12, 15] }, Bb: { root: -4, tones: [-4, 3, 8, 12] }, C: { root: -2, tones: [-2, 5, 10, 14] },
  F: { root: 3, tones: [3, 7, 10, 15] }, Gm: { root: 5, tones: [0, 5, 8, 12] }, A: { root: -5, tones: [-5, 2, 7, 11] },
  Bb7: { root: -4, tones: [-4, 3, 7, 12], glass: true }, Am7: { root: -5, tones: [-5, 2, 5, 10], glass: true },
  C9: { root: -2, tones: [-2, 5, 12, 14], glass: true }, F9: { root: 3, tones: [-9, 3, 10, 17], glass: true },
};
// A tune is one sign for each 16th note: 1 to 7 is the scale from D4 to C5, a to h goes on from D5 to D6, a dot is silence.
const SCALE = [0, 2, 3, 5, 7, 8, 10], SIGNS = '1234567abcdefgh';
const high = sign => { const i = SIGNS.indexOf(sign); return SCALE[i % 7] + 12 * Math.floor(i / 7) - 12; };      // half tones above D5
// lead: its instrument and how loud. drums: kick, snare and hat. half: the snare comes half as often. shine: how bright it all is. echo: of the lead.
const MOODS = [
  { name: 'lava', lead: ['ember', 0.62], drums: [1, 0.9, 0.8], shine: 0.45, echo: 0.22, chords: ['Dm', 'Dm', 'Bb', 'C'],      // restless, over the heat
    tune: ['1..5..a..5..3.5.', '1..5..a..c..b.a.', '3..6..a..6..3.6.', '4..7..b..7..4.2.', 'a..5..3..5..a.b.', 'c..b..a..5..3.5.', 'a..6..3..6..a.c.', 'b..7..4..7..b.7.'] },
  { name: 'forest', lead: ['wood', 0.72], drums: [0.9, 0.7, 0.5], half: true, shine: 0.15, echo: 0.40, chords: ['Gm', 'Dm', 'Gm', 'A'],      // few notes, in the mist
    tune: ['4.....6...a.....', '5.......3...1...', '4.....6...c...a.', '5.......2.......', 'd...c...a.......', 'a...5...3.......', 'd...c...a...6...', 'b.......5.......'] },
  { name: 'cave', lead: ['glass', 0.42], drums: [0.7, 0.25, 0.5], shine: 0.60, echo: 0.55, chords: ['Bb7', 'Am7', 'Bb7', 'C9'],      // drops of light
    tune: ['6.a.c.e.c.a.c.e.', '5.7.b.d.b.7.b.d.', '6.a.c.e.c.a.c.e.', '7.b.d.g.d.b.7.b.', 'e...c...a...c...', 'd...b...7...b...', 'f...e...c...a...', 'g...d...b.......'] },
  { name: 'harbor', lead: ['marimba', 0.68], drums: [1, 0.8, 1], shine: 0.55, echo: 0.20, chords: ['F', 'C', 'Dm', 'Bb'],      // warm windows
    tune: ['..3.5.7...a.7...', '..4.7.b...7.4...', '..5.a.c...a.5...', '..6.a.c...d.c...', 'c...a.7...5.7.a.', 'b...7.4...7.b...', 'c...a.5...a.c.d.', 'd...c.a...6.a...'] },
  { name: 'ship', lead: ['horn', 0.56], drums: [1, 1, 1], leaps: true, shine: 0.90, echo: 0.28, chords: ['Bb', 'C', 'Dm', 'F'],      // the last stretch, head up
    tune: ['a..c..d...c.a...', 'b..d..e...d.b...', 'c..e..d...c.a...', 'c..e..g...e.c...', 'h..f..e...f.d...', 'g..e..d...e.b...', 'e..d..c...d.e...', 'g...e...c.e.g.h.'] },
];
// On the start screen, in the Locker and behind the results.
const CALM = { name: 'calm', lead: ['wood', 0.55], drums: [0, 0, 0], shine: 0.35, echo: 0.55, chords: ['Bb7', 'F9', 'Am7', 'C9'],
  tune: ['c...............', 'a.......7.......', 'b...............', '........d.......', 'e.......c.......', 'a...............', '7.......b.......', '................'] };
// What drums, bass and strings play on each of the four levels. x is a full stroke, o a soft one.
const KICK = ['x.......x.......', 'x...x...x...x...', 'x...x...x...x...', 'x...x..xx...x.x.'];
const SNARE = ['................', '....x.......x...', '....x.......x..o', '....x..o....x.oo'], SLOW_SNARE = ['................', '........x.......', '........x.....o.', '....o...x...o.oo'];
const HAT = ['..o...o...o...o.', '..x...x...x...x.', 'o.x.o.x.o.x.o.x.', 'xoxoxoxoxoxoxoxo'];
const DRUM = ['................', '................', 'x.........x.....', 'x..x..x...x..x..'];
const BASS = ['x.....x...x.....', 'x..x..x...x..x..', 'x.xxx.xxx.xxx.xx', 'xoxoxoxoxoxoxoxo'];
const STRINGS = ['................', '................', 'x..x..x...x..x..', 'xoxoxoxoxoxoxoxo'];
const stroke = (pattern, i) => pattern[i] === 'x' ? 1 : pattern[i] === 'o' ? 0.5 : 0;

/* ---------- Instruments ---------- */
const D2 = 73.42, D4 = 293.66, D5 = 587.33, RATE = 44100;
const kit = {};
// A voice is a wave, through a filter that can close, with its own rise and fall.
function voice(ctx, out, { type = 'sine', f, to = f, at = 0, seconds, hold = 0, attack = 0.004, level = 1, cents = 0, cut, cutTo = cut, q = 0.7, pan = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.detune.value = cents; o.frequency.setValueAtTime(f, at); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + seconds * 0.7);
  swell(g.gain, { at, attack, hold, seconds, level });
  let end = o;
  if (cut) { const c = ctx.createBiquadFilter(); c.type = 'lowpass'; c.Q.value = q; c.frequency.setValueAtTime(cut, at); c.frequency.exponentialRampToValueAtTime(cutTo, at + seconds * 0.6); end = end.connect(c); }
  end = end.connect(g);
  if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; end = end.connect(p); }
  end.connect(out); o.start(at); o.stop(at + seconds);
}
function swell(gain, { at, attack, hold, seconds, level }) { gain.setValueAtTime(0.0001, at); gain.exponentialRampToValueAtTime(level, at + attack); if (hold) gain.setValueAtTime(level, at + attack + hold); gain.exponentialRampToValueAtTime(0.0001, at + seconds); }
function air(ctx, out, { at = 0, seconds, attack = 0.002, level = 1, type = 'highpass', f, to = f, q = 0.7 }) {
  const s = ctx.createBufferSource(), c = ctx.createBiquadFilter(), g = ctx.createGain(), b = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  s.buffer = b; c.type = type; c.Q.value = q; c.frequency.setValueAtTime(f, at); c.frequency.exponentialRampToValueAtTime(to, at + seconds);
  swell(g.gain, { at, attack, hold: 0, seconds, level }); s.connect(c).connect(g).connect(out); s.start(at);
}
// The hall is part of each instrument, so it costs nothing while you ride.
function hall(ctx, wet, seconds) {
  const into = ctx.createGain(), echo = ctx.createConvolver(), g = ctx.createGain(), b = ctx.createBuffer(2, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  for (let side = 0; side < 2; side++) { const d = b.getChannelData(side); for (let i = 0, low = 0; i < d.length; i++) { const t = i / d.length; low += (Math.random() * 2 - 1 - low) * (0.75 - 0.55 * t); d[i] = low * (1 - t) ** 3; } }
  echo.buffer = b; g.gain.value = wet; into.connect(ctx.destination); into.connect(echo).connect(g).connect(ctx.destination);
  return into;
}
const INSTRUMENTS = {
  kick: [0.36, 1, c => { voice(c, c.destination, { f: 165, to: 44, seconds: 0.34, level: 0.9 }); voice(c, c.destination, { type: 'triangle', f: 420, to: 120, seconds: 0.06, level: 0.35 }); air(c, c.destination, { seconds: 0.012, f: 2500, level: 0.25 }); }],
  snare: [0.60, 2, c => { const h = hall(c, 0.22, 0.45); air(c, h, { seconds: 0.17, f: 1500, level: 0.55 }); voice(c, h, { type: 'triangle', f: 235, to: 170, seconds: 0.11, level: 0.5 }); }],
  hat: [0.07, 1, c => air(c, c.destination, { seconds: 0.06, f: 7500, level: 0.5 })],
  drum: [1.0, 2, c => { const h = hall(c, 0.30, 0.8); voice(c, h, { f: 128, to: 56, seconds: 0.55, level: 0.8 }); voice(c, h, { type: 'triangle', f: 250, to: 100, seconds: 0.12, level: 0.3 }); air(c, h, { seconds: 0.08, type: 'lowpass', f: 900, level: 0.5 }); }],
  wash: [2.8, 2, c => air(c, hall(c, 0.5, 1.2), { seconds: 2.0, attack: 0.5, f: 3800, to: 7800, level: 0.20 })],
  bass: [0.50, 1, c => { voice(c, c.destination, { f: D2, seconds: 0.42, level: 0.50, attack: 0.006 }); for (const [type, cents] of [['sawtooth', -5], ['square', 5]]) voice(c, c.destination, { type, f: D2, cents, seconds: 0.36, level: 0.26, attack: 0.005, cut: 1500, cutTo: 260, q: 2 }); }],
  string: [0.50, 2, c => { const h = hall(c, 0.25, 0.3); for (const [cents, pan] of [[-9, -0.5], [0, 0], [9, 0.5]]) voice(c, h, { type: 'sawtooth', f: D4, cents, pan, seconds: 0.24, hold: 0.05, attack: 0.012, level: 0.34, cut: 4200, cutTo: 1700 }); }],
  ember: [1.5, 2, c => { const h = hall(c, 0.25, 0.9); for (const [cents, pan] of [[-7, -0.4], [7, 0.4]]) voice(c, h, { type: 'sawtooth', f: D5, cents, pan, seconds: 0.62, hold: 0.07, level: 0.42, cut: 5600, cutTo: 900, q: 2.5 }); voice(c, h, { type: 'square', f: D5 / 2, seconds: 0.40, hold: 0.05, level: 0.20, cut: 1600, cutTo: 500 }); }],
  wood: [2.4, 2, c => { const h = hall(c, 0.40, 1.7); voice(c, h, { f: D5, seconds: 0.75, level: 0.55 }); voice(c, h, { f: D5 / 2, seconds: 0.5, level: 0.15 }); voice(c, h, { f: D5 * 5.42, seconds: 0.09, level: 0.14 }); air(c, h, { seconds: 0.012, type: 'bandpass', f: 1800, level: 0.3 }); }],
  glass: [2.8, 2, c => { const h = hall(c, 0.45, 1.8); for (const [times, level, seconds, pan] of [[1, 0.36, 1.5, -0.2], [1.004, 0.24, 1.5, 0.3], [2.002, 0.14, 1.0, 0.5], [3.01, 0.09, 0.7, -0.5], [5.42, 0.04, 0.25, 0]]) voice(c, h, { f: D5 * times, seconds, level, pan }); }],
  marimba: [1.3, 2, c => { const h = hall(c, 0.22, 0.8); voice(c, h, { f: D5, seconds: 0.48, level: 0.55 }); voice(c, h, { f: D5 * 3.93, seconds: 0.13, level: 0.18 }); voice(c, h, { f: D5 * 9.2, seconds: 0.035, level: 0.08 }); voice(c, h, { type: 'triangle', f: D5 / 2, seconds: 0.5, level: 0.18 }); }],
  horn: [1.9, 2, c => { const h = hall(c, 0.32, 1.2); for (const [cents, pan] of [[-9, -0.5], [0, 0], [9, 0.5]]) voice(c, h, { type: 'sawtooth', f: D5, cents, pan, seconds: 0.95, hold: 0.20, attack: 0.012, level: 0.26, cut: 4600, cutTo: 1700 }); voice(c, h, { f: D5 / 2, seconds: 0.8, hold: 0.15, level: 0.20 }); }],
};
// A chord rings a little longer than its bar, so one melts into the next.
function chord(ctx, { tones, glass }) {
  const h = hall(ctx, 0.3, 1.0);
  for (const n of tones) { const f = D4 / 2 * 2 ** (n / 12), long = { seconds: 3.0, hold: 1.3, attack: glass ? 0.5 : 0.25 };
    if (glass) for (const [times, level, cents, pan] of [[1, 0.13, -4, -0.5], [1, 0.13, 4, 0.5], [2, 0.035, 0, 0.2], [3, 0.014, 3, -0.2]]) voice(ctx, h, { ...long, type: times > 1 ? 'sine' : 'triangle', f: f * times, cents, pan, level });
    else { for (const [cents, pan] of [[-8, -0.6], [8, 0.6]]) voice(ctx, h, { ...long, type: 'sawtooth', f, cents, pan, level: 0.075, cut: 2600 }); voice(ctx, h, { ...long, f, level: 0.07 }); }
  }
}
let cooked = null;
async function cook() {
  const make = async (name, seconds, sides, rate, recipe) => { try { const ctx = new OfflineAudioContext(sides, Math.ceil(seconds * rate), rate); recipe(ctx); kit[name] = await ctx.startRendering(); } catch { /* this one stays silent */ } };
  for (const [name, [seconds, sides, recipe]] of Object.entries(INSTRUMENTS)) await make(name, seconds, sides, RATE, recipe);
  for (const [name, c] of Object.entries(CHORDS)) await make(name, 3.4, 2, 22050, ctx => chord(ctx, c));      // nothing in them is high enough to need more
}

/* ---------- Mixing desk ---------- */
const LEVEL = { chords: 0.62, lead: 0.55, bass: 0.55, drums: 0.50, strings: 0.24 };
// How much louder each gets, times the intensity, or the roar right behind you would drown them. Drums and bass little: they make the peaks.
const SWELL = { chords: 1.0, lead: 1.2, bass: 0.5, drums: 0.35, strings: 3.0 };
function makeDesk(ctx, out) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (f, to) => { const c = ctx.createBiquadFilter(); c.type = 'lowpass'; c.frequency.value = f; c.Q.value = 0.5; c.connect(to); return c; };
  const d = { ctx }; d.all = gain(0, out); d.tone = filter(18000, d.all);
  d.chordCut = filter(900, d.tone); d.leadCut = filter(3000, d.tone);
  d.chords = gain(LEVEL.chords, d.chordCut); d.lead = gain(LEVEL.lead, d.leadCut); d.bass = gain(LEVEL.bass, d.tone); d.drums = gain(LEVEL.drums, d.tone); d.strings = gain(LEVEL.strings, d.tone);
  // The lead comes back three 16ths later on the left, then on the right, each time duller.
  const left = ctx.createDelay(1), right = ctx.createDelay(1), L = ctx.createStereoPanner(), R = ctx.createStereoPanner();
  left.delayTime.value = right.delayTime.value = 3 * NOTE; L.pan.value = -0.7; R.pan.value = 0.7;
  d.echo = gain(0.3, left); d.leadCut.connect(d.echo); left.connect(L).connect(d.tone); right.connect(R).connect(d.tone);
  left.connect(gain(0.55, right)); right.connect(gain(0.45, left));
  return d;
}
function strike(desk, name, bus, at, loud, up = 0) {      // up: half tones above the note it was made at
  if (!kit[name] || loud < 0.01) return;
  const s = desk.ctx.createBufferSource(), g = desk.ctx.createGain();
  s.buffer = kit[name]; s.playbackRate.value = 2 ** (up / 12); g.gain.value = loud;
  s.connect(g).connect(bus); s.onended = () => g.disconnect(); s.start(at);
  music.struck++;
}
// Everything that sounds on one 16th note. step counts on from the start of the tune, level is 0 to 3.
function playNote(desk, at, step, mood, level, mode = 'ride') {
  const i = step % BAR, bar = Math.floor(step / BAR), c = CHORDS[mood.chords[bar % mood.chords.length]];
  if (i === 0) strike(desk, mood.chords[bar % mood.chords.length], desk.chords, at, 1);
  if (mode === 'wait') { if (i % 2 === 0) strike(desk, 'bass', desk.bass, at, Math.min(0.2 + step * 0.025, 0.8), c.root); return; }      // 3, 2, 1: it gathers
  const sign = mood.tune[bar % mood.tune.length][i];
  if (sign !== '.') strike(desk, mood.lead[0], desk.lead, at, mood.lead[1] * (i % 4 ? 0.82 : 1), high(sign));
  if (mode === 'calm') return;
  const [kick, snare, hat] = mood.drums, last = bar % 4 === 3 && i >= 12;
  strike(desk, 'kick', desk.drums, at, kick * stroke(KICK[level], i));
  strike(desk, 'snare', desk.drums, at, snare * (last && level > 1 ? 0.45 + 0.15 * (i - 12) : stroke((mood.half ? SLOW_SNARE : SNARE)[level], i)));      // a short roll into the next four bars
  strike(desk, 'hat', desk.drums, at, 0.7 * hat * stroke(HAT[level], i));
  strike(desk, 'drum', desk.drums, at, 0.9 * stroke(DRUM[level], i));
  strike(desk, 'bass', desk.bass, at, [0.9, 0.85, 0.72, 0.66][level] * stroke(BASS[level], i), c.root + (mood.leaps && i % 4 === 2 ? 12 : 0));
  // The strings rub against the chord at the end of a bar when the snow is right behind you.
  strike(desk, 'string', desk.strings, at, stroke(STRINGS[level], i), level === 3 && i === 14 ? c.root + 1 : c.tones[i % 8 < 4 ? 2 : 3] - 12);
}

/* ---------- Player ---------- */
export const music = { mode: 'off', zone: 0, heat: 0, level: 0, step: 0, next: 0, struck: 0, kit, moods: MOODS, calm: CALM, makeDesk, playNote, taste, desk: null, cooked: false };
function start(step, at) { music.step = step; music.next = at; }
// With every frame. r.mode: calm in the menus, wait during 3, 2, 1, ride, under the snow, or off while paused. r.zone, r.gap and r.slow as you ride.
let setAt = 0;
export function stepMusic(r) {
  if (!cooked && sound.music) cooked = cook().then(() => { music.cooked = true; });
  const { ctx } = sound, m = music;
  if (!ctx || ctx.state !== 'running' || !m.cooked) return;
  const d = m.desk ||= makeDesk(ctx, sound.tunes), t = ctx.currentTime, mode = sound.music && !sound.muted ? r.mode : 'off';
  const to = (param, value, ease) => param.setTargetAtTime(value, t, ease);
  if (mode !== m.mode) {
    const was = m.mode; m.mode = mode;
    if (mode === 'ride') { if (was === 'off') start(m.step - m.step % BAR, t + 0.03); else { start(0, t + 0.01); m.zone = r.zone; m.heat = 0; } }      // GO is the first beat. After a pause it goes on from the start of the bar
    else if (mode === 'wait') { start(0, t + 0.05); m.zone = r.zone; } else if (mode === 'calm') start(0, t + (was === 'under' ? 0.6 : 0.08));
    to(d.all.gain, mode === 'off' || mode === 'under' ? 0 : 1, mode === 'under' ? 0.35 : mode === 'off' ? 0.03 : was === 'under' ? 0.5 : 0.08);
    setAt = 0;
  }
  if (t - setAt > 0.05 || t < setAt) {
    const riding = mode === 'ride', want = riding ? clamp((FAR - r.gap) / (FAR - NEAR), 0, 1) : 0, mood = mode === 'calm' ? CALM : MOODS[m.zone];
    m.heat += (want - m.heat) * (1 - Math.exp(-Math.min(t - setAt, 0.2) / (want > m.heat ? 0.6 : 1.6)));      // it grips quickly and lets go slowly
    setAt = t;
    to(d.chordCut.frequency, 420 + 1100 * mood.shine + 1700 * m.heat, 0.3); to(d.leadCut.frequency, 1500 + 3800 * mood.shine + 3500 * m.heat, 0.3); to(d.echo.gain, mood.echo, 0.3);
    for (const part in SWELL) to(d[part].gain, LEVEL[part] * (1 + SWELL[part] * m.heat), 0.3);
    to(d.tone.frequency, mode === 'under' ? 180 : r.slow ? 700 : 18000, mode === 'under' ? 0.12 : r.slow ? 0.03 : mode === 'calm' ? 0.9 : 0.12);      // dull under the snow and in slow motion
  }
  if (mode === 'off' || mode === 'under') return;
  if (m.next < t - 0.02) { const late = Math.ceil((t - m.next) / NOTE); m.step += late; m.next += late * NOTE; }      // the page stood still: stay on the beat, leave out what is past
  for (; m.next < t + AHEAD; m.step++, m.next += NOTE) {
    if (m.step % 8 === 0) m.level = HEAT.filter(h => m.heat > h).length;
    if (mode === 'ride' && m.step % BAR === 0 && m.zone !== r.zone) { m.zone = r.zone; m.step = 0; strike(d, 'wash', d.drums, m.next, 0.5); }      // a new zone begins with its next bar
    playNote(d, m.next, m.step, mode === 'calm' ? CALM : MOODS[m.zone], m.level, mode);
  }
}
// The switch in Settings answers with a few notes, also while the game is paused.
function taste() {
  const { ctx } = sound, d = music.desk;
  if (!ctx || !d || music.mode !== 'off') return;
  [0, 5, 7, 12].forEach((n, i) => strike(d, 'wood', sound.tunes, ctx.currentTime + 0.03 + i * NOTE, 0.4, n - 5));
}
