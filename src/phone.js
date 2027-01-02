// Playing on a phone: tilt or drag to steer, swipes for the rest, the tutorial and settings. Pause is here too, for every device.
// It only sets the same inputs the keyboard sets, so the physics is one and the same.
import { PHONE, STEER_RATE, SPEED_MAX, SPEED_MIN, TURN_FAST, TURN_SLOW, clamp } from './core.js';
import { allowed, calibrate, framed, listenEarly, loseMotion, motion, sensors, startMotion, stepMotion } from './motion.js';
import { graphics, setGraphics } from './graphics.js';
import { forgetFingers, watchFingers } from './swipe.js';
import { load, save } from './store.js';
import { APP, PORTAL } from './build.js';
import { sound, startSound, switchSound } from './sound.js';
import { music } from './music.js';

const $ = id => document.getElementById(id);
const SENSE = [0.6, 0.8, 1, 1.25, 1.6];          // tilt sensitivity, 1 is the middle of five
const HEADING = 0.6;                             // full tilt points the board 34 degrees to the side
const DRAG_REACH = 64, DRAG_DEAD = 5;            // pixels of thumb travel for full steering, and for none
const NO_TILT = 240;                             // updates without any tilt data until dragging takes over: 4 s
const TUCK_STEPS = 60, BACK_STEP = 0.6;          // a swiped tuck lasts 1 s; seconds per number when a paused run goes on
const kept = load();
export const phone = { active: PHONE, steer: kept.steer, sense: kept.sense, aim: 0, taught: kept.taught, paused: false, back: 0, slow: 1, left: 0 };     // left: when full screen ended
export const lesson = { on: false, step: 0, left: false, right: false, flew: false, spun: false, tucked: false, wait: 0 };
let game;                                        // rider, run, input and a few functions, handed over by game.js

/* ---------- Steering ---------- */
// The tilt is the direction of the board: level rides straight down, a tilt rides to that side, and back
// to level straightens out. This works out how hard to steer to get there without swinging past.
function steerTowards(aim) {
  const r = game.rider, fast = clamp((r.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1), turn = TURN_SLOW + (TURN_FAST - TURN_SLOW) * fast;
  const off = aim * HEADING - r.yaw - r.steer * Math.abs(r.steer) * turn / (2 * STEER_RATE);
  return !aim && Math.abs(off) < 0.015 ? 0 : clamp(off * 5, -0.8, 0.8);      // over 0.8 the board would drift
}
export function stepPhone(waiting) {             // with every update of a run
  stepMotion();
  if (waiting) { if (waiting === 1) calibrate(); return; }
  if (phone.steer === 'tilt') { watchTilt(); phone.aim = phone.steer === 'tilt' ? motion.steer : 0; }
  game.input.drag = steerTowards(phone.aim);
  if (lesson.on) stepLesson();
}

// Some phones, and some pages around the game, stop sending the tilt in the middle of a run.
let quiet = 0, lost = false;
function watchTilt() {
  if (motion.fresh || motion.state !== 'on') { motion.fresh = false; quiet = 0; return; }
  if (++quiet < NO_TILT) return;
  quiet = 0; lost = true; loseMotion();
  phone.steer = 'touch'; say('No more tilt from the phone, so drag to steer.');
}

function drag(f) {
  if (phone.steer !== 'touch' || !f.first) return;
  // Past the end the middle comes along, so turning back answers at once.
  f.zero = clamp(f.zero, f.x - DRAG_REACH, f.x + DRAG_REACH);
  const dx = f.x - f.zero, far = Math.abs(dx);
  phone.aim = Math.sign(dx) * clamp((far - DRAG_DEAD) / (DRAG_REACH - DRAG_DEAD), 0, 1);
  $('pad').style.transform = `translate(${f.zero}px, ${f.y}px)`; $('pad-knob').style.transform = `translate(${dx}px, 0)`;
}
const listening = () => game.run.phase === 'ride' && !phone.paused && phone.back <= 0;
function swiped(way, f) {
  const { input, rider } = game;
  if (!listening() || game.waiting()) return;
  const inAir = !rider.grounded || input.jumpAsked;
  if (way === 'up') { input.jumpAsked = true; input.jumpHeld = false; input.jumpAge = -5; }       // remembered for 0.2 s before a landing
  else if (way === 'down') input.dash = TUCK_STEPS;
  else if (inAir) { input.spin = 14; input.spinWay = way === 'left' ? -1 : 1; f.zero = f.x; drag(f); }
  else return;
  const t = $('trace');
  t.style.left = f.x + 'px'; t.style.top = f.y + 'px';
  t.className = way + (t.classList.contains('a') ? ' b' : ' a');              // two equal animations: switching restarts it
}
watchFingers(document.querySelector('canvas'), {
  start(f) {
    if (!phone.active) {                         // a computer with a touch screen: someone just used it
      phone.active = true; document.body.classList.add('touch');
      if (motion.state !== 'on') phone.steer = 'touch';
    }
    f.zero = f.x;
    if (phone.steer === 'touch' && f.first && listening()) { $('pad').classList.add('on'); drag(f); }
  },
  move: drag,
  end(f) { if (f.first && phone.steer === 'touch') letGo(); },
  swipe: swiped,
  upright: () => phone.steer === 'touch' ? 1.4 : 1,
  patience: () => phone.steer === 'touch' ? 150 : 600,
});
function letGo() { phone.aim = 0; $('pad').classList.remove('on'); }
export function dropFingers() { forgetFingers(); letGo(); game.input.drag = 0; game.input.dash = 0; game.input.spinWay = 0; }

/* ---------- Tilt or touch ---------- */
const WHY = {
  denied: ['Motion access is off, so drag to steer.', 'Motion access is off for this page. Close the browser completely, open the game again and tap Allow.'],
  framed: ['No tilt in this window, so drag to steer.', PORTAL ? 'The tilt of the phone doesn’t reach the game here.' : 'The page around the game keeps the tilt of the phone to itself. Open the game on a page of its own to tilt.'],
  missing: ['No tilt sensor found, so drag to steer.', APP ? 'This phone has no sensor for tilt, or keeps it to itself.' : 'This phone or browser shares no tilt with the page. It also needs a secure address that starts with https.'],
};
// Called from a tap, because that is the only moment an iPhone will ask for motion access.
async function useTilt() {
  const answer = await startMotion();
  phone.steer = answer === 'on' ? 'tilt' : 'touch';
  if (answer !== 'on' && $('settings').hidden) say(WHY[answer][0]);
  return answer === 'on';
}
let noteOver = 0;
function say(text) {
  $('note').textContent = text; $('note').classList.add('on');
  clearTimeout(noteOver); noteOver = setTimeout(() => $('note').classList.remove('on'), 4500);
}
let asking = false;
export async function playOnPhone() {
  startSound();                                  // before the question below: after it, the tap no longer counts
  if (asking) return;
  asking = true;
  if (lost) { lost = false; phone.steer = load().steer; }      // tries once more
  if (phone.steer === 'tilt') await useTilt();
  asking = false;
  game.leave(phone.taught ? () => game.reset() : startLesson);
}

/* ---------- Tutorial ---------- */
// A short practice ride without avalanche or bombs. Every step waits until you have done it.
const LESSON = {
  tilt: ['Tilt to steer', 'Lean the phone left, then right.'],
  drag: ['Drag to steer', 'Slide your thumb left, then right.'],
  up: ['Swipe up to jump', 'Anywhere on the screen.'],
  side: ['Now add a spin', 'Jump, then swipe left or right in the air.'],
  down: ['Swipe down to tuck', 'One second of extra speed. It keeps you ahead of the avalanche.'],
  done: ['You’re ready', 'Now with an avalanche behind you.'],
};
let shownLesson = '';
function showLesson(key) {
  if (shownLesson === key) return;
  shownLesson = key;
  [$('lesson-title').textContent, $('lesson-text').textContent] = LESSON[key];
  $('lesson').className = key;
  for (let i = 0; i < 3; i++) $('steps').children[i].className = i < lesson.step ? 'full' : i === lesson.step ? 'now' : '';
  $('steps').setAttribute('aria-label', `Step ${Math.min(lesson.step + 1, 3)} of 3`);
  if (!calm.matches) $('lesson-card').animate([{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export function startLesson() {
  game.practice();
  Object.assign(lesson, { on: true, step: 0, left: false, right: false, flew: false, spun: false, tucked: false, wait: 0 });
  shownLesson = ''; $('lesson').hidden = false; $('hud').classList.add('practice');
  calibrate();
  showLesson(phone.steer === 'tilt' ? 'tilt' : 'drag');
}
export function closeLesson() { lesson.on = false; phone.slow = 1; $('lesson').hidden = true; $('hud').classList.remove('practice'); }
function learned() { phone.taught = true; save({ taught: true }); }
function endLesson() { learned(); game.leave(() => { closeLesson(); game.settle(); game.reset(); }); }
function stepLesson() {
  const r = game.rider, l = lesson, flying = !r.grounded;
  if (l.wait > 0) { if (--l.wait === 0) endLesson(); return; }
  if (l.step === 0) {
    if (r.yaw < -0.15) l.left = true;
    if (r.yaw > 0.15) l.right = true;
    $('lesson').classList.toggle('did-left', l.left); $('lesson').classList.toggle('did-right', l.right);
    if (l.left && l.right) { l.step = 1; showLesson('up'); }
  } else if (l.step === 1) {
    if (flying && r.jumped) l.flew = true;
    if (flying && r.spinStep >= 0) l.spun = true;
    if (l.flew && !flying) {
      if (l.spun) { l.step = 2; game.input.dash = 0; showLesson('down'); } else showLesson('side');
    }
  } else if (game.input.dash > 0) l.tucked = true;
  else if (l.tucked) { l.step = 3; l.wait = 90; l.tucked = false; learned(); showLesson('done'); }
  // Slow motion in the air leaves time to find the sideways swipe.
  phone.slow = l.step === 1 && shownLesson === 'side' && flying && !l.spun ? 0.35 : 1;
}

/* ---------- Pause ---------- */
const sheets = ['rest', 'settings'];
function show(name) {                            // one sheet at a time, or none
  for (const s of sheets) $(s).hidden = s !== name;
  for (const behind of ['hud', 'start', 'end']) $(behind).inert = !!name;      // Tab and Enter stay on the sheet
  if (name) [...$(name).querySelectorAll('.first')].find(e => e.checkVisibility()).focus({ preventScroll: true });
}
export function pauseRun() {
  if (game.run.phase !== 'ride' || phone.paused || game.leaving() || !document.body.classList.contains('ready')) return;
  phone.paused = true; phone.back = 0;
  dropFingers(); game.dropJump(); stayAwake(false);
  $('rest-text').textContent = lesson.on ? 'Practice ride' : game.whereNow();
  game.restLine();
  $('lesson').classList.add('away'); $('note').classList.remove('on');
  show('rest');
}
export function goOn() {
  if (!phone.paused || game.leaving()) return;
  show(''); $('lesson').classList.remove('away');
  phone.paused = false;
  if (!game.waiting()) phone.back = 3 * BACK_STEP;
  stayAwake(true);
}
export function clearPause() {                   // a new run or the menu: nothing is left of the old pause
  show(''); $('lesson').classList.remove('away');
  phone.paused = false; phone.back = 0;
}
export function restart() {
  if (game.leaving()) return;
  if (lesson.on) startLesson(); else game.reset();
}
export const backNumber = () => Math.ceil(phone.back / BACK_STEP);
export const backPart = () => 1 - (phone.back / BACK_STEP - backNumber() + 1);
// Every frame. Returns how much of the time passes: none while the run is paused or about to go on.
export function framePhone(real) {
  if (phone.paused || phone.back > 0 || game.run.phase !== 'ride') stepMotion();
  if (!$('settings').hidden) {
    const on = motion.state === 'on' && phone.steer === 'tilt';
    $('meter-at').style.transform = `translateX(${(on ? motion.steer * 50 : 0).toFixed(1)}%)`;
  }
  if (lesson.on && shownLesson === 'tilt' && motion.state === 'on') {
    if (Math.abs(motion.angle) > 4) $('lesson').classList.add('live');          // from here the drawing moves with your phone
    $('art-phone').style.setProperty('--live', clamp(motion.angle, -40, 40).toFixed(1) + 'deg');
  }
  if (phone.back > 0 && !phone.paused) {
    phone.back -= real;
    if (phone.back <= 0) { phone.back = 0; calibrate(); }
    return 0;
  }
  return phone.paused ? 0 : phone.slow;
}

/* ---------- Settings ---------- */
// A computer has only the part about sound.
let cameFrom = '';
export function closeSettings() {
  show(cameFrom);
  if (!cameFrom && !phone.active) $(game.run.phase === 'menu' ? 'play' : 'again').focus({ preventScroll: true });      // so Space plays, and does not open this again
}
function drawSettings() {
  const tilt = phone.steer === 'tilt', why = WHY[motion.state];
  for (const el of document.getElementsByName('steer')) el.checked = el.value === phone.steer;
  for (const el of document.getElementsByName('sense')) el.checked = +el.value === phone.sense;
  $('music-on').checked = sound.music; $('sfx-on').checked = sound.sfx;
  for (const el of document.getElementsByName('graphics')) el.checked = el.value === graphics.choice;
  $('picture-note').textContent = graphics.choice === 'low' ? 'Fewer pixels and less snow, for a smooth ride.' : graphics.choice === 'high' ? 'The full picture, also when it gets slow.' : graphics.low ? 'Lowered now, because the game ran slowly.' : 'Full, and less when the game gets slow.';
  $('tilt-part').classList.toggle('off', !tilt);
  for (const el of $('tilt-part').querySelectorAll('input, button')) el.disabled = !tilt;
  $('steer-note').textContent = !tilt && why ? why[1] : tilt ? 'Tilt the phone to steer. Swipe to jump, tuck and spin.' : 'Drag anywhere to steer. Swipe to jump, tuck and spin.';
  $('steer-note').classList.toggle('why', !tilt && !!why);      // the smallest screens show only this one
  motion.sense = SENSE[phone.sense];
}
function openSettings() {
  $('note').classList.remove('on');
  cameFrom = phone.paused ? 'rest' : '';
  drawSettings(); show('settings');
}

/* ---------- Small helpers ---------- */
export function buzz(pattern) { if (phone.active && navigator.vibrate) navigator.vibrate(pattern); }     // iPhones have no vibration for web pages
// With tilt alone nobody touches the screen, and the phone would dim it.
let awake = null, wanted = false, screenOn = () => {};
export const useScreen = f => { screenOn = f; f(wanted && phone.active); };      // the Android app has its own way
export async function stayAwake(on) {
  wanted = on;
  if (APP) return screenOn(on && phone.active);
  if (on && (!phone.active || !allowed('screen-wake-lock'))) return;
  try {
    if (on && !awake && navigator.wakeLock) {
      awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; });
      if (!wanted) await awake.release();        // the run was left while the phone was still answering
    } else if (!on && awake) await awake.release();
  } catch { awake = null; }                      // not allowed right now, for example when the battery is low
}

export function usePhone(hooks) {
  game = hooks; motion.sense = SENSE[phone.sense];
  if (PORTAL && framed && !sensors()) { $('steer-with').hidden = $('tilt-part').hidden = true; document.body.classList.add('no-tilt'); phone.steer = 'touch'; }      // nothing to choose: the site never passes the tilt on
  listenEarly();
  $('pause').addEventListener('click', pauseRun);
  $('resume').addEventListener('click', goOn);
  for (const b of document.querySelectorAll('.restart')) b.addEventListener('click', restart);
  for (const b of document.querySelectorAll('#tools button')) b.addEventListener('mousedown', e => e.preventDefault());      // keeps Space for jumping after a click
  $('skip').addEventListener('click', endLesson);
  for (const b of document.querySelectorAll('.open-settings')) b.addEventListener('click', openSettings);
  $('settings-done').addEventListener('click', closeSettings);
  for (const which of ['music', 'sfx']) $(which + '-on').addEventListener('change', e => { switchSound(which, e.target.checked); if (which === 'music' && e.target.checked) music.taste(); });
  for (const el of document.getElementsByName('graphics')) el.addEventListener('change', () => { setGraphics(el.value); save({ graphics: el.value }); drawSettings(); });
  $('recalibrate').addEventListener('click', async () => {
    if (await useTilt()) { calibrate(); $('meter').animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], 500); }
    drawSettings();
  });
  for (const el of document.getElementsByName('steer')) el.addEventListener('click', async () => {
    letGo(); save({ steer: el.value });          // what was chosen, also when this phone then has no tilt to offer
    if (el.value === 'tilt') await useTilt(); else phone.steer = 'touch';
    drawSettings();
  });
  for (const el of document.getElementsByName('sense')) el.addEventListener('click', () => { phone.sense = +el.value; save({ sense: phone.sense }); drawSettings(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRun(); });
  addEventListener('pagehide', pauseRun);
  screen.orientation?.addEventListener?.('change', pauseRun);
  // Esc also leaves full screen, and then the key may never arrive here. So leaving it pauses the run. When the page
  // around the game was full screen, its size is the only sign of it that some browsers give.
  const filled = () => Boolean(document.fullscreenElement) || wide.matches || (innerWidth >= screen.width && innerHeight >= screen.height);
  const wide = matchMedia('(display-mode: fullscreen)'), look = () => { const now = filled(); if (full && !now) { pauseRun(); phone.left = performance.now(); } full = now; };
  let full = filled();
  wide.addEventListener?.('change', look); document.addEventListener('fullscreenchange', look); addEventListener('resize', look);
  // No scrolling, pinching or double-tap zoom. Long sheets may still scroll.
  addEventListener('touchmove', e => { if (!e.target.closest('.scrolls') && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const type of ['gesturestart', 'dblclick', 'contextmenu']) addEventListener(type, e => { if (phone.active || PORTAL) e.preventDefault(); });      // on CrazyGames also no menu on a right click
}
