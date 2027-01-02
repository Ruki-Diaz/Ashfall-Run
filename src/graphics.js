// How rich the 3D picture is. Low and High stay as they are chosen. Auto starts rich and steps down when the device
// cannot keep up. Everything that can be drawn with less listens here, so a change works in the middle of a run.
import { PHONE } from './core.js';

const SLOW = 40, LOOK = 3000;                    // frames a second that are too few, and how often Auto looks, in ms of riding
const SOFT = 0.8, SOFTEST = 0.6;                 // share of the pixels along each side
const HELD = fps => fps > 28 && fps < 31.5;      // a phone that saves battery draws 30 whatever it is given
export const CHOICES = ['auto', 'low', 'high'];
export const graphics = { choice: 'auto', low: false, sharp: 1, fps: 0 };      // low: fewer particles, smaller shadows, simpler trees. fps: at the last look
const listeners = [];
export function onGraphics(f) { listeners.push(f); f(); }      // called now, and after every change
function change(low, sharp) {
  if (low === graphics.low && sharp === graphics.sharp) return;
  Object.assign(graphics, { low, sharp });
  for (const f of listeners) f();
}

const pace = { frames: 0, late: 0, ms: 0, all: 0, allLate: 0, slow: 0, before: 0, tries: 0, held: false };
export function setGraphics(choice) {
  graphics.choice = CHOICES.includes(choice) ? choice : 'auto';
  Object.assign(pace, { frames: 0, late: 0, ms: 0, all: 0, allLate: 0, slow: 0, before: 0, tries: 0, held: false });
  change(graphics.choice === 'low', graphics.choice === 'low' ? SOFT : 1);
}
export function watchPace(ms) {                  // with every frame of a ride, in ms since the one before
  if (graphics.choice !== 'auto' || ms > 1000) return;
  const late = ms > 21 ? 1 : 0;
  pace.frames++; pace.late += late; pace.all++; pace.allLate += late; pace.ms += ms;
  if (pace.ms < LOOK) return;
  const fps = graphics.fps = pace.frames * 1000 / pace.ms, share = pace.late / pace.frames;
  pace.frames = pace.late = pace.ms = 0;
  if (!pace.held) judge(fps, share);
}
function judge(fps, late) {
  const { low, sharp } = graphics;
  if (low) {
    if (pace.before && ++pace.tries === 2) {     // did it help? If 30 is all the phone gives, it gets the better picture back
      if (HELD(pace.before) && HELD(fps)) { pace.held = true; return change(false, 0.85); }
      pace.before = 0;
    }
    if (fps < SLOW && sharp > SOFTEST) change(true, SOFTEST);
  } else if (fps < SLOW) {
    if (++pace.slow === 2) { Object.assign(pace, { before: fps, tries: 0, slow: 0 }); change(true, Math.min(sharp, SOFT)); }      // two looks in a row: it stays slow
  } else {
    pace.slow = 0;
    if (PHONE && late > 0.1 && sharp > SOFTEST) change(false, Math.max(SOFTEST, sharp * 0.85));
  }
}
// Between runs: when more than 1 in 50 frames came late, the next run is a little softer. A computer does this only here, so no run stutters for it.
export function settlePace() {
  const { low, sharp } = graphics;
  if (graphics.choice === 'auto' && !pace.held && pace.all >= 180 && pace.allLate > pace.all / 50 && sharp > SOFTEST) change(low, Math.max(SOFTEST, sharp * 0.85));
  pace.all = pace.allLate = 0;
}
