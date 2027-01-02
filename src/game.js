// Ashfall Run: controls, physics, danger, score, screens and the main loop.
import { useBack } from './back.js';      // first, so it works while the rest still loads
import * as THREE from 'three';
import { PHONE, BRAKE, CAM_BACK, CAM_SMOOTH, CAM_UP, CENTER, CHUNK, CROUCH_TIME, CRUISE_AT_18, CRUISE_AT_32, DECK_START, DEG, DRIFT_AT, DRIFT_GRIP, FADES, FOV_MAX, FOV_MIN, GRAVITY, GRIP, HEADING_MAX, JUMP_SPEED,
  LEAN_MAX, LEAN_SPRING, ROWS_AHEAD, RUN_END, SPEED_MAX, SPEED_MIN, SPIN_STEPS, STEER_RATE, STEP, TUCK_BONUS, TUCK_PUSH, TURN_FAST, TURN_SLOW, ZONES, baseY, blend, clamp, gradeAt, landY, lerp, metersRidden, mix, rnd, terrain, zoneMix } from './core.js';
import { camera, glowMaterial, look as lookNow, mixLook, post, render, renderer, scene, shared, softDot, standard, updateLight } from './view.js';
import { graphics, onGraphics, setGraphics, settlePace, watchPace } from './graphics.js';
import { chunks, drawMirror, drawnY, groundMaterial } from './ground.js';
import { updateSky } from './sky.js';
import { placed, updateLamps } from './world.js';
import { updateFire } from './lava.js';
import { forest, showTrees, trees } from './forest.js';
import './cave.js';
import './harbor.js';
import './ship.js';
import { BOARD_EDGE, BOARD_HALF, bonesByName, figure, fill, leaner, poseFigure, shadow, spinner, spots, underglow } from './figure.js';
import { dust } from './dust.js';
import { boardPaint, glow, stepLooks, suitPaint } from './looks.js';
import { bankMissions, drawMissions, missions, resetMissions, restMissions, showMissions, stepMissions, useMissions } from './missions.js';
import { countUp } from './result.js';
import { closeLocker, drawDoor, locker, lockerKey, openLocker, stepLocker, useLocker } from './locker.js';
import { FLIGHT, WARNING, course, resumeCourse, setCourse, stepCourse } from './course.js';
import { dateOf, drawDaily, inARow, recordDaily, today, useDaily } from './daily.js';
import { coins, drawCoins, resetCoins, showCoins, stepCoins, useCoins } from './coins.js';
import { backNumber, backPart, buzz, clearPause, closeLesson, closeSettings, dropFingers, framePhone, goOn, lesson, pauseRun, phone, playOnPhone, restart, stayAwake, stepPhone, usePhone } from './phone.js';
import { ads, between, runOver, useProvider } from './ads.js';
import { closeOffer, end as endOffer, offerRevive, revive, reviveKey, useRevive } from './revive.js';
import { motion } from './motion.js';
import { load, save } from './store.js';
import { asked } from './build.js';
import { shortcut } from './keys.js';
import { hear, play as playSound, sound, startSound, toggleMute } from './sound.js';
import { music, stepMusic } from './music.js';

setGraphics(load().graphics);
let warmUp = false;
/* ---------- Rider ---------- */
const input = { left: false, right: false, tuck: false, brake: false, jumpHeld: false, jumpAsked: false, jumpAge: 0, spin: 0, spinWay: 0, drag: 0, dash: 0 };
const KEYS = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'tuck', ArrowUp: 'tuck', KeyS: 'brake', ArrowDown: 'brake',
};
// In a frame, arrows, Space and the wheel would also scroll the page around the game.
const scrollsHere = e => { const box = e.target.closest?.('.scrolls'); return !!box && box.scrollHeight > box.clientHeight + 1; };
addEventListener('wheel', e => { if (!e.ctrlKey && !scrollsHere(e)) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => {
  if (((e.code.startsWith('Arrow') && !e.target.closest?.('input')) || (e.code === 'Space' && !e.target.closest?.('input, button'))) && !scrollsHere(e)) e.preventDefault();
  if (e.metaKey || e.ctrlKey || e.altKey || !document.body.classList.contains('ready') || leaving || ads.showing) return;
  const button = e.target.closest?.('button'), press = e.code === 'Space' || e.code === 'Enter', once = !e.repeat, code = shortcut(e);
  if (press && button && button !== $('play') && button !== $('again')) return;      // presses that button, nothing else
  if (code === 'KeyM') { if (once) toggleMute(); return; }
  if (lockerKey(e) || reviveKey(e)) return;
  if (!$('settings').hidden) { if (e.code === 'Escape' && once) closeSettings(); return; }
  if (phone.paused) {
    if (code === 'Escape' || code === 'KeyP') { if (once && !(e.code === 'Escape' && performance.now() - phone.left < 400)) goOn(); e.preventDefault(); }      // not with the Esc that just left full screen
    else if (code === 'KeyR') { if (once) restart(); }
    else if (KEYS[e.code]) input[KEYS[e.code]] = true;      // a key held down here counts as soon as the run goes on
    return;
  }
  touching(false);
  if (run.phase === 'menu') {
    if (press) { if (once) play(); e.preventDefault(); } else if (code === 'KeyL' && once) openLocker(); else if (code === 'KeyD' && once) play(true);
    return;
  }
  if (run.phase === 'over') {
    if (press || code === 'KeyR') { if (once) press ? goAgain() : startOver(); e.preventDefault(); }
    return;
  }
  if (run.phase === 'ending') return;
  if (KEYS[e.code]) input[KEYS[e.code]] = true;
  else if (e.code === 'Space') { if (once) { input.jumpHeld = input.jumpAsked = true; input.jumpAge = 0; } }
  else if (e.key === 'Shift') { if (once) input.spin = 8; }   // remembered for 8 updates, about 0.13 s
  else if (code === 'Escape' || code === 'KeyP') { if (once) pauseRun(); }
  else if (code === 'KeyR') { if (once) restart(); }
  else return;
  e.preventDefault();
});
addEventListener('keyup', e => {
  if (KEYS[e.code]) input[KEYS[e.code]] = false;
  else if (e.code === 'Space') input.jumpHeld = false;
});
function dropJump() { Object.assign(input, { jumpHeld: false, jumpAsked: false, jumpAge: 0, spin: 0 }); rider.crouch = 0; rider.spinNext = false; }      // stands up again from a half-made jump
function clearInput() { Object.assign(input, { left: false, right: false, tuck: false, brake: false }); dropJump(); }
addEventListener('blur', () => { clearInput(); dropFingers(); if (!PHONE) pauseRun(); });      // another window or tab is in front
const touching = on => { phone.active = on; document.body.classList.toggle('touch', on); };
touching(phone.active);

// Add ?speed=38 to the address to hold a fixed speed while testing.
const askedSpeed = parseFloat(asked.get('speed'));
const rider = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(),
  yaw: 0, steer: 0, grip: GRIP, speed: SPEED_MIN, slip: 0, slope: 0,
  grounded: true, drifting: false, airTime: 0, liftOffs: 0, slowest: SPEED_MIN,
  crouch: 0, spinNext: false, spinStep: -1, spinSide: 1, spinRate: 1, spinAngle: 0, jumped: false, impact: 0, leftGround: false,
  spun: false, spoiled: false, safe: 0, hurt: 0,
  lockSpeed: askedSpeed ? clamp(askedSpeed, SPEED_MIN, SPEED_MAX) : 0,
};
const ground = { h: 0, hx: 0, hz: 0 };
const normal = new THREE.Vector3(), forward = new THREE.Vector3(), side = new THREE.Vector3();
const basis = new THREE.Matrix4(), tmp = new THREE.Vector3();
const AXIS_Z = new THREE.Vector3(0, 0, 1);

// Ground under the rider, plus the forward and side directions lying on it.
function readGround() {
  terrain(rider.pos.x, rider.pos.z, ground);
  normal.set(-ground.hx, 1, -ground.hz).normalize();
  const sx = Math.sin(rider.yaw), cz = -Math.cos(rider.yaw);
  forward.set(sx, ground.hx * sx + ground.hz * cz, cz).normalize();
  side.crossVectors(forward, normal);
  rider.slope = Math.acos(normal.y) * DEG;
}

function limitSpeed() {
  const v = rider.vel.length();
  rider.speed = rider.lockSpeed || clamp(v, rider.slowest, SPEED_MAX);
  if (v > 1e-6) rider.vel.multiplyScalar(rider.speed / v);
  else rider.vel.copy(forward).multiplyScalar(rider.speed);
}

// Ease the rider back when they reach the edge of the track.
function keepOnTrack() {
  const r = rider, dir = Math.sign(r.pos.x - CENTER);
  zoneMix(-r.pos.z);
  const over = Math.abs(r.pos.x - CENTER) - blend('limit');
  if (over <= 0) return;
  r.pos.x -= dir * over * 0.15;
  if (r.vel.x * dir > 0) r.vel.x *= 0.8;
  if (r.yaw * dir > 0) r.yaw *= 0.92;
  readGround();
  if (r.grounded || r.pos.y < ground.h) r.pos.y = ground.h;
}

// Seconds until the board touches the snow again.
function airLeft() {
  const r = rider, rise = r.vel.y - ground.hx * r.vel.x - ground.hz * r.vel.z, high = Math.max(0, r.pos.y - ground.h);
  return (rise + Math.sqrt(rise * rise + 2 * GRAVITY * high)) / GRAVITY;
}
function startSpin() {
  const r = rider;
  if (r.spinStep >= 0) return;
  r.spinStep = 0; r.spun = true; r.spinSide = input.spinWay || (r.steer < -0.05 ? -1 : 1);
  r.spinRate = input.spinWay && !r.grounded ? clamp(SPIN_STEPS / Math.max(airLeft() * 60 - 3, 1), 1, 2.2) : 1;   // a late swipe spins faster, to be round before the landing
  input.spinWay = 0;
}

function stepRider() {
  const r = rider;
  r.slowest = Math.min(SPEED_MIN, r.slowest + 24 * STEP);   // push off from standing to 12 m/s in half a second
  const want = clamp((input.right ? 1 : 0) - (input.left ? 1 : 0) + input.drag, -1, 1);
  r.steer += clamp(want - r.steer, -STEER_RATE * STEP * (want ? 1 : 2), STEER_RATE * STEP * (want ? 1 : 2));
  const fast = clamp((r.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1);
  // Space: crouch while held, jump on release. Shift: spin in the air, or jump into a spin from the snow.
  if (input.spin > 0) {
    input.spin--;
    if (!r.grounded) { if (r.spinStep < 0) { startSpin(); input.spin = 0; } }
    else { input.spin = 0; r.spinNext = true; if (!input.jumpAsked) { input.jumpAsked = true; input.jumpAge = 0; } }
  }
  if (!r.grounded && input.jumpAsked && !input.jumpHeld && ++input.jumpAge > 7) input.jumpAsked = false;

  let flying = !r.grounded;
  if (r.grounded) {
    r.yaw += r.steer * (TURN_SLOW + (TURN_FAST - TURN_SLOW) * fast) * STEP;
    if (!want) r.yaw -= r.yaw * 0.9 * STEP;              // with no keys held the board eases downhill
    r.yaw = clamp(r.yaw, -HEADING_MAX, HEADING_MAX);
    readGround();

    // Gravity pulls along the slope. Drag is set so speed settles at the cruise speed for this slope.
    let along = r.vel.dot(forward), slip = r.vel.dot(side);
    const dash = input.dash > 0 ? input.dash-- : 0, cruise = cruiseAt(r.slope) + (input.tuck || dash ? TUCK_BONUS : 0);
    const drag = GRAVITY * Math.sin(r.slope / DEG) / (cruise * cruise);
    along += (-GRAVITY * forward.y - drag * along * Math.abs(along) - (input.brake ? BRAKE : 0) + (dash ? TUCK_PUSH : 0)) * STEP;
    slip += -GRAVITY * side.y * STEP;

    // Carving removes 92% of sideways slip on each update. Hard steering lets go and the board drifts.
    r.drifting = Math.abs(r.steer) > DRIFT_AT;
    r.grip += ((r.drifting ? DRIFT_GRIP : GRIP) - r.grip) * 0.12;
    slip *= 1 - r.grip;
    r.slip = slip;
    r.vel.copy(forward).multiplyScalar(Math.max(along, 0)).addScaledVector(side, slip);
    limitSpeed();

    if (input.jumpAsked) r.crouch += STEP;
    if (input.jumpAsked && !input.jumpHeld && r.crouch >= CROUCH_TIME - 1e-6) {
      input.jumpAsked = false; r.crouch = 0; r.leftGround = true;
      if (r.spinNext) { r.spinNext = false; startSpin(); }
      r.vel.y += JUMP_SPEED;
      r.grounded = false; r.airTime = 0; r.jumped = true;
      flying = true;
      playSound('jump', 1, 0, 0.94 + 0.12 * Math.random());
    } else {
      // Follow the snow unless it drops away faster than gravity can pull the rider down.
      const freeY = r.pos.y + (r.vel.y - GRAVITY * STEP) * STEP;
      r.pos.x += r.vel.x * STEP; r.pos.z += r.vel.z * STEP;
      readGround();
      if (freeY > ground.h) {
        r.vel.y -= GRAVITY * STEP;
        r.pos.y = freeY;
        r.grounded = false; r.airTime = 0; r.liftOffs++;
      } else {
        r.pos.y = ground.h;
      }
    }
  }
  if (flying) {
    r.vel.y -= GRAVITY * STEP;
    r.pos.addScaledVector(r.vel, STEP);
    r.airTime += STEP;
    r.drifting = false;
    readGround();
    if (r.pos.y <= ground.h) {
      r.pos.y = ground.h;
      r.impact = -r.vel.dot(normal);
      r.vel.addScaledVector(normal, r.impact); // landing keeps the speed along the slope
      limitSpeed();
      r.grounded = true; r.jumped = false;
      landingSpray(r.impact);
      if (r.airTime > 0.15) playSound('land', 0.25 + r.impact / 13, 0, 1.12 - 0.02 * Math.min(r.impact, 14));
      feel.dipSpeed += Math.min(r.impact, 14) * 1.05;      // the camera sinks a little and springs back
      scoreLanding();
    }
  }

  keepOnTrack();

  if (r.spinStep >= 0) {          // starts quickly, eases out; a late spin finishes on the snow
    const from = spinTurn(r.spinStep), to = spinTurn(r.spinStep = Math.min(r.spinStep + r.spinRate, SPIN_STEPS));
    r.spinAngle -= r.spinSide * (to - from);
    if (r.spinStep >= SPIN_STEPS) { r.spinStep = -1; r.spinAngle = Math.round(r.spinAngle / (2 * Math.PI)) * 2 * Math.PI; }
  }
  // The board lies exactly on the slope. Lean, spin and bend are added by the figure.
  r.quat.setFromRotationMatrix(basis.makeBasis(side, normal, tmp.copy(forward).negate()));
}
const spinTurn = n => { const t = n / SPIN_STEPS; return 2 * Math.PI * (0.45 * t + 0.55 * t * t * (3 - 2 * t)); };

/* ---------- Rider pose ---------- */
// The pose is a few numbers. Physics updates them 60 times a second; drawing blends and applies them.
const newPose = () => ({ lean: 0, bend: 0.4, spin: 0, pitch: 0, twist: 0, air: 0, tuck: 0, tight: 0, load: 0, pace: 0, clock: 0, hurt: 0 });
const pose = newPose(), shown = newPose(), poseSpeed = { lean: 0, bend: 0 };

function stepFigure() {
  const r = rider, f = pose, flying = !r.grounded, spinning = r.spinStep >= 0;
  const fast = clamp((r.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1);
  const height = (r.pos.y - ground.h) * normal.y, rising = r.vel.dot(normal);

  // Lean: up to 35 degrees at full steering and full speed. This spring settles without overshooting.
  const turning = phone.active ? clamp(r.steer + 0.5 * phone.aim, -1, 1) : r.steer;      // riding sideways on a phone shows the lean too
  const wanted = flying || spinning ? 0 : Math.sign(turning) * Math.sin(Math.min(Math.abs(turning), 1) * Math.PI / 2) * LEAN_MAX * (0.62 + 0.38 * fast);
  poseSpeed.lean += (LEAN_SPRING * LEAN_SPRING * (wanted - f.lean) - 2 * LEAN_SPRING * poseSpeed.lean) * STEP;
  f.lean = clamp(f.lean + poseSpeed.lean * STEP, -LEAN_MAX, LEAN_MAX);

  // Knees: bend with speed, deep crouch before a jump, stretched in the air, soft just before landing.
  let bend = 0.20 + 0.36 * fast + 0.18 * f.tuck + 0.12 * Math.abs(f.lean) / LEAN_MAX;
  if (countdown > 0) bend = 0.34 + 0.05 * Math.sin(f.clock * 2.4) + 0.22 * clamp(1 - countdown / 50, 0, 1);
  if (run.phase === 'menu') bend = 0.30 + 0.04 * Math.sin(f.clock * 1.6);
  if (r.crouch > 0) bend = 0.92;
  if (flying) bend = rising < 0 && height < -rising * 0.16 ? 0.30 : 0.02;
  if (r.leftGround) poseSpeed.bend = -9;
  if (r.impact > 0) poseSpeed.bend += Math.min(r.impact, 14) * 0.95;
  const spring = r.crouch > 0 ? 24 : 15;
  poseSpeed.bend += (spring * spring * (bend - f.bend) - 2 * 0.72 * spring * poseSpeed.bend) * STEP;
  f.bend += poseSpeed.bend * STEP;
  if (f.bend < 0 || f.bend > 1) { f.bend = clamp(f.bend, 0, 1); poseSpeed.bend = 0; }

  // In the air the nose lifts a little, but never so far that the tail could touch the snow.
  const nose = flying ? 0.34 * clamp(1 - r.airTime / 0.42, 0, 1) : 0;
  f.pitch = Math.min(f.pitch + (nose - f.pitch) * 0.22, Math.asin(clamp(height * 0.8 / BOARD_HALF, 0, 1)));

  const ease = (key, to, rate) => { f[key] += (to - f[key]) * rate; };
  ease('twist', spinning ? r.spinSide : r.steer, 0.14);
  ease('air', flying ? 1 : 0, 0.16);
  ease('tuck', (input.tuck || input.dash > 0) && !flying && countdown === 0 ? 1 : 0, 0.10);
  ease('tight', spinning ? 1 : 0, 0.20);
  ease('load', r.crouch > 0 ? 1 : 0, 0.25);
  ease('pace', fast, 0.10);
  f.spin = r.spinAngle;
  f.clock += STEP;
  r.hurt = Math.max(0, r.hurt - STEP / 0.9);
  f.hurt = r.hurt;
  r.impact = 0; r.leftGround = false;
}

/* ---------- Snow spray and trails ---------- */
const SPRAY_COLOR = [0xb9a29a, 0xffffff, 0xd2fffa, 0xf3e2d8, 0xffe9d6].map(c => new THREE.Color(c));   // one per zone
const SPRAY_MAX = PHONE ? 1100 : 2600, SHARE = PHONE ? 0.5 : 1, thrown = () => SHARE * (graphics.low ? 0.5 : 1);     // phones throw half as much snow and sparks, and the Low setting half of that
const spray = { at: new Float32Array(SPRAY_MAX * 3), v: new Float32Array(SPRAY_MAX * 3), life: new Float32Array(SPRAY_MAX), fade: new Float32Array(SPRAY_MAX), size: new Float32Array(SPRAY_MAX), fall: new Float32Array(SPRAY_MAX), next: 0, owed: 0 };
{
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['aLook', 2], ['aColor', 4]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(SPRAY_MAX * n), n).setUsage(THREE.DynamicDrawUsage));
  spray.mesh = new THREE.Points(g, glowMaterial(`
    attribute vec2 aLook; attribute vec4 aColor; uniform float uPixels; varying float vA; varying vec4 vColor;
    void main() {
      vec4 eye = viewMatrix * bend(vec4(position, 1.));
      vColor = aColor;
      float age = 1. - aLook.x, dist = length(eye.xyz);
      vA = aLook.x > 0. ? smoothstep(0., .08, age) * pow(aLook.x, 1.2) * smoothstep(2.6, 6.2, dist) * (aLook.y > .1 ? .42 : 1.) : 0.;
      gl_Position = vA > 0. ? projectionMatrix * eye : vec4(2., 2., 2., 1.);
      vec4 nearer = projectionMatrix * vec4(eye.xyz * (1. - min(aLook.y * 1.5 / dist, .5)), 1.);
      if (vA > 0.) gl_Position.z = nearer.z / nearer.w * gl_Position.w;     // keeps the snow from slicing soft puffs
      gl_PointSize = max(1.5, aLook.y * (1. + age * 1.6) * uPixels * projectionMatrix[1][1] / dist);
    }`, `
    uniform float uBright; varying float vA; varying vec4 vColor;      // vColor.a = 1 adds light (fire), 0 covers (snow and smoke)
    void main() { float r = length(gl_PointCoord - .5) * 2., a = (1. - smoothstep(.15, 1., r)) * vA; vec3 c = pow(vColor.rgb, vec3(2.2)) * (1. + vColor.a * 4.5); gl_FragColor = vec4(c * uBright * a, a * (1. - vColor.a)); }`, {
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uPixels: { value: 400 }, uBright: { value: 1 } } }));
  spray.mesh.frustumCulled = false; spray.mesh.renderOrder = 6;
  scene.add(spray.mesh);
}
const any = (lo, hi) => lo + Math.random() * (hi - lo);
function emit(x, y, z, vx, vy, vz, seconds, size, red, green, blue, glow = 0, fall = 1) {
  const i = spray.next, k = i * 3;
  spray.next = (i + 1) % SPRAY_MAX;
  spray.at[k] = x; spray.at[k + 1] = y; spray.at[k + 2] = z;
  spray.v[k] = vx; spray.v[k + 1] = vy; spray.v[k + 2] = vz;
  spray.life[i] = 1; spray.fade[i] = 1 / seconds; spray.size[i] = size; spray.fall[i] = fall;
  const c = spray.mesh.geometry.attributes.aColor.array;
  c[i * 4] = red; c[i * 4 + 1] = green; c[i * 4 + 2] = blue; c[i * 4 + 3] = glow;
}
const snowColor = new THREE.Color(), snowAt = new THREE.Vector3(), snowV = new THREE.Vector3();
function throwSnow(along, across, outward, upward, carry) {
  const r = rider, p = snowAt.copy(r.pos).addScaledVector(forward, along).addScaledVector(side, across).addScaledVector(normal, 0.04);
  const v = snowV.copy(r.vel).multiplyScalar(carry).addScaledVector(side, outward).addScaledVector(normal, upward);
  const size = Math.random() < 0.45 ? any(0.20, 0.60) : any(0.03, 0.08);       // soft clouds and small grains
  emit(p.x, p.y, p.z, v.x, v.y, v.z, any(0.30, 0.75), size, snowColor.r, snowColor.g, snowColor.b);
}
function stepSpray() {
  const { at, v, life, fade } = spray, r = rider;
  for (let i = 0, k = 0; i < SPRAY_MAX; i++, k += 3) {
    if (life[i] <= 0) continue;
    life[i] -= fade[i] * STEP;
    v[k] *= 0.975; v[k + 1] = v[k + 1] * 0.975 - 11 * spray.fall[i] * STEP; v[k + 2] *= 0.975;
    at[k] += v[k] * STEP; at[k + 1] += v[k + 1] * STEP; at[k + 2] += v[k + 2] * STEP;
  }
  const zone = zoneMix(-r.pos.z);
  snowColor.copy(SPRAY_COLOR[zone.ai]).lerp(SPRAY_COLOR[zone.bi], zone.t);
  if (!r.grounded || countdown > 0) return;
  const fast = clamp(r.speed / SPEED_MAX, 0, 1), edge = Math.abs(pose.lean) / LEAN_MAX, skid = Math.min(Math.abs(r.slip) / 8, 1), s = Math.sign(pose.lean) || 1;
  spray.owed += (fast * 0.7 + edge * edge * 12 * fast + skid * 9 + (input.brake && r.speed > SPEED_MIN + 0.5 ? 4 : 0) + (r.spinStep >= 0 ? 5 : 0)) * thrown();
  for (; spray.owed >= 1; spray.owed--) {
    // Snow leaves the edge that is cutting and flies to the outside of the turn.
    const power = 0.25 + edge + skid * 0.6;
    throwSnow(any(-0.75, edge > 0.3 ? 0.55 : -0.3), s * 0.12 * edge + any(-0.06, 0.06), -s * any(0.5, 5.2) * power * (0.35 + edge), any(0.6, 4.2) * power, any(0.45, 0.82));
  }
}
function landingSpray(impact) {
  for (let i = 0, n = Math.min(90, impact * 9) * thrown(); i < n; i++) throwSnow(any(-0.8, 0.7), any(-0.15, 0.15), any(-3.6, 3.6), any(0.6, 3.4), any(0.5, 0.95));
}

// Two glowing lines left by the board's edges. Each keeps its last points and fades with distance.
const TRAIL_POINTS = 60, TRAIL_GAP = 0.4;
const trails = { at: new Float32Array(TRAIL_POINTS * 6), on: new Uint8Array(TRAIL_POINTS), head: 0, last: new THREE.Vector3() };
{
  const g = new THREE.BufferGeometry(), rows = TRAIL_POINTS + 1, index = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < rows - 1; i++) { const a = (t * rows + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(index);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(rows * 4), 1).setUsage(THREE.DynamicDrawUsage));
  trails.mesh = new THREE.Mesh(g, glowMaterial(`
    attribute float aFade; varying float vFade;
    void main() { vFade = aFade * smoothstep(4.2, 7.4, length(position - cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
    varying float vFade; uniform vec3 uHot, uCool;
    void main() { gl_FragColor = vec4(mix(uCool, uHot, vFade * vFade), smoothstep(0., .9, vFade) * .5); }`, {
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uHot: glow.hot, uCool: glow.cool } }));
  trails.mesh.frustumCulled = false; trails.mesh.renderOrder = 4;
  scene.add(trails.mesh);
}
const trailSide = new THREE.Vector3(), trailSpot = new THREE.Vector3();
function trailPoint(pos, vel, tail, out, o) {     // where the two lines touch the snow, `tail` meters behind the middle
  trailSide.set(-vel.z, 0, vel.x);
  if (trailSide.lengthSq() < 1e-6) trailSide.set(1, 0, 0);
  trailSide.normalize();
  const apart = 0.115 + 0.35 * Math.abs(Math.sin(rider.yaw - Math.atan2(vel.x, -vel.z)));   // a sideways board leaves wider lines
  trailSpot.set(pos.x - trailSide.z * tail, 0, pos.z + trailSide.x * tail);
  for (let s = -1; s < 2; s += 2) {
    const x = trailSpot.x + trailSide.x * apart * s, z = trailSpot.z + trailSide.z * apart * s;
    out[o++] = x; out[o++] = drawnY(x, z) + 0.02; out[o++] = z;
  }
}
function stepTrails() {
  const r = rider;
  if (r.pos.distanceTo(trails.last) < TRAIL_GAP && trails.on[trails.head] === +r.grounded) return;
  trails.last.copy(r.pos);
  trails.head = (trails.head + 1) % TRAIL_POINTS;
  trails.on[trails.head] = r.grounded && countdown === 0 ? 1 : 0;
  trailPoint(r.pos, r.vel, 0.62, trails.at, trails.head * 6);
}
const trailNow = new Float32Array(6);
function drawTrails(pos) {
  const g = trails.mesh.geometry, p = g.attributes.position.array, f = g.attributes.aFade.array, rows = TRAIL_POINTS + 1;
  trailPoint(pos, rider.vel, 0.45, trailNow, 0);
  for (let t = 0; t < 2; t++) for (let i = 0; i < rows; i++) {
    const k = (trails.head - i + 1 + TRAIL_POINTS) % TRAIL_POINTS, from = i ? trails.at : trailNow, a = (i ? k * 6 : 0) + t * 3, v = (t * rows + i) * 2;
    const on = i ? trails.on[k] : rider.grounded && countdown === 0 ? 1 : 0, fade = on * (1 - i / rows), w = 0.034 * (0.5 + 0.5 * (1 - i / rows));
    for (let s = 0; s < 2; s++) {
      p[(v + s) * 3] = from[a] + trailSide.x * w * (s * 2 - 1); p[(v + s) * 3 + 1] = from[a + 1]; p[(v + s) * 3 + 2] = from[a + 2] + trailSide.z * w * (s * 2 - 1);
      f[v + s] = fade;
    }
  }
  g.attributes.position.needsUpdate = g.attributes.aFade.needsUpdate = true;
}
function drawSpray(part) {
  const g = spray.mesh.geometry, p = g.attributes.position.array, l = g.attributes.aLook.array, back = (1 - part) * STEP, { at, v, life, size } = spray;
  for (let i = 0, k = 0; i < SPRAY_MAX; i++, k += 3) {
    l[i * 2] = Math.max(0, life[i]); l[i * 2 + 1] = size[i];
    if (life[i] > 0) { p[k] = at[k] - v[k] * back; p[k + 1] = at[k + 1] - v[k + 1] * back; p[k + 2] = at[k + 2] - v[k + 2] * back; }
  }
  g.attributes.position.needsUpdate = g.attributes.aLook.needsUpdate = true;
  g.attributes.aColor.needsUpdate = true;
  spray.mesh.material.uniforms.uPixels.value = renderer.domElement.height / 2;
}

/* ---------- Countdown ---------- */
const COUNT_STEP = 60, GO_TIME = 48;             // updates per number, and how long GO stays up
let countdown = 0, going = 0;
const countBox = document.getElementById('count'), countText = document.getElementById('count-text'), countRing = document.getElementById('count-ring');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function drawCountdown(mix) {
  const back = phone.back > 0 && !phone.paused, on = (countdown > 0 || going > 0 || back) && !phone.paused;
  if (countBox.hidden === on) countBox.hidden = !on;
  if (!on) return;
  const counting = countdown > 0 || back, label = back ? String(backNumber()) : counting ? String(Math.ceil(countdown / COUNT_STEP)) : 'GO!';
  if (countText.textContent !== label) { countText.textContent = label; playSound(counting ? 'count' : 'go'); }
  const t = back ? clamp(backPart(), 0, 1) : counting ? clamp(1 - ((countdown - 1) % COUNT_STEP + 1 - mix) / COUNT_STEP, 0, 1) : clamp(1 - (going - mix) / GO_TIME, 0, 1);
  const arrive = 1 - Math.pow(1 - clamp(t / 0.28, 0, 1), 3), leave = clamp((t - 0.78) / 0.22, 0, 1);
  countText.style.opacity = Math.min(clamp(t / 0.10, 0, 1), 1 - leave);
  countText.style.transform = calm.matches ? 'none' : `scale(${(1.7 - 0.7 * arrive - 0.12 * leave).toFixed(3)})`;
  countBox.classList.toggle('go', !counting);
  countBox.style.opacity = counting ? 1 : 1 - leave;
  countRing.style.strokeDashoffset = counting ? t : 0;
}

/* ---------- Score ---------- */
const COMBO_STEPS = 180;                         // any score within 3 s of the last one counts double
// number: counts the runs, a later lap is the same one. revived: dug out once already. caught: where the snow got you. old: the best score before this lap.
// daily: true from its button until the menu. day: the date of this daily run, or 0. lap: 1, and one more each time you go on from the bridge.
const run = { phase: 'menu', number: 0, revived: false, caught: { d: 0, x: 0 }, old: null, daily: false, day: 0, lap: 1, score: 0, combo: 0, nearMisses: 0, tricks: 0, jumps: 0, doubles: 0, hits: 0, coins: 0, fastest: 0, ended: 0, how: '' };
function addScore(points, label) {
  const double = run.combo > 0;
  run.score += points * (double ? 2 : 1);
  run.combo = COMBO_STEPS; if (double) run.doubles++;
  showPoints(points * (double ? 2 : 1), label, double);
}
// Called at touchdown. A spin counts if it is finished, or within its last 0.1 s.
function scoreLanding() {
  const r = rider, finished = r.spinStep < 0 || (SPIN_STEPS - r.spinStep) / r.spinRate <= 7;
  if (!r.spoiled && finished) {
    if (r.airTime >= 0.6) run.jumps++;
    if (r.spun) { run.tricks++; addScore(r.airTime >= 0.6 ? 400 : 300, r.airTime >= 0.6 ? 'Jump and 360 spin' : '360 spin'); }
    else if (r.airTime >= 0.6) addScore(100, 'Jump');
  } else if (!r.spoiled && !run.practice) showPoints(0, 'Spin not finished');
  r.spun = r.spoiled = false;
}

/* ---------- Lava bombs ---------- */
const BOMB_RADIUS = 1.1, RIDER_RADIUS = 0.45, NEAR_MISS = 1.5, BOMB_MAX = 12;
const MARK_SIZE = 2 * (BOMB_RADIUS + RIDER_RADIUS + NEAR_MISS) / 0.84;   // the ring is the edge of a near miss: ride through it to score
const HIT_KEEPS = 0.6;                           // a hit takes 40 percent of your speed
const bombs = [];
{
  const rockShape = new THREE.IcosahedronGeometry(1, 1), p = rockShape.attributes.position;
  for (let i = 0; i < p.count; i++) {            // same bump for the same corner, so the faces stay closed
    const k = 0.86 + 0.24 * Math.abs(Math.sin(p.getX(i) * 9.1 + p.getY(i) * 5.3 + p.getZ(i) * 7.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  const plate = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const beamShape = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 40, 1, true).translate(0, 0.16, 0);
  for (let i = 0; i < BOMB_MAX; i++) {
    const heat = { value: 1 }, fill = { value: 0 }, fade = { value: 1 }, landed = { value: 0 };
    const rock = new THREE.Mesh(rockShape, glowMaterial(`
      varying vec3 vP, vW;
      void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * bend(w); }`, `
      varying vec3 vP, vW; uniform float uHeat;
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = cameraPosition - vW; float dist = length(v);
        if (dot(n, v) < 0.) n = -n;
        float crack = 1. - smoothstep(.03, .24, texture2D(uNoise, vP.xy * .17 + vP.z * .11).g), mottled = texture2D(uNoise, vP.yz * .4).r;
        vec3 rock = vec3(.035, .024, .027) * (.5 + mottled) + vec3(.30, .13, .06) * max(dot(n, uSun), 0.) * .5;
        vec3 hot = mix(vec3(1., .1022, .0137), vec3(1., .40, .06), crack) * (crack * 1.5 + .10 + .22 * mottled);
        vec3 col = rock * 1.6 + hot * uHeat * 3.2;
        gl_FragColor = vec4(mix(col, uHaze, hazeAmount(dist) * .6), 1.);
      }`, { uniforms: { uHeat: heat } }));
    rock.castShadow = true; rock.visible = false; rock.frustumCulled = false;
    const mark = new THREE.Mesh(plate, glowMaterial(`
      varying vec2 vUv; varying vec3 vW;
      void main() { vUv = position.xz * 2.; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * bend(w); }`, `
      varying vec2 vUv; varying vec3 vW; uniform float uFill, uFade, uLanded;
      void main() {
        float r = length(vUv), soft = fwidth(r) * 1.5, n = texture2D(uNoise, vW.xz / 7.).r;
        // Warning: a dark disc so it shows on lava, a fixed hot rim, and a ring that closes as the bomb falls.
        float rim = 1. - smoothstep(.07, .07 + soft + .02, abs(r - .84)), closing = 1. - smoothstep(.04, .04 + soft + .02, abs(r - .84 * (1. - uFill)));
        float disc = 1. - smoothstep(.82, .88, r), glow = exp(-(r - .84) * (r - .84) / .0256) * .55;
        // The ground heats up from the ring inwards, with the lava cracks showing through.
        float vein = 1. - smoothstep(.02, .20, texture2D(uNoise, vW.xz / 11.).g), ember = clamp(pow(min(r / .84, 1.), 2.5) * .7 + uFill * .55 + (n - .5) * .7 + .10 * sin(uTime * 22.), 0., 1.);
        vec3 warn = mix(vec3(.42, .05, .03), vec3(1., .36, .07), ember);
        warn = mix(warn, vec3(1., .78, .34), disc * clamp(vein * (.35 + .65 * uFill) + pow(min(r / .84, 1.), 9.) * .6, 0., 1.));
        warn = mix(warn, vec3(1., .93, .60), clamp(rim + closing, 0., 1.));
        float warnA = clamp(disc * (.45 + .25 * ember + .25 * vein) + rim + closing + glow, 0., 1.);
        // After landing: a scorched patch with glowing cracks that cool down.
        float burn = 1. - smoothstep(.45, 1., r + (n - .5) * .7), crack = 1. - smoothstep(.02, .16, texture2D(uNoise, vW.xz / 9.).g);
        vec3 scorch = mix(vec3(.07, .03, .04), vec3(1., .42, .10), clamp(crack + exp(-r * 3.2) * .9, 0., 1.) * uFade);
        vec3 seen = mix(warn, scorch, uLanded); seen = pow(max(seen, 0.), vec3(2.2)) * (1. + 2.6 * smoothstep(.35, .9, seen.r));
        gl_FragColor = vec4(seen, mix(warnA, burn * min(uFade * 2.5, 1.) * .9, uLanded) * (1. - hazeAmount(length(vW - cameraPosition)) * .5));
      }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: { uFill: fill, uFade: fade, uLanded: landed } }));
    // A low wall of light on the ring, so the mark also reads from far away at a flat angle.
    const beam = new THREE.Mesh(beamShape, glowMaterial(`
      varying float vUp, vDist, vFace;
      void main() { vUp = position.y / .32; vec4 eye = viewMatrix * bend(modelMatrix * vec4(position, 1.)); vDist = length(eye.xyz); vFace = abs(dot(normalize(normalMatrix * normal), eye.xyz / vDist)); gl_Position = projectionMatrix * eye; }`, `
      varying float vUp, vDist, vFace; uniform float uFill, uLanded;
      void main() { gl_FragColor = vec4(vec3(3., .80, .07) * (1. - vUp) * (1. - vUp) * smoothstep(0., .7, vFace) * (.22 + .38 * uFill) * (1. - uLanded) * (1. - hazeAmount(vDist) * .5) * smoothstep(2., 9., vDist), 1.); }`,
      { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uFill: fill, uLanded: landed } }));
    beam.frustumCulled = false; beam.renderOrder = 2; mark.add(beam);
    mark.visible = false; mark.frustumCulled = false; mark.renderOrder = 1;
    scene.add(rock, mark);
    bombs.push({ rock, mark, heat, fill, fade, landed, state: 'idle', t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), at: new THREE.Vector3(), was: new THREE.Vector3(), lift: 0, closest: 9, judged: false, broken: false, rim: false });
  }
}
const bombNormal = new THREE.Vector3(), bombGround = {}, feet = new THREE.Vector3();

// Throw a bomb at the point (x, d). It lands FLIGHT updates (2.2 s) from now. The last four, from 0 to 1, say where it comes from.
function throwBomb(x, d, rim = false, way = 0.5, out = 0.5, high = 0.5, far = 0.5) {
  const b = bombs.find(q => q.state === 'idle');
  if (!b) return null;
  b.to.set(x, drawnY(x, -d), -d);
  const fromShip = d > ZONES[3].start, T = FLIGHT * STEP;
  b.from.set(x + (fromShip ? -lerp(38, 60, out) : (way < 0.5 ? -1 : 1) * lerp(30, 52, out)), b.to.y + lerp(34, 44, high), -d - lerp(28, 62, far));   // from the volcano once it is in view
  b.lift = (b.to.y - b.from.y + 0.5 * GRAVITY * T * T) / T;
  b.state = 'flying'; b.t = 0; b.closest = 9; b.judged = b.broken = false; b.rim = rim;
  b.at.copy(b.from); b.was.copy(b.from);
  b.heat.value = 1; b.landed.value = 0; b.fade.value = 1;
  terrain(x, -d, bombGround);
  bombNormal.set(-bombGround.hx, 1, -bombGround.hz).normalize();
  b.mark.position.copy(b.to).addScaledVector(bombNormal, 0.07);
  b.mark.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, bombNormal);
  b.mark.scale.setScalar(MARK_SIZE);
  return b;
}
function hitRider(b) {
  const r = rider, v = r.vel.length();
  r.vel.multiplyScalar(HIT_KEEPS);
  r.speed = v * HIT_KEEPS; r.slowest = Math.min(SPEED_MIN, r.speed);
  r.safe = 50; r.hurt = 1; r.spoiled = !r.grounded;
  run.hits++; run.combo = 0;
  feel.kick = 1; feel.hurt = 1;
  poseSpeed.bend += 9; poseSpeed.lean += (b.at.x > r.pos.x ? -1 : 1) * 2.5;
  b.broken = true;                               // the rock shatters, so you never ride through it
  burst(b.at, 46, 0.8); buzz([70, 40, 110]);
  playSound('crash');
  showPoints(0, 'Hit! 40% slower');
}
function burst(at, n, power) {
  n *= SHARE;
  for (let i = 0; i < n; i++) {
    const a = any(0, 6.283), out = any(1, 9) * power;
    emit(at.x, at.y + 0.3, at.z, Math.cos(a) * out, any(3, 13) * power, Math.sin(a) * out, any(0.4, 1.0), i % 4 ? any(0.06, 0.2) : any(0.6, 1.5), 1, any(0.3, 0.62), 0.1, 1);
  }
  for (let i = 0; i < n / 3; i++) emit(at.x + any(-1, 1), at.y + 0.5, at.z + any(-1, 1), any(-3, 3) * power, any(1, 5) * power, any(-3, 3) * power, any(0.8, 1.6), any(1, 2.4), 0.26, 0.17, 0.2, 0, 0.1);
}
function stepBombs() {
  const r = rider;
  if (r.safe > 0) r.safe--;
  if (run.phase === 'ride' && !run.practice) stepCourse(r, throwBomb);
  for (const b of bombs) {
    if (b.state === 'idle') continue;
    b.was.copy(b.at);
    b.t++;
    if (b.state === 'flying') {
      const s = b.t * STEP, u = b.t / FLIGHT;
      b.at.set(lerp(b.from.x, b.to.x, u), b.from.y + b.lift * s - 0.5 * GRAVITY * s * s, lerp(b.from.z, b.to.z, u));
      b.fill.value = clamp((b.t - (FLIGHT - WARNING)) / WARNING, 0, 1);
      for (let k = 0; k < 3; k++) {              // fire, spread along the path so the tail has no gaps
        const q = k / 3;
        emit(lerp(b.was.x, b.at.x, q), lerp(b.was.y, b.at.y, q), lerp(b.was.z, b.at.z, q), any(-1, 1), any(-1, 1), any(-1, 1), any(0.25, 0.55), any(1.0, 2.1), 1, any(0.26, 0.52), 0.08, 0.35, 0);
      }
      if (b.t % 2 === 0) emit(b.was.x, b.was.y, b.was.z, any(-1, 1), any(0, 1.5), any(-1, 1), any(0.9, 1.5), any(1.4, 2.8), 0.24, 0.15, 0.19, 0, 0);
      if (b.t >= FLIGHT) {
        b.state = 'landed'; b.t = 0; b.landed.value = 1;
        b.at.copy(b.to); b.at.y += 0.35;
        burst(b.at, 46, 1);
        playSound('bomb', Math.pow(clamp(1 - b.at.distanceTo(r.pos) / 95, 0, 1), 1.4), (b.at.x - r.pos.x) / 12, any(0.88, 1.12));
        for (let i = 0; i < 16; i++) emit(b.at.x + any(-1.3, 1.3), b.at.y + any(0, 1.8), b.at.z + any(-1, 1), any(-8, 8), any(1, 10), any(-6, 6), any(0.2, 0.55), any(1.0, 3.0), 1, any(0.20, 0.50), 0.07, 0.25, 0);
        feel.kick = Math.max(feel.kick, 0.8 * clamp(1 - b.at.distanceTo(r.pos) / 45, 0, 1));
      }
    } else {
      b.heat.value = 0.25 + 0.75 * Math.exp(-b.t / 110); b.fade.value = Math.exp(-b.t / 130);
      if (b.t % 9 === 0) emit(b.at.x + any(-0.4, 0.4), b.at.y + 0.7, b.at.z, any(-0.4, 0.4), any(1.4, 2.6), any(-0.4, 0.4), any(0.7, 1.3), any(0.5, 1.1), 0.26, 0.17, 0.2, 0, -0.1);
      if (b.t > 480) b.state = 'idle';
    }
    // Distance from the rider's body (an upright line from feet to helmet) to the surface of the rock.
    if (run.phase === 'ride' && !b.judged) {
      feet.copy(b.at).sub(r.pos);
      const up = clamp(feet.dot(normal), 0.1, 1.55), away = feet.addScaledVector(normal, -up).length() - BOMB_RADIUS - RIDER_RADIUS;
      if (away <= 0 && !r.safe) { b.judged = true; hitRider(b); }
      else {
        b.closest = Math.min(b.closest, away);
        if (b.closest < NEAR_MISS && away > b.closest + 0.25) { b.judged = true; if (!r.safe) nearMiss(); }
      }
    }
    if (-r.pos.z + b.at.z > 30 || -b.at.z + r.pos.z > 400) b.state = 'idle';
  }
}
function nearMiss() {
  run.nearMisses++;
  feel.slow = SLOW_TIME; feel.flash = 1;
  playSound('near');
  addScore(50, 'Near miss');
}
function drawBombs(part) {
  for (const b of bombs) {
    b.rock.visible = warmUp || (b.state !== 'idle' && !b.broken);
    b.mark.visible = warmUp || b.state === 'landed' || (b.state === 'flying' && b.t >= FLIGHT - WARNING);
    if (!b.rock.visible) continue;
    b.rock.position.lerpVectors(b.was, b.at, part);
    b.rock.scale.setScalar(BOMB_RADIUS * (b.state === 'flying' ? clamp(b.t / 18, 0.05, 1) * 1.05 : 1.05));
    if (b.state === 'flying') b.rock.rotation.set(b.t * 0.11, b.t * 0.07, 0);
  }
}

/* ---------- Avalanche ---------- */
// It moves at 90 percent of the speed you could reach by tucking on this slope. Tucking gets you
// away from it, cruising lets it catch up. In every lap it is a little faster.
const HEAD_START = 110, AVALANCHE_GAIN = 7, PUFFS = 460, BALLS = 44;
const AVALANCHE_WIDTH = [30, 32, 12, 24, 17], SNOW_TINT = [0xe9d9d8, 0xffffff, 0xd6fbf7, 0xfff0e4, 0xffecd9].map(c => new THREE.Color(c));
const avalanche = { d: -HEAD_START, was: -HEAD_START, gap: HEAD_START, speed: SPEED_MIN };
{
  const plane = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = plane.index; g.attributes.position = plane.attributes.position;
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS * 4 }, () => rnd()), 4));
  onGraphics(() => { g.instanceCount = (PHONE ? 260 : PUFFS) * (graphics.low ? 0.6 : 1) | 0; });
  avalanche.cloud = new THREE.Mesh(g, glowMaterial(`
    attribute vec4 aRand; uniform vec3 uFront; uniform float uGrade, uWidth, uReach; varying vec2 vUv; varying float vAge, vDist, vHigh; varying vec4 vRand;
    void main() {
      float u = aRand.x * 2. - 1., age = fract(aRand.y + uTime * (.34 + .3 * aRand.z));
      float ahead = u * u * uWidth * uReach + 1.5 - age * age * 30.;                     // the sides run ahead, old snow falls behind
      float high = sin(age * 2.7) * (3.5 + 9. * aRand.w);
      vec3 w = uFront + vec3(u * uWidth + sin(uTime * 2. + aRand.w * 30.) * .8, high - uGrade * ahead, -ahead);
      vec4 eye = viewMatrix * vec4(w, 1.);
      float turn = aRand.z * 6.28 + uTime * (aRand.w - .5) * 1.6;
      eye.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * mix(4., 13., age) * (.7 + .6 * aRand.z);
      vUv = position.xy; vAge = age; vRand = aRand; vDist = length(eye.xyz); vHigh = high;
      gl_Position = projectionMatrix * eye;
      vec4 front = projectionMatrix * vec4(eye.xy, min(eye.z + 9., eye.z * .4), 1.);      // tested as if closer, so the ground does not cut the puffs in a line
      gl_Position.z = front.z / front.w * gl_Position.w;
    }`, `
    uniform vec3 uTint; varying vec2 vUv; varying float vAge, vDist, vHigh; varying vec4 vRand;
    void main() {
      float r = length(vUv) * 2., n = texture2D(uNoise, vUv * .42 + vRand.zw).r;
      float a = (1. - smoothstep(.2, 1., r + (n - .5) * 1.1)) * (1. - smoothstep(.65, 1., r)) * smoothstep(0., .08, vAge) * pow(max(1. - vAge, 0.), .8) * smoothstep(.6, 3.5, vDist);
      vec3 col = mix(vec3(.17, .14, .27), uTint * .72, clamp(n * .9 + vUv.y * .7 + vHigh * .035, 0., 1.));
      gl_FragColor = vec4(mix(col, uHaze, hazeAmount(vDist) * .7), a * .95);
    }`, { transparent: true, depthWrite: false, uniforms: { uFront: { value: new THREE.Vector3() }, uGrade: { value: 0.4 }, uReach: { value: 0.55 }, uWidth: { value: 30 }, uTint: { value: new THREE.Color() } } }));
  avalanche.cloud.frustumCulled = false; avalanche.cloud.renderOrder = 8;
  avalanche.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), standard({ color: 0xd9d2ea }), BALLS);
  avalanche.balls.frustumCulled = false; avalanche.balls.castShadow = true;
  avalanche.spread = Array.from({ length: BALLS }, () => [rnd(-1, 1), rnd(0.3, 1.3), rnd(0, 6.28), rnd(5, 9)]);
  scene.add(avalanche.cloud, avalanche.balls);
}
const cruiseAt = slope => CRUISE_AT_18 + (CRUISE_AT_32 - CRUISE_AT_18) * clamp((slope - 18) / 14, 0, 1);
const topSpeedAt = slope => Math.min(SPEED_MAX, cruiseAt(slope) + TUCK_BONUS);
function stepAvalanche() {
  if (run.practice) return;
  const a = avalanche;
  a.was = a.d;
  a.speed = Math.min(course.push * topSpeedAt(rider.slope), a.speed + AVALANCHE_GAIN * STEP);   // builds up at the start, like you do
  a.d += a.speed / Math.hypot(1, gradeAt(a.d)) * STEP;      // meters along the slope, turned into distance down the run
  a.gap = metersRidden(-rider.pos.z) - metersRidden(a.d);
  if (run.phase === 'ride' && a.gap <= 1.5) endRun('buried');
}
const ballM = new THREE.Matrix4(), ballQ = new THREE.Quaternion(), ballE = new THREE.Euler(), ballP = new THREE.Vector3(), ballS = new THREE.Vector3();
function drawAvalanche(part, now) {
  const a = avalanche, near = warmUp || a.gap < 130;
  a.cloud.visible = a.balls.visible = near;
  if (!near) return;
  const d = lerp(a.was, a.d, part), u = a.cloud.material.uniforms, zone = zoneMix(d);
  const close = clamp(1 - a.gap / 34, 0, 1), full = lerp(AVALANCHE_WIDTH[zone.ai], AVALANCHE_WIDTH[zone.bi], zone.t);
  const wide = lerp(full, Math.min(full, 17), Math.min(close * 2, 1));   // close behind you it pours down the track itself
  u.uTint.value.copy(SNOW_TINT[zone.ai]).lerp(SNOW_TINT[zone.bi], zone.t);
  u.uGrade.value = blend('grade'); u.uWidth.value = wide;
  const reach = 0.55 + 2.6 * close;                                      // and comes past on both sides
  u.uReach.value = reach;
  u.uFront.value.set(CENTER, baseY(d), -d);
  a.spread.forEach(([side_, size, phase, pace], i) => {
    const x = CENTER + side_ * wide, ahead = d + side_ * side_ * wide * reach + 2 + Math.sin(now * 1.3 + phase) * 2.5;
    ballP.set(x, (Math.abs(x - CENTER) < 19 ? baseY(ahead) : landY(x, -ahead)) + size * 0.5 + Math.abs(Math.sin(now * pace * 0.6 + phase)) * 1.6, -ahead);
    ballQ.setFromEuler(ballE.set(-now * pace, phase, 0));
    const clear = clamp((ballP.distanceTo(camera.position) - 7) / 6, 0, 1);      // never block the view
    a.balls.setMatrixAt(i, ballM.compose(ballP, ballQ, ballS.setScalar(size * clear)));
  });
  a.balls.instanceMatrix.needsUpdate = true;
}

/* ---------- Feel: slow motion, flash, shake, wind, camera dip ---------- */
const SLOW_SCALE = 0.3, SLOW_TIME = 0.3, SLOW_EASE = 0.12;   // 30 percent speed for 0.3 s, then a short ease back
const WIND_FROM = 30;
const feel = { slow: 0, ease: 0, flash: 0, hurt: 0, kick: 0, dip: 0, dipSpeed: 0, shakeX: 0, shakeY: 0, roll: 0, wind: 0 };
// How much game time passes in `dt` seconds of real time.
function gameTime(dt) {
  let out = 0;
  if (feel.slow > 0) {
    const part = Math.min(dt, feel.slow);
    feel.slow -= part; dt -= part; out += part * SLOW_SCALE;
    if (feel.slow <= 1e-9) { feel.slow = 0; feel.ease = SLOW_EASE; }
  }
  if (dt > 0 && feel.ease > 0) {
    const part = Math.min(dt, feel.ease), middle = 1 - (feel.ease - part / 2) / SLOW_EASE;
    feel.ease -= part; dt -= part; out += part * lerp(SLOW_SCALE, 1, middle);
  }
  return out + dt;
}
function stepFeel() {
  feel.dipSpeed += (-190 * feel.dip - 17 * feel.dipSpeed) * STEP;
  feel.dip += feel.dipSpeed * STEP;
}
const wobble = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3;
function shakeCamera(t, dt) {
  feel.kick *= Math.exp(-5.5 * dt);
  const fast = clamp((rider.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1), close = clamp(1 - avalanche.gap / 30, 0, 1);
  const size = calm.matches ? 0 : 0.075 * fast * fast + 0.30 * feel.kick + (countdown > 0 ? 0 : 0.10 * close);
  feel.shakeX = size * wobble(t, 47, 71, 29); feel.shakeY = size * wobble(t, 53, 37, 83); feel.roll = size * 0.10 * wobble(t, 41, 23, 61);
  camera.translateX(feel.shakeX); camera.translateY(feel.shakeY); camera.rotateZ(feel.roll);
}
const wind = (() => {
  const plane = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), n = PHONE ? 50 : 90;
  g.index = plane.index; g.attributes.position = plane.attributes.position;
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => rnd()), 4));
  onGraphics(() => { g.instanceCount = graphics.low ? n / 2 : n; });
  const m = new THREE.Mesh(g, glowMaterial(`
    attribute vec4 aRand; uniform float uWind, uAspect; varying float vA; varying vec2 vUv;
    void main() {
      float a = aRand.x * 6.283, life = fract(aRand.y + uTime * (1.5 + 1.6 * aRand.z));
      vec2 dir = vec2(cos(a), sin(a)), across = vec2(-dir.y / uAspect, dir.x * 1.);
      float from = mix(.74, 1.35, life), len = (.10 + .30 * aRand.w) * (.6 + .6 * uWind);
      vec2 p = dir * (from + (position.y + .5) * len) + across * position.x * .0085;
      vA = sin(life * 3.14) * uWind * (.35 + .65 * aRand.z); vUv = position.xy;
      gl_Position = vec4(p, 0., 1.);
    }`, `
    varying float vA; varying vec2 vUv;
    void main() { gl_FragColor = vec4(1.1, 1.0, .92, vA * smoothstep(-.5, .1, vUv.y) * (1. - smoothstep(.3, .5, vUv.y)) * (1. - abs(vUv.x) * 1.6) * .95); }`, {
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uWind: { value: 0 }, uAspect: { value: 1.8 } } }));
  m.frustumCulled = false; m.renderOrder = 20;
  scene.add(m);
  return m;
})();
function drawWind() {
  const v = rider.speed;
  feel.wind = v > WIND_FROM && countdown === 0 && run.phase === 'ride' ? 0.3 + 0.7 * clamp((v - WIND_FROM) / (SPEED_MAX - WIND_FROM), 0, 1) : 0;
  wind.visible = warmUp || (feel.wind > 0 && !calm.matches);
  wind.material.uniforms.uWind.value = feel.wind; wind.material.uniforms.uAspect.value = camera.aspect;
}

/* ---------- HUD ---------- */
const $ = id => document.getElementById(id);
const ZONE_COLORS = ['#ff5a1f', '#dfe4ff', '#2fd3c7', '#ffc53d', '#ea3b52'];
const PLACES = ['in the lava field', 'in the forest', 'in the ice cave', 'in the harbor village', 'on the ship deck'];
const RUN_METERS = ZONES.reduce((n, z) => n + z.length, 0), RUN_DROP = -baseY(RUN_END);
// The progress bar is the real side view of the run: every bend in it is a change of slope.
const lineX = d => 12 + 976 * clamp(metersRidden(d) / RUN_METERS, 0, 1), lineY = d => 22 - 96 * baseY(clamp(d, 0, RUN_END)) / RUN_DROP;
const linePath = (from, to) => Array.from({ length: 17 }, (_, i) => { const d = lerp(from, to, i / 16); return (i ? 'L' : 'M') + lineX(d).toFixed(1) + ' ' + lineY(d).toFixed(1); }).join('');
function drawLine(svg, id) {
  const whole = ZONES.map(z => linePath(z.start, z.end)), all = linePath(0, RUN_END);
  svg.innerHTML = `<defs><clipPath id="${id}-done"><rect class="done" x="0" y="-20" width="0" height="180"/></clipPath><clipPath id="${id}-snow"><rect class="snow" x="0" y="-20" width="0" height="180"/></clipPath></defs>
    <path class="bed" d="${whole.join('')}"/>
    <g class="ahead">${whole.map((p, i) => `<path d="${p}" stroke="${ZONE_COLORS[i]}"/>`).join('')}</g>
    <g class="ridden" clip-path="url(#${id}-done)">${whole.map((p, i) => `<path d="${p}" stroke="${ZONE_COLORS[i]}"/>`).join('')}</g>
    <g clip-path="url(#${id}-snow)"><path class="buried" d="${whole.join('')}"/></g>
    <circle class="snowhead" r="13"/><g class="me"><circle r="15"/><circle class="dot" r="8"/></g>`;
  const q = s => svg.querySelector(s), parts = { done: q('.done'), snow: q('.snow'), head: q('.snowhead'), me: q('.me') };
  return (d, chaser) => {
    const x = lineX(d), sx = chaser > 0 ? lineX(chaser) : 0;
    parts.done.setAttribute('width', x.toFixed(1)); parts.snow.setAttribute('width', sx.toFixed(1));
    parts.me.setAttribute('transform', `translate(${x.toFixed(1)} ${lineY(d).toFixed(1)})`);
    parts.head.style.display = chaser > 0 ? '' : 'none';
    if (chaser > 0) { parts.head.setAttribute('cx', sx.toFixed(1)); parts.head.setAttribute('cy', lineY(chaser).toFixed(1)); }
  };
}
const moveLine = drawLine($('line'), 'hud'), moveEndLine = drawLine($('end-line'), 'end'), moveRestLine = drawLine($('rest-line'), 'rest'), moveOfferLine = drawLine($('offer-line'), 'offer');
const written = new Map();
function write(el, text) { if (written.get(el) !== text) { written.set(el, text); el.textContent = text; } }
const number = n => Math.round(n).toLocaleString('en-US');
const pops = Array.from(document.querySelectorAll('.pop'), el => ({ el, points: el.firstChild, label: el.lastChild, turn: 0 }));
let popCount = 0;
function showPoints(points, label, double) {     // three popups take turns, the newest goes to the bottom
  const p = pops[popCount % pops.length];
  p.turn ^= 1;
  p.points.textContent = points ? '+' + points : '';
  p.label.textContent = double ? label + ', double' : label;
  p.el.style.order = ++popCount;
  p.el.className = (double ? 'pop double ' : 'pop ') + (p.turn ? 'a' : 'b');
}
const last_ = new Float64Array(16).fill(NaN);
const changed = (i, v) => last_[i] !== v && ((last_[i] = v), true);
const hud = { score: $('score-n'), tally: $('tally'), combo: $('combo'), comboN: $('combo-n'), comboLeft: $('combo-left'), speed: $('speed'), speedN: $('speed-n'), speedBar: $('speed-bar'), zone: $('zone'), chase: $('chase'),
  flash: $('flash'), hurt: $('hurt'), powder: $('powder'), keys: $('keys') };
function drawHud(dt) {
  const d = clamp(-figure.position.z, 0, RUN_END), a = avalanche, h = hud;
  feel.flash = Math.max(0, feel.flash - dt / 0.28); feel.hurt = Math.max(0, feel.hurt - dt / 0.6);
  if (changed(0, Math.round(lineX(d))) | changed(1, a.d > 0 ? Math.round(lineX(a.d)) : 0)) moveLine(d, a.d);
  if (changed(2, run.score)) { h.score.textContent = number(run.score); h.tally.classList.toggle('long', run.score > 99999); }
  const active = run.combo > 0 ? 1 : 0, left = Math.ceil(run.combo / COMBO_STEPS * 48);
  if (changed(3, active)) { h.comboN.textContent = active ? '×2' : '×1'; h.combo.classList.toggle('on', active === 1); }
  if (changed(4, left)) h.comboLeft.style.transform = `scaleX(${left / 48})`;
  const v = countdown > 0 ? 0 : rider.speed, whole = Math.round(v), bar = Math.round(clamp(v / SPEED_MAX, 0, 1) * 190);
  if (changed(5, whole)) h.speedN.textContent = whole;
  if (changed(6, bar)) h.speedBar.style.transform = `scaleX(${bar / 190})`;
  const windy = v > WIND_FROM ? 1 : 0;
  if (changed(7, windy)) h.speed.classList.toggle('windy', windy === 1);
  const zone = zoneMix(d), here = zone.t > 0.5 ? zone.bi : zone.ai;
  if (changed(8, here)) h.zone.textContent = ZONES[here].name;
  const close = run.phase === 'ride' && countdown === 0 && a.gap < 50 ? Math.max(0, Math.round(a.gap)) : -1;
  if (changed(9, close)) { h.chase.textContent = close >= 0 ? `Avalanche ${close} m behind` : ''; h.chase.classList.toggle('danger', close >= 0 && close < 25); }
  const flash = Math.round(feel.flash * feel.flash * (calm.matches ? 15 : 70)), hurt = Math.round(feel.hurt * 50);
  if (changed(10, flash)) h.flash.style.opacity = flash / 100;
  if (changed(11, hurt)) h.hurt.style.opacity = hurt / 50;
  const white = run.how === 'buried' ? clamp(run.ended / 0.7, 0, 1) : 0;
  const powder = countdown > 0 ? 0 : Math.round(Math.max(white, Math.pow(clamp(1 - a.gap / 28, 0, 1), 1.4) * 0.8) * 100);
  if (changed(12, powder)) h.powder.style.opacity = powder / 100;
  const help = countdown > 0 || metersRidden(d) < 110 ? 1 : 0;
  if (changed(13, help)) h.keys.style.opacity = help;
}

/* ---------- End of the run ---------- */
let best = load().best;                          // kept between visits
function endRun(how) {
  run.phase = 'ending'; run.how = how; run.ended = 0;
  clearInput(); if (phone.active) dropFingers();
  if (how === 'buried') { run.caught = { d: clamp(-rider.pos.z, 0, RUN_END), x: rider.pos.x }; feel.kick = 1; buzz(260); playSound('buried'); }
}
// Writes the score down and returns what to compare it with. The page may close while the run can still go on, so this can
// happen twice in a lap. Then the first answer counts. Another tab may have done better since.
function keepScore() {
  best = Math.max(best, load().best);
  const kept = run.day ? recordDaily(run.day, run.score) : { old: best, best: Math.max(best, run.score) };
  if (!run.day && run.score > best) save({ best: best = run.score });
  run.old ??= kept.old;
  return { ...kept, old: run.old };
}
const zoneAt = d => { const z = zoneMix(d); return z.t > 0.5 ? z.bi : z.ai; }, where = d => `${run.lap > 1 ? `in lap ${run.lap}, ` : ''}${PLACES[zoneAt(d)]}, ${number(metersRidden(d))}\u00a0m down`;
function showEnd() {
  const buried = run.how === 'buried', d = buried ? run.caught.d : RUN_END, lap = run.lap;
  run.phase = 'over'; settlePace(); stayAwake(false); runOver();
  const mine = keepScore();                      // the daily run has a best score of its own
  write($('again'), buried ? 'Try again' : 'Next lap'); $('over').hidden = buried;
  write($('end-hint'), buried ? 'Or press Space or R' : 'Space for the next lap, R to start over');
  const better = run.score > mine.old && run.score > 0;
  $('end').className = `scrolls ${buried ? 'buried' : 'safe'}${better ? ' record' : ''}`;
  write($('end-title'), buried ? 'Buried' : lap > 1 ? `Lap ${lap} done` : 'You made it');
  const daily = run.day ? `Daily run, ${dateOf(run.day)}. ` : '';
  write($('end-text'), buried ? `${daily}The avalanche caught you ${where(d)}.${daily || lap > 1 ? '' : ` ${phone.active ? 'Swipe down' : 'Tuck'} to pull away from it.`}`
    : `${daily || `All ${number(RUN_METERS)} m, down to the ship’s bridge. `}The next avalanche is faster, and more bombs fall.`);
  write($('end-score'), number(run.score)); $('end-score').style.setProperty('--signs', number(run.score).length);
  write($('end-best'), better ? run.day ? 'Best today' : 'New best' : `${run.day ? 'Today’s' : 'Your'} best is ${number(mine.best)}`);
  $('end-streak').hidden = !run.day; if (run.day) { write($('end-streak-n'), inARow(mine.streak)); $('end-streak').setAttribute('aria-label', `${inARow(mine.streak)} in a row`); }
  write($('end-speed'), run.fastest.toFixed(0) + ' m/s'); write($('end-near'), String(run.nearMisses)); write($('end-tricks'), String(run.tricks)); write($('end-hits'), String(run.hits));
  showMissions(); showCoins();
  $('end').hidden = false; $('hud').classList.add('away'); fitEnd();
  const { score } = run, snow = buried ? d : avalanche.d;
  countUp(t => { write($('end-score'), number(score * t)); moveEndLine(d * t, snow * t); });
  if (!document.body.classList.contains('touch')) $('again').focus({ preventScroll: true });
}
// Where a notch or a small window leaves too little room, the drawing of the slope goes, before anything has to scroll.
function fitEnd() { const e = $('end'); if (e.hidden) return; e.classList.remove('tight'); e.classList.toggle('tight', e.scrollHeight > e.clientHeight + 1); }
addEventListener('resize', fitEnd);
const goAgain = () => between(() => { if (run.how === 'finished') reset(0, run.lap + 1); else reset(); }), startOver = () => between(() => reset());
$('again').addEventListener('click', goAgain);
$('over').addEventListener('click', startOver);

/* ---------- Start screen ---------- */
// Behind the title is the real game: the rider waits at the crater, above the bay.
const MENU_AT = 14;
function showMenu() {
  run.daily = false;
  reset(MENU_AT);
  run.phase = 'menu'; stayAwake(false);
  avalanche.d = avalanche.was = -1e4; avalanche.gap = 1e4;
  rider.vel.set(0, 0, 0); rider.speed = 0;
  closeLocker(false); drawDoor(); drawDaily(); drawMissions();
  $('start').hidden = false; $('hud').classList.add('away');
  placeRider(); menuCamera();
  record(before); record(after);
  if (!document.body.classList.contains('touch')) $('play').focus({ preventScroll: true });
}
const menuLook = new THREE.Vector3();
// On a tall screen the rider stands in the middle of what the title and the missions leave free.
let standsAt = 0;                                // pixels below the middle of the screen
function placeRider() { if (!$('start').hidden) standsAt = ($('mast').getBoundingClientRect().bottom + $('start-missions').getBoundingClientRect().top - innerHeight) / 2; }
addEventListener('resize', placeRider);
function menuCamera() {
  const sway = calm.matches ? 0 : Math.sin(clock * 0.16), tall = clamp(1.5 - innerWidth / innerHeight, 0, 1);
  // The rider stands right of the middle on a wide screen, and in the middle on a tall one.
  view.pos.set(rider.pos.x - 1.9 + 1.7 * tall + sway * 0.5, rider.pos.y + 2.0 + 0.9 * tall, rider.pos.z + 4.6 + 1.5 * tall);
  view.fov = 58 + 6 * tall;
  menuLook.set(rider.pos.x - 4.6 + 3.4 * tall + sway * 0.9, rider.pos.y - 0.35 - 1.0 * tall, rider.pos.z - 9);
  if (innerHeight > innerWidth) {
    const down = Math.atan2(view.pos.y - rider.pos.y - 0.9, view.pos.z - rider.pos.z) - Math.atan(standsAt * 2 / innerHeight * Math.tan(view.fov / DEG / 2));
    menuLook.y = view.pos.y - Math.tan(down) * (view.pos.z - menuLook.z);
  }
  view.look.copy(menuLook);
}
const curtain = $('curtain');
let leaving = false;
function leave(next) {                           // the jump to the start of a run happens behind a short fade
  if (leaving) return;
  leaving = true;
  curtain.classList.add('on');
  setTimeout(() => {
    next(); leaving = false;
    requestAnimationFrame(() => requestAnimationFrame(() => curtain.classList.remove('on')));
  }, calm.matches ? 0 : 260);
}
function play(daily = false) {
  startSound(); window.focus();                  // in a frame, the keys belong to the page around it until then
  if (run.phase !== 'menu' || leaving) return;
  run.daily = daily;
  if (phone.active) playOnPhone(); else leave(() => reset());
}
$('play').addEventListener('click', () => play());
$('daily').addEventListener('click', () => play(true));
function toMenu() { settlePace(); leave(() => { closeLesson(); showMenu(); }); }
for (const b of document.querySelectorAll('.to-menu')) b.addEventListener('click', () => { if (run.phase === 'over') between(toMenu); else toMenu(); });
// One step back, for Android's back button. False on the start screen: from there it leaves the game.
function back() {
  if (!document.body.classList.contains('ready')) return false;      // still loading
  if (leaving || ads.showing) return true;
  if (!$('settings').hidden) closeSettings();
  else if (locker.open) closeLocker();
  else if (revive.open) endOffer();
  else if (phone.paused) goOn();
  else if (run.phase === 'ride') pauseRun();
  else if (run.phase === 'over') toMenu();
  else return run.phase !== 'menu';
  return true;
}
useBack(back);
if (__TARGET__ === 'android') import('./app.js').then(m => m.startApp({ pause: pauseRun, resting: () => document.body.classList.contains('ready') && !leaving && (run.phase === 'menu' || run.phase === 'over') }));


// The practice ride of the tutorial: already moving, with nothing that can go wrong.
function startPractice() {
  reset(34);
  run.practice = true;
  avalanche.d = avalanche.was = -1e4; avalanche.gap = 1e4;
}
usePhone({
  rider, run, input, reset, leave, dropJump, leaving: () => leaving, settle: settlePace, practice: startPractice, waiting: () => countdown,
  whereNow: () => { const zone = zoneMix(-rider.pos.z); return `${run.day ? 'Daily run, ' : ''}${run.lap > 1 ? `${run.day ? 'lap' : 'Lap'} ${run.lap}, ` : ''}${(zone.t > 0.5 ? zone.b : zone.a).name}, ${number(run.score)} points`; },
  restLine: () => { moveRestLine(clamp(-rider.pos.z, 0, RUN_END), avalanche.d); restMissions(run.practice); },
});
useCoins({ rider, run, bombs, normal, emit, any, get share() { return thrown(); }, markAt: FLIGHT - WARNING, clock: () => clock });
useMissions({ rider, run, avalanche, buzz });
useDaily();
// Meters are measured along the slope, d is not. This is the d that lies so many meters behind.
const behind = (d, meters) => { let back = meters; for (let i = 0; i < 5; i++) back *= meters / (metersRidden(d) - metersRidden(d - back)); return d - back; };
useRevive({ run, zoneAt, where, behind, keepScore, showEnd, digOut, leave, leaving: () => leaving, restart: () => reset(), line: (d, chaser) => moveOfferLine(d, chaser) });

/* ---------- World: everything that follows the rider's position ---------- */
let worldTime = 0;
function updateWorld(now) {
  const passed = clamp(now - worldTime, 0, 0.1), d = -figure.position.z, u = dust.material.uniforms;
  worldTime = now;
  mixLook(d);
  // Inside the cave no sky shows, so that is where it swings round to match the harbor's horizon.
  const cave = ZONES[2], inCave = d > cave.start + 40 && d < FADES[2][1];
  const tilt = (inCave ? cave.tilt + (ZONES[3].tilt - cave.tilt) * clamp((d - cave.start - 40) / 120, 0, 1) : blend('tilt')) / DEG;
  updateLight(d, tilt, now);
  updateSky(d, tilt, warmUp);
  updateFire(d, now);
  updateLamps();
  fill.value = 0.10 + 0.085 * lookNow.sun;
  u.uColor.value.copy(lookNow.dust).multiplyScalar(lookNow.dustGlow);
  u.uSize.value = lookNow.dustSize; u.uOpacity.value = lookNow.dustAlpha;
  u.uShift.value.y += lookNow.dustUp * passed; u.uShift.value.x += 0.5 * passed;
  u.uPixels.value = renderer.domElement.height / 2;
  spray.mesh.material.uniforms.uBright.value = 0.30 + 0.16 * lookNow.sun;       // snow in the dark gorge is not white
  showTrees(d);
  for (const p of placed) p.object.visible = warmUp || (d > p.from - p.ahead && d < p.to + 14);
}

/* ---------- Camera ---------- */
// Smoothing is applied to the offset from the rider, not to the camera position. Smoothing the
// position would let the camera fall another 7 m behind at top speed.
const view = {
  offset: new THREE.Vector3(), aim: new THREE.Vector3(), air: 0, fov: FOV_MIN,
  pos: new THREE.Vector3(), look: new THREE.Vector3(),
};
useLocker({ rider, view, pose, terrain, ready: () => run.phase === 'menu' && !leaving });
const travel = new THREE.Vector3(), camGround = {};
const tallness = () => clamp((1 - camera.aspect) / 0.45, 0, 1);     // 0 on any screen that is wider than tall
function stepCamera(smooth) {
  // A tall phone screen is narrow. There the camera stands higher and further back, looks further ahead and
  // turns only half as far as the rider, so a mark on the track stays in the picture.
  const tall = tallness();
  travel.copy(rider.speed > 0.01 ? rider.vel : forward);
  travel.x *= 1 - 0.5 * tall;
  travel.y = ground.hx * travel.x + ground.hz * travel.z;   // direction of travel along the slope
  travel.normalize();
  view.offset.lerp(tmp.copy(travel).multiplyScalar(-CAM_BACK - 2 * tall).addScaledVector(normal, CAM_UP + 3.2 * tall), smooth);
  view.aim.lerp(tmp.copy(travel).multiplyScalar(9 + 6 * tall).addScaledVector(normal, 1 - tall), smooth);
  view.air += (rider.pos.y - ground.h - view.air) * smooth;
  const fast = clamp((rider.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN), 0, 1);
  view.fov += (FOV_MIN + (FOV_MAX - FOV_MIN) * fast - view.fov) * smooth;

  tmp.set(rider.pos.x, ground.h + view.air, rider.pos.z);
  tmp.addScaledVector(normal, -feel.dip);
  view.pos.copy(tmp).add(view.offset);
  view.look.copy(tmp).add(view.aim);
  view.pos.y = Math.max(view.pos.y, terrain(view.pos.x, view.pos.z, camGround).h + 1);
}

/* ---------- Fixed step loop ---------- */
// Physics always runs at 60 updates a second. Each frame is drawn between the last two updates,
// so motion stays smooth on any screen refresh rate.
const snapshot = () => ({
  pos: new THREE.Vector3(), quat: new THREE.Quaternion(), cam: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0, pose: newPose(),
});
const before = snapshot(), after = snapshot();
function record(s) {
  s.pos.copy(rider.pos); s.quat.copy(rider.quat); s.cam.copy(view.pos); s.look.copy(view.look); s.fov = view.fov;
  Object.assign(s.pose, pose);
}

// Where a zone starts once its 80 m fade is over.
const zoneEntry = n => n > 1 ? FADES[n - 2][1] + 4 : 0;
function reset(from = 0, lap = 1) {      // from the top there is a countdown; further down it starts moving at once. A later lap goes on with the score
  if (lap === 1) Object.assign(run, { score: 0, nearMisses: 0, tricks: 0, jumps: 0, doubles: 0, hits: 0, fastest: 0, day: run.daily ? today() : 0, revived: false, number: run.number + (from !== MENU_AT) });      // the start screen is no run
  Object.assign(run, { lap, practice: false, old: null });
  setCourse(run.day, lap);
  write($('lap'), lap > 1 ? `Lap ${lap}` : run.day ? 'Daily' : ''); $('lap').className = run.day ? 'daily' : '';
  putRider(from, CENTER, from > 0);
  resetCoins(lap > 1); resetMissions(lap > 1);
}
// Out of the snow again, where it caught you. Score, coins, missions and everything else of the run go on.
function digOut() {
  const { d, x } = run.caught;
  run.revived = true;
  resumeCourse(d);
  putRider(d, x, false);
  avalanche.d = avalanche.was = behind(d, HEAD_START); avalanche.gap = HEAD_START;
}
function putRider(from, x, moving) {             // on the track at a standstill with a countdown, or already moving. Nothing is left over from before
  clearPause(); closeOffer();
  Object.assign(rider, { yaw: 0, steer: 0, grip: GRIP, slip: 0, grounded: true, drifting: false, airTime: 0, liftOffs: 0,
    crouch: 0, spinNext: false, spinStep: -1, spinAngle: 0, impact: 0, leftGround: false, slowest: moving ? SPEED_MIN : 0 });
  countdown = moving ? 0 : 3 * COUNT_STEP; going = 0; countText.textContent = '';      // empty, so a restart during 3 beeps again
  Object.assign(rider, { spun: false, spoiled: false, safe: 0, hurt: 0 });
  Object.assign(run, { phase: 'ride', combo: 0, ended: 0, how: '' });
  Object.assign(feel, { slow: 0, ease: 0, flash: 0, hurt: 0, kick: 0, dip: 0, dipSpeed: 0 });
  Object.assign(avalanche, { d: from - HEAD_START, was: from - HEAD_START, gap: HEAD_START, speed: SPEED_MIN });
  for (const b of bombs) b.state = 'idle';
  $('end').hidden = true; $('start').hidden = true; $('hud').classList.remove('away');
  for (const p of pops) p.el.className = 'pop';
  rider.pos.set(x, 0, -from);
  readGround();
  rider.pos.y = ground.h;
  rider.vel.copy(forward).multiplyScalar(rider.slowest);
  if (moving) limitSpeed(); else rider.speed = 0;
  basis.makeBasis(side, normal, tmp.copy(forward).negate());
  rider.quat.setFromRotationMatrix(basis);
  input.jumpAsked = input.jumpHeld = false; input.spin = 0; if (phone.active) { dropFingers(); stayAwake(run.phase === 'ride'); }
  Object.assign(pose, newPose()); poseSpeed.lean = poseSpeed.bend = 0;
  spray.life.fill(0); spray.owed = 0; trails.on.fill(0); trails.last.copy(rider.pos);
  for (let i = 0; i < TRAIL_POINTS; i++) trailPoint(rider.pos, forward, 0.62, trails.at, i * 6);    // no leftovers from the last run
  view.air = 0;
  stepCamera(1);
  chunks.update(rider.pos.x, rider.pos.z, true);
  record(before); record(after);
}

const look = new THREE.Vector3(), shadowGround = {};
let clock = 0;                                  // game time in seconds, so slow motion slows everything
function draw(mix, dt = 0) {
  figure.position.lerpVectors(before.pos, after.pos, mix);
  figure.quaternion.copy(before.quat).slerp(after.quat, mix);
  for (const k in shown) shown[k] = before.pose[k] + (after.pose[k] - before.pose[k]) * mix;
  poseFigure(shown);
  camera.position.lerpVectors(before.cam, after.cam, mix);
  camera.lookAt(look.lerpVectors(before.look, after.look, mix));
  camera.fov = before.fov + (after.fov - before.fov) * mix + (run.phase === 'menu' ? 0 : 4 * tallness());
  camera.updateProjectionMatrix();

  const at = figure.position;
  trails.mesh.visible = run.phase !== 'menu';
  drawTrails(at);
  terrain(at.x, at.z, shadowGround);
  const snow = drawnY(at.x, at.z), high = Math.max(0, at.y - shadowGround.h);
  tmp.set(-shadowGround.hx, 1, -shadowGround.hz).normalize();
  at.y += snow - shadowGround.h;
  // Both spots follow the slope under the board, and get wider and fainter as it climbs.
  for (const s of spots) {
    const grow = 1 + high * 0.45;
    s.position.set(at.x, snow, at.z).addScaledVector(tmp, 0.03);
    s.quaternion.copy(figure.quaternion).multiply(spinner.quaternion);
    s.scale.set(s.userData.size[0] * grow, 1, s.userData.size[1] * grow);
  }
  shadow.material.opacity = 0.78 / (1 + high * 0.35);
  underglow.material.opacity = 0.07 / (1 + high * 0.45);
  drawSpray(mix);
  drawCountdown(mix);
  drawBombs(mix);
  drawCoins(at, warmUp);
  stepLooks(clock);
  drawAvalanche(mix, clock);
  drawWind();
  drawHud(dt);
  shakeCamera(clock, dt);
  updateWorld(clock);
  drawMirror(warmUp || (-figure.position.z > DECK_START - 200));
  render(clock);
}

const readout = document.getElementById('readout'), cells = {};
readout.hidden = !asked.has('debug');
for (const name of ['Zone', 'Frames/s', 'Speed', 'Slope', 'Steering', 'Board', 'Chunks ahead', 'Distance']) {
  const label = document.createElement('span'), value = document.createElement('span');
  label.textContent = name;
  readout.append(label, value);
  cells[name] = value;
}
function rowsAhead() {
  let n = 0;
  const row = Math.floor(-rider.pos.z / CHUNK);
  while (n < ROWS_AHEAD && chunks.has(row + n + 1, chunks.col)) n++;
  return n;
}
function updateReadout(fps) {
  zoneMix(-rider.pos.z);
  cells['Zone'].textContent = (mix.t > 0.5 ? mix.b : mix.a).name;
  cells['Frames/s'].textContent = fps.toFixed(0);
  cells['Speed'].textContent = rider.speed.toFixed(1) + ' m/s';
  cells['Slope'].textContent = rider.slope.toFixed(1) + '°';
  cells['Steering'].textContent = rider.steer.toFixed(2);
  cells['Board'].textContent = countdown > 0 ? 'ready' : rider.spinStep >= 0 ? 'spin' : !rider.grounded ? 'air' : rider.drifting ? 'drift' : 'carve';
  cells['Chunks ahead'].textContent = rowsAhead();
  cells['Distance'].textContent = Math.round(metersRidden(-rider.pos.z)) + ' m';
}

const stats = { steps: 0, workMs: 0 };
let last = 0, owed = 0, frames = 0, readoutAt = 0, stillAt = 0;
// One update of the whole game: 1/60 s.
function tick() {
  if (run.phase === 'menu') { stepFigure(); stepFeel(); menuCamera(); stepLocker(); return; }
  if (phone.active) stepPhone(countdown);
  if (countdown > 0) { if (--countdown === 0) going = GO_TIME; }
  else {
    stepRider();
    if (run.phase === 'ending' && run.how === 'buried') rider.vel.multiplyScalar(0.96);
    stepBombs();
    stepCoins();
    stepAvalanche();
    stepMissions();
    if (going > 0) going--;
    if (run.combo > 0) run.combo--;
    run.fastest = Math.max(run.fastest, rider.speed);
    if (run.phase === 'ride' && -rider.pos.z > RUN_END) { if (run.practice) leave(startPractice); else endRun('finished'); }
  }
  stepFigure();
  stepSpray();
  stepTrails();
  stepFeel();
  stepCamera(CAM_SMOOTH);
}
// What the wind, the board, the avalanche and the music sound like right now.
const ride = {};
function listen(now) {
  const r = rider, zone = zoneMix(-r.pos.z);
  ride.on = run.phase === 'ride' && !phone.paused && phone.back <= 0; ride.buried = run.phase === 'ending' && run.how === 'buried';
  ride.speed = countdown > 0 ? 0 : r.speed; ride.air = !r.grounded; ride.zone = zone.t > 0.5 ? zone.bi : zone.ai; ride.gap = avalanche.gap;
  ride.edge = Math.min(Math.abs(pose.lean) / LEAN_MAX, 1); ride.skid = Math.min(Math.abs(r.slip) / 8, 1); ride.brake = input.brake && r.speed > SPEED_MIN + 0.5; ride.slow = feel.slow > 0;
  ride.mode = phone.paused || phone.back > 0 || ads.showing ? 'off' : ride.buried ? 'under' : run.phase !== 'ride' ? 'calm' : countdown > 0 ? 'wait' : 'ride';
  hear(now, ride); stepMusic(ride);
}
function frame(now) {
  requestAnimationFrame(frame);
  const start = performance.now();
  const real = Math.min((now - last) / 1000, 0.1);   // after a long pause, carry on instead of catching up
  const share = framePhone(real);
  listen(now);
  if (phone.paused || ads.showing) {             // a still picture, drawn again now and then in case the browser dropped it
    last = now;
    if (now - stillAt > 400) { stillAt = now; draw(owed / STEP, 0); }
    return;
  }
  let passed = share && gameTime(real) * share;
  if (run.phase === 'ride' && countdown === 0 && share) watchPace(now - last);
  if (run.phase === 'ending' || run.phase === 'offer' || run.phase === 'over') {
    run.ended += real;
    // Reaching the bridge: time slows to a stop behind the results. Buried: the snow rolls over first.
    if (run.how === 'finished') passed *= Math.pow(clamp(1 - run.ended / 1.3, 0, 1), 2);
    else if (run.ended > 1.6) passed = 0;
    if (run.phase === 'ending' && run.ended > 0.95) { if (run.how === 'buried' && offerRevive()) { run.phase = 'offer'; settlePace(); stayAwake(false); } else showEnd(); }
  }
  clock += run.phase === 'ride' || run.phase === 'menu' ? passed : Math.max(passed, real * 0.3);
  owed += passed;
  last = now;
  while (owed >= STEP) {
    record(before);
    tick();
    record(after);
    owed -= STEP;
    stats.steps++;
  }
  chunks.update(rider.pos.x, rider.pos.z, false);
  draw(owed / STEP, real);
  frames++;
  if (now - readoutAt >= 250) {
    updateReadout(frames * 1000 / (now - readoutAt));
    frames = 0; readoutAt = now;
  }
  stats.workMs = performance.now() - start;
}

// Draw every zone once before the clock starts, so nothing has to compile or upload mid-run.
// The first picture also takes in what lies outside the view, which on a narrow phone is a lot.
const culled = [];
scene.traverse(o => { if (o.frustumCulled) culled.push(o); });
for (let n = 5; n >= 1; n--) {
  for (const o of culled) o.frustumCulled = n < 5;
  reset(zoneEntry(n)); warmUp = true;
  draw(1); render(clock);                        // with the deck's mirror and without: shadows need their own shaders for each
  warmUp = false;
  window.showLoading(0.90 + 0.02 * (6 - n));
  await new Promise(done => setTimeout(done, 20));       // lets the loading screen draw in between
}
const askedZone = parseInt(asked.get('zone'), 10);
$('slope').innerHTML = ZONES.map((z, i) => `<i style="flex:${z.length};background:${ZONE_COLORS[i]}"></i>`).join('');
if (askedZone >= 1 && askedZone <= 5) reset(zoneEntry(askedZone)); else showMenu();
if ((__TARGET__ === 'web' || __TEST__) && asked.has('test')) {                         // ?test lets the test scripts reach into the game
  const values = { graphics, setGraphics, ads, useProvider, revive, offerRevive, digOut, behind, putRider, THREE, rider, chunks, view, stats, terrain, input, reset, renderer, scene, camera, figure, leaner, spinner, pose, shown, ground, run, feel, bombs, coins, missions, stepMissions, bankMissions, course, setCourse, goAgain, drawDaily, today, avalanche, spray, trails, forest, trees, placed, phone, lesson, locker, suitPaint, boardPaint, glow, motion, sound, music, stepMusic, hear, playSound, pauseRun, leave, startPractice, stepPhone,
    post, look: lookNow, tick, draw, frame, throwBomb, hitRider, nearMiss, endRun, showEnd, showMenu, play, zoneEntry, zoneMix, baseY, landY, drawnY, gradeAt, metersRidden, record, before, after, chunkAt: chunks,
    ZONES, FADES, RUN_END, CENTER, STEP, DECK_START, SPEED_MAX, LEAN_MAX, BOARD_HALF, BOARD_EDGE, FLIGHT, WARNING, BOMB_RADIUS, MENU_AT, stepBombs, stepAvalanche, stepRider, readGround, clearInput, topSpeedAt, cruiseAt, gameTime, updateWorld, $, CHUNK, bonesByName, scoreLanding, addScore, drawHud, poseFigure, groundMaterial, stepCamera };
  Object.assign(window, values); window.game = values;
  for (const [k, get, set] of [['countdown', () => countdown, v => countdown = v], ['going', () => going, v => going = v], ['nextBomb', () => course.wait, v => course.wait = v], ['best', () => best, v => best = v], ['clock', () => clock, v => clock = v], ['owed', () => owed, v => owed = v], ['last', () => last, v => last = v]])
    Object.defineProperty(window, k, { get, set, configurable: true });
}
document.body.classList.add('ready');
requestAnimationFrame(now => { last = readoutAt = now; frame(now); });
