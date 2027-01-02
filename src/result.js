// When the result opens, the score counts up while the line is drawn from the crater to where the run ended.
import { clamp } from './core.js';
const WAIT = 150, LONG = 900;                    // milliseconds
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let latest = 0;
export function countUp(draw) {                  // draw gets 0 to 1. It is called with exactly 1 at the end
  const mine = ++latest, from = performance.now() + WAIT;
  if (calm.matches) return draw(1);
  draw(0);
  requestAnimationFrame(function step(now) {
    if (mine !== latest) return;                 // the next result is already counting
    const t = clamp((now - from) / LONG, 0, 1);
    draw(1 - (1 - t) ** 3);
    if (t < 1) requestAnimationFrame(step);
  });
}
