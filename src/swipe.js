// Follows fingers on the picture. A swipe counts as soon as the finger has moved 30 pixels, without
// waiting for it to lift, and one touch can hold several swipes: up, then sideways for a spin.
const REACH = 30;                                // pixels
const STILL = 150, SAME = 350;                   // milliseconds: a finger at rest starts afresh, and a long stroke one way is one swipe
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const fingers = Array.from({ length: 4 }, () => ({ id: -1, x: 0, y: 0, fromX: 0, fromY: 0, midX: 0, midY: 0, midAt: 0, way: '', far: 0, alongAt: 0, movedAt: 0, first: false, zero: 0 }));
const find = id => fingers.find(f => f.id === id);
const plant = (f, t) => { f.fromX = f.midX = f.x; f.fromY = f.midY = f.y; f.midAt = t; };

function swipeOf(f, t, upright, patience) {
  if (t - f.movedAt > STILL) f.way = '';
  f.movedAt = t;
  if (t - f.midAt > patience) { f.fromX = f.midX; f.fromY = f.midY; f.midX = f.x; f.midY = f.y; f.midAt = t; }
  const dx = f.x - f.fromX, dy = f.y - f.fromY, far = Math.hypot(dx, dy), across = Math.abs(dx) * upright > Math.abs(dy);
  const way = across ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  if (f.way === way && t - f.alongAt < SAME) { f.far += far; f.alongAt = t; plant(f, t); return ''; }      // a corner counts from here
  // A thumb sliding back to where it came from is no swipe. It has to go past that point.
  if (far < REACH + (way === OPPOSITE[f.way] ? f.far : 0)) return '';
  f.way = way; f.far = far; f.alongAt = t; plant(f, t);
  return way;
}

// `upright` above 1 asks for a clearer up or down, for when sideways movement already steers. Movement
// slower than 30 pixels in `patience` milliseconds is a resting thumb, not a swipe.
export function watchFingers(element, { start, move, end, swipe, upright, patience }) {
  element.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const f = find(-1);
    if (!f) return;
    Object.assign(f, { id: e.pointerId, x: e.clientX, y: e.clientY, way: '', movedAt: e.timeStamp, first: !fingers.some(o => o.first && o.id >= 0) });
    plant(f, e.timeStamp);
    start(f);
  });
  addEventListener('pointermove', e => {
    const f = find(e.pointerId);
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    const way = swipeOf(f, e.timeStamp, upright(), patience());
    if (way) swipe(way, f);
    move(f);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
    const f = find(e.pointerId);
    if (f) { end(f); f.id = -1; f.first = false; }
  });
}
export function forgetFingers() { for (const f of fingers) { f.id = -1; f.first = false; } }
