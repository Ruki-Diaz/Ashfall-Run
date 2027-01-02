// After "Buried": once per run you can dig yourself out and ride on from the same place, for coins or, where there are
// ads, for watching one. The run only ends, and its score only counts, when this screen is left without that.
import { clamp } from './core.js';
import { available, rewarded } from './ads.js';
import { bank, spend } from './coins.js';
import { shortcut } from './keys.js';
import { play as playSound, startSound } from './sound.js';

export const PRICE = 200, BACK = 110;            // coins, and meters to the avalanche when you ride on
const $ = id => document.getElementById(id), number = n => Math.round(n).toLocaleString('en-US'), calm = matchMedia('(prefers-reduced-motion: reduce)');
export const revive = { open: false, last: -9 };      // last: the number of the run it was offered in
let game;                                        // run and a few functions, handed over by game.js

// Not in the lava field, not twice in a run, not in two runs in a row, and never without a way to take it.
export function offerRevive() {
  const { run } = game;
  if (run.revived || !(run.lap > 1 || game.zoneAt(run.caught.d) > 0) || run.number - revive.last < 2) return false;
  if (bank() < PRICE && !available()) return false;
  revive.open = true; revive.last = run.number;
  $('offer-text').textContent = `The avalanche caught you ${game.where(run.caught.d)}. Ride on from there, with the avalanche ${BACK} m back.`.replaceAll(' m ', '\u00a0m ');      // a number keeps its unit
  $('offer-note').textContent = '';
  draw();
  $('offer').hidden = false; $('hud').classList.add('away');
  $('offer').focus({ preventScroll: true });     // no button yet: whoever still holds Space must not pay or leave by accident
  pushBack();
  return true;
}
function draw() {
  const has = bank(), pays = has >= PRICE, ad = available();
  $('go-on').hidden = !pays; if ($('go-ad')) $('go-ad').hidden = !ad;      // the package for CrazyGames has no such button
  $('offer-cost').textContent = pays ? `You have ${number(has)} coins. Once per run.` : 'Once per run.';
  $('offer-keys').hidden = !pays;
  return pays || ad;
}
// The snow on the line slides back to where it will start from.
function pushBack() {
  const { d } = game.run.caught, back = game.behind(d, BACK), from = performance.now() + 450;
  const at = t => game.line(d, d + (back - d) * t);
  if (calm.matches) return at(1);
  at(0);
  requestAnimationFrame(function slide(now) {
    if (!revive.open) return;
    const t = clamp((now - from) / 900, 0, 1);
    at(1 - (1 - t) ** 3);
    if (t < 1) requestAnimationFrame(slide);
  });
}
export function closeOffer() { revive.open = false; $('offer').hidden = true; }

const ready = () => revive.open && !game.leaving();
function pay() {
  startSound();
  if (!ready()) return;
  if (spend(PRICE)) { playSound('buy'); game.leave(game.digOut); }
  else { playSound('no'); if (draw()) $('offer-note').textContent = 'There are not enough coins left.'; else end(); }      // another tab spent them
}
async function watch() {
  startSound();
  if (!ready()) return;
  const seen = await rewarded();
  if (!ready()) return;
  if (seen) return game.leave(game.digOut);
  if (draw()) $('offer-note').textContent = 'The ad didn’t play to its end, so it doesn’t count.'; else end();
}
export function end() { if (ready()) { closeOffer(); game.showEnd(); } }
export function reviveKey(e) {                   // true: the key was for this screen
  if (!revive.open) return false;
  if (e.repeat) return true;
  const code = shortcut(e);
  if (code === 'KeyC') pay(); else if (code === 'Escape') end(); else if (code === 'KeyR') game.restart();
  return true;
}
export function useRevive(hooks) {
  game = hooks;
  $('go-on').addEventListener('click', pay); $('go-ad')?.addEventListener('click', watch); $('go-end').addEventListener('click', end);
  // A page that closes here must not lose the score.
  addEventListener('pagehide', () => { if (revive.open) game.keepScore(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && revive.open) game.keepScore(); });
}
