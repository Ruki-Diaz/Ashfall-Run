// What the rider can wear and ride: colors and patterns only, painted by the shaders in figure.js.
// `id` is what gets saved, so it must never change; the name may.
// Colors are linear light, the same numbers the shaders work with. `tile` is the small picture in the Locker.
import * as THREE from 'three';

const ZONES5 = '#ff5a1f 0 20%, #dfe4ff 0 40%, #2fd3c7 0 60%, #ffc53d 0 80%, #ea3b52 0';
// pattern: 0 plain, 1 two tones, 2 warning stripes, 3 camouflage, 4 five bands, 5 glowing cracks.
export const SUITS = [
  { id: 'ember', name: 'Ember', price: 0, pattern: 0, a: [.80, .098, .012], b: [0, 0, 0], c: [0, 0, 0], helmet: [.78, .78, .80], stripe: [.85, .10, .012], accent: [1, .1022, .0052],
    tile: 'linear-gradient(100deg, #e8570f 62%, #f3f3f5 0 80%, #e8570f 0)' },
  { id: 'glacier', name: 'Glacier', price: 300, pattern: 1, a: [.012, .245, .290], b: [.62, .72, .76], c: [.010, .045, .070], helmet: [.016, .290, .330], stripe: [.74, .82, .86], accent: [.03, .62, .58],
    tile: 'linear-gradient(170deg, #d3dee2 46%, #17323d 0 54%, #1e8791 0)' },
  { id: 'harbor', name: 'Harbor', price: 600, pattern: 2, a: [.016, .034, .115], b: [.90, .47, .018], c: [.012, .012, .018], helmet: [.90, .47, .018], stripe: [.016, .034, .115], accent: [.95, .50, .02],
    tile: 'linear-gradient(#22335f 0 34%, transparent 0 72%, #22335f 0), repeating-linear-gradient(115deg, #f4b41c 0 7px, #1a1b24 0 14px)' },
  { id: 'ghostwood', name: 'Ghostwood', price: 1000, pattern: 3, a: [.050, .038, .090], b: [.200, .165, .290], c: [.560, .560, .650], helmet: [.560, .560, .650], stripe: [.050, .038, .090], accent: [.45, .40, .70],
    tile: 'radial-gradient(ellipse 34% 20% at 26% 24%, #aeaebd 96%, transparent), radial-gradient(ellipse 30% 16% at 78% 62%, #aeaebd 96%, transparent), radial-gradient(ellipse 52% 22% at 66% 30%, #6b637d 96%, transparent), radial-gradient(ellipse 46% 24% at 24% 72%, #6b637d 96%, transparent), #332c46' },
  { id: 'afterglow', name: 'Afterglow', price: 1500, pattern: 4, a: [.74, .69, .62], b: [.060, .022, .090], c: [0, 0, 0], helmet: [.78, .73, .66], stripe: [.060, .022, .090], accent: [1, .30, .02],
    tile: `linear-gradient(#dfd9cf 0 26%, transparent 0 74%, #43264f 0), linear-gradient(180deg, transparent 26%, #ff5a1f 0 35.6%, #dfe4ff 0 45.2%, #2fd3c7 0 54.8%, #ffc53d 0 64.4%, #ea3b52 0 74%, transparent 0)` },
  { id: 'magma', name: 'Magma', price: 2500, pattern: 5, a: [.030, .021, .025], b: [.060, .030, .028], c: [1, .185, .016], helmet: [.030, .021, .025], stripe: [.022, .016, .020], accent: [1, .1022, .0052],
    tile: 'linear-gradient(118deg, transparent 30%, #ffb35a 0 33%, #ff5a1f 0 36%, transparent 0 63%, #ff7a2a 0 66%, transparent 0), linear-gradient(38deg, transparent 42%, #ff5a1f 0 45%, #ffc27a 0 47%, transparent 0), linear-gradient(80deg, transparent 72%, #ff6a1f 0 75%, transparent 0), #241a1f' },
];
// pattern: 0 three lanes, 1 ice veins, 2 warning stripes, 3 a sunset, 4 five bands. glow is the light from the base, hot and cool the two ends of the lines it leaves.
const C = hex => new THREE.Color(hex).toArray();
export const BOARDS = [
  { id: 'cinder', name: 'Cinder', price: 0, pattern: 0, a: C(0x1b1924), b: C(0x2b2836), c: C(0xff5a10), glow: [3.4, .62, .05], under: C(0xff4206), hot: [1.5, .30, .03], cool: [.30, .030, .012], accent: C(0xff5a10),
    tile: 'linear-gradient(90deg, #1b1924 0 22%, #2b2836 0 40%, #ff5a10 0 60%, #2b2836 0 78%, #1b1924 0)' },
  { id: 'frost', name: 'Frost', price: 400, pattern: 1, a: [.66, .76, .82], b: [.36, .54, .62], c: [.010, .330, .380], glow: [.08, 2.0, 2.5], under: [.02, .55, .75], hot: [.10, .95, 1.25], cool: [.008, .085, .170], accent: [.02, .46, .50],
    tile: 'linear-gradient(64deg, transparent 30%, #1f97a3 0 35%, transparent 0 66%, #1f97a3 0 70%, transparent 0), linear-gradient(128deg, transparent 44%, #58b4bd 0 49%, transparent 0), #d3dfe6' },
  { id: 'buoy', name: 'Buoy', price: 800, pattern: 2, a: [.016, .016, .022], b: [.92, .50, .018], c: [.016, .016, .022], glow: [3.0, 1.75, .06], under: [1, .46, .01], hot: [1.35, .72, .03], cool: [.26, .090, .008], accent: [.92, .50, .018],
    tile: 'repeating-linear-gradient(125deg, #f7ba20 0 9px, #1a1b22 0 18px)' },
  { id: 'dusk', name: 'Dusk', price: 1400, pattern: 3, a: [.050, .022, .150], b: [.62, .070, .215], c: [1, .44, .13], glow: [2.7, .22, 1.55], under: [.90, .04, .42], hot: [1.30, .14, .72], cool: [.22, .012, .150], accent: [.80, .09, .30],
    tile: 'radial-gradient(circle at 50% 26%, #fff0d2 0 17%, transparent 18%), linear-gradient(#ffb064, #cf4a80 46%, #3f2a6e)' },
  { id: 'spectrum', name: 'Spectrum', price: 2200, pattern: 4, a: [.016, .016, .022], b: [.10, .10, .12], c: [1, 1, 1], glow: [3.4, .62, .05], under: [1, .06, .006], hot: [1.5, .30, .03], cool: [.30, .030, .012], accent: [.72, .72, .78], cycle: true,
    tile: `linear-gradient(168deg, ${ZONES5})` },
];

const v3 = () => ({ value: new THREE.Vector3() });
export const suitPaint = { uA: v3(), uB: v3(), uC: v3(), uHelmet: v3(), uStripe: v3(), uAccent: v3(), uPattern: { value: 0 } };
export const boardPaint = { uA: v3(), uB: v3(), uC: v3(), uAccent: v3(), uPattern: { value: 0 } };
export const glow = { base: new THREE.Color(), under: new THREE.Color(), hot: v3(), cool: v3() };      // shared by the base, the light on the snow and the lines behind it
let cycling = false;
export function wearSuit(i) {
  const s = SUITS[i] || SUITS[0], u = suitPaint;
  u.uA.value.fromArray(s.a); u.uB.value.fromArray(s.b); u.uC.value.fromArray(s.c); u.uHelmet.value.fromArray(s.helmet); u.uStripe.value.fromArray(s.stripe); u.uAccent.value.fromArray(s.accent); u.uPattern.value = s.pattern;
}
function light(b) { glow.base.fromArray(b.glow); glow.under.fromArray(b.under); glow.hot.value.fromArray(b.hot); glow.cool.value.fromArray(b.cool); }
export function rideBoard(i) {
  const b = BOARDS[i] || BOARDS[0], u = boardPaint;
  u.uA.value.fromArray(b.a); u.uB.value.fromArray(b.b); u.uC.value.fromArray(b.c); u.uAccent.value.fromArray(b.accent); u.uPattern.value = b.pattern;
  light(b); cycling = !!b.cycle;
}
// The last board glides through the five colors of the run, 2.5 s each.
const FIVE = [[1, .17, .012], [.50, .58, 1], [.03, .78, .68], [1, .50, .02], [1, .045, .12]].map(c => new THREE.Vector3(...c)), now5 = new THREE.Vector3();
export function stepLooks(now) {
  if (!cycling) return;
  const at = now / 2.5 % 5, i = Math.floor(at), t = Math.min((at - i) * 2.2, 1);
  now5.copy(FIVE[(i + 4) % 5]).lerp(FIVE[i], t * t * (3 - 2 * t));
  glow.base.setRGB(now5.x * 3, now5.y * 3, now5.z * 3); glow.under.setRGB(now5.x, now5.y * .5, now5.z * .6);
  glow.hot.value.copy(now5).multiplyScalar(1.35); glow.cool.value.copy(now5).multiplyScalar(.2);
}
wearSuit(0); rideBoard(0);
