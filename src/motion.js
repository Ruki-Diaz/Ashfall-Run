// Reads how the phone is tilted. It follows gravity instead of the raw angles, so it works the same
// held flat, upright, sideways or lying on a sofa.
import { DEG, clamp } from './core.js';

// Inside a frame, the page around the game decides what it may use. Asking for something it keeps back only logs errors.
export const framed = window.self !== window.top;
export function allowed(feature) {
  const rules = document.permissionsPolicy || document.featurePolicy;      // not in every browser: then only trying tells
  try { return !rules || rules.allowsFeature(feature); } catch { return true; }
}
export const sensors = () => allowed('accelerometer') && allowed('gyroscope');

const DEAD = 2, FULL = 20;                       // degrees: no steering below the first, full steering at the second
export const motion = { state: 'unknown', angle: 0, steer: 0, sense: 1, seen: false, fresh: false };   // state: unknown, on, denied, missing, framed. fresh: something came in since the last look
const up = { x: 0, y: 0.7, z: 0.7 }, rest = { ...up }, level = { ...up }, toRight = { x: -1, y: 0, z: 0 };

function read(e) {
  if (e.beta === null || e.gamma === null) return;                        // a computer without a sensor sends one empty reading
  const b = e.beta / DEG, g = e.gamma / DEG, turned = (screen.orientation ? screen.orientation.angle : window.orientation || 0) / DEG;
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), c = Math.cos(turned), s = Math.sin(turned);
  up.x = x * c - y * s; up.y = x * s + y * c; up.z = Math.cos(b) * Math.cos(g);      // which way is up, seen from the screen
  motion.fresh = true;
  if (!motion.seen) { motion.seen = true; Object.assign(rest, up); calibrate(); }
}

// From now on, the way the phone is held is "straight ahead".
export function calibrate() {
  const size = Math.hypot(rest.x, rest.y, rest.z) || 1;
  level.x = rest.x / size; level.y = rest.y / size; level.z = rest.z / size;
  let x = level.x * level.x - 1, y = level.x * level.y, z = level.x * level.z, long = Math.hypot(x, y, z);
  if (long < 0.35) { x = -level.y; y = level.x; z = 0; long = Math.hypot(x, y); }     // on its side: turn it like a wheel
  toRight.x = x / long; toRight.y = y / long; toRight.z = z / long;
  motion.angle = motion.steer = 0;
}

export function stepMotion() {                   // 60 times a second
  rest.x += (up.x - rest.x) * 0.1; rest.y += (up.y - rest.y) * 0.1; rest.z += (up.z - rest.z) * 0.1;
  const now = Math.asin(clamp(up.x * toRight.x + up.y * toRight.y + up.z * toRight.z, -1, 1)) * DEG, off = now - motion.angle;
  motion.angle += off * clamp(0.14 + Math.abs(off) * 0.03, 0.14, 0.5);    // calm for a shaky hand, quick for a real move
  motion.steer = Math.sign(motion.angle) * clamp((Math.abs(motion.angle) - DEAD) / (FULL / motion.sense - DEAD), 0, 1);
}

const needsAsking = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';
const listen = () => addEventListener('deviceorientation', read);
// Call this inside a tap: an iPhone only asks for motion access as the answer to one.
export async function startMotion() {
  if (motion.state === 'on') return 'on';
  if (framed && !sensors()) return motion.state = 'framed';
  if (!window.DeviceOrientationEvent || !isSecureContext) return motion.state = 'missing';
  let answer = 'granted';
  try { if (needsAsking()) answer = await DeviceOrientationEvent.requestPermission(); } catch { answer = 'denied'; }
  if (answer !== 'granted') return motion.state = framed ? 'framed' : 'denied';
  listen();
  for (let i = 0; i < 16 && !motion.seen; i++) await new Promise(done => setTimeout(done, 50));
  return motion.state = motion.seen ? 'on' : framed ? 'framed' : 'missing';
}
// It was on, but nothing comes in any more. The next start asks again.
export function loseMotion() { motion.seen = false; motion.state = framed ? 'framed' : 'missing'; }
export const listenEarly = () => { if (window.DeviceOrientationEvent && isSecureContext && !needsAsking() && sensors()) listen(); };   // other phones need no permission
