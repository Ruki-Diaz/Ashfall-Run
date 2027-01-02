// The Locker: spend coins on suits and boards, and see them on the rider at once. It is no second 3D picture, only
// another camera on the start screen's own one. looks.js holds what there is, store.js what you own and wear.
import * as THREE from 'three';
import { DEG, clamp } from './core.js';
import { BOARDS, SUITS, rideBoard, wearSuit } from './looks.js';
import { bank } from './coins.js';
import { load, save } from './store.js';
import { shortcut } from './keys.js';
import { play as playSound, startSound } from './sound.js';

const $ = id => document.getElementById(id), number = n => n.toLocaleString('en-US'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const KINDS = {
  suit: { list: SUITS, put: wearSuit, title: 'Suits', on: 'You’re wearing it.', middle: 0.98, high: 2.25, wide: 1.64, side: 24, up: 9, best: -2.1 },
  board: { list: BOARDS, put: rideBoard, title: 'Boards', on: 'You’re riding it.', middle: 0.46, high: 1.35, wide: 1.68, side: 24, up: 52, best: -1.4 },
};
export const locker = { kinds: KINDS, open: false, kind: 'suit', at: { suit: 0, board: 0 }, part: 0, board: 0, turn: 0, goal: null, speed: 0, held: false };
let game, tiles = [];                            // rider, view, terrain and the screen behind, handed over by game.js

/* ---------- What you own ---------- */
const owns = (item, s) => !item.price || s.owned.includes(item.id);
const worn = (kind, s) => KINDS[kind].list.findIndex(i => i.id === s[kind]);
function dress() { const s = load(); for (const k in KINDS) KINDS[k].put(worn(k, s)); }
const picked = () => KINDS[locker.kind].list[locker.at[locker.kind]];

function deal() {                                // the big button: buy, put on, or say what is missing
  startSound();
  const item = picked(), total = bank(), s = load();
  if (owns(item, s)) {
    if (s[locker.kind] === item.id) return;
    save({ [locker.kind]: item.id }); playSound('wear'); whirl();
  } else if (total < item.price) {
    playSound('no');
    if (!calm.matches) for (const el of [$('purse'), $('deal')]) el.animate([0, -7, 6, -4, 2, 0].map(x => ({ translate: x + 'px 0' })), 300);
  } else {
    save({ coins: total - item.price, owned: [...s.owned, item.id], [locker.kind]: item.id });
    playSound('buy'); whirl(); pay(total, total - item.price);
    if (!calm.matches) tiles[locker.at[locker.kind]].animate([{ filter: 'brightness(2.6)' }, { filter: 'none' }], 600);
  }
  drawLocker();
}
function whirl() { if (!calm.matches) { locker.goal = null; locker.speed = 15; } }

/* ---------- The screen ---------- */
let paying = 0;
function pay(from, to) {                         // the coins run out of the purse
  if (calm.matches) return;
  const mine = paying = performance.now();
  requestAnimationFrame(function roll(now) {
    if (paying !== mine) return;
    const t = clamp((now - mine) / 700, 0, 1);
    $('purse-n').textContent = number(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(roll); else paying = 0;
  });
}
function drawLocker() {
  const s = load(), { kind } = locker, k = KINDS[kind], item = picked(), mine = owns(item, s), on = s[kind] === item.id, short = mine ? 0 : Math.max(0, item.price - s.coins);
  if (!paying) $('purse-n').textContent = s.coins < 1e6 ? number(s.coins) : brief(s.coins);
  $('purse').setAttribute('aria-label', `${number(s.coins)} coins`);
  k.list.forEach((it, i) => {
    const t = tiles[i], has = owns(it, s), wears = s[kind] === it.id;
    t.className = wears ? 'on' : has ? 'mine' : it.price > s.coins ? 'far' : '';
    t.lastChild.textContent = wears ? 'On' : has ? 'Owned' : number(it.price);
    t.firstChild.setAttribute('aria-label', `${it.name}, ${wears ? 'equipped' : has ? 'owned' : number(it.price) + ' coins'}`);
    t.firstChild.checked = it === item;
  });
  $('look-name').textContent = item.name;
  $('look-note').textContent = on ? k.on : mine ? 'It’s yours.' : short ? `${number(short)} more ${short === 1 ? 'coin' : 'coins'} to go.` : `Leaves you ${number(s.coins - item.price)}.`;
  $('tag').className = short ? 'short' : '';
  $('saved').style.transform = `scaleX(${short ? (s.coins / item.price).toFixed(4) : 0})`;
  $('deal').className = 'action ' + (on ? 'worn' : mine ? 'own' : short ? 'poor' : 'buy');
  $('deal').setAttribute('aria-disabled', on || !!short);
  $('deal').setAttribute('aria-label', on ? `${item.name} is equipped` : mine ? `Equip ${item.name}` : short ? `Buy ${item.name} for ${number(item.price)} coins: not enough coins` : `Buy ${item.name} for ${number(item.price)} coins`);
  $('deal-text').textContent = on ? 'Equipped' : mine ? 'Equip' : 'Buy'; $('deal-n').textContent = number(item.price);
}
function pick(i, focus) {
  const k = KINDS[locker.kind], n = k.list.length;
  locker.at[locker.kind] = (i + n) % n; k.put(locker.at[locker.kind]);
  drawLocker();
  if (focus) tiles[locker.at[locker.kind]].firstChild.focus({ preventScroll: true });
}
function showKind(kind, focus) {                 // the other rail: what you only tried on goes back
  const near = KINDS[kind].best - locker.turn, round = 2 * Math.PI;
  locker.goal = locker.turn + near - Math.round(near / round) * round; locker.speed = 0;      // shows its best side first
  locker.kind = kind; dress(); locker.at[kind] = worn(kind, load());
  for (const el of document.getElementsByName('kind')) el.checked = el.value === kind;
  $('pegs').setAttribute('aria-label', KINDS[kind].title); $('pegs').style.setProperty('--many', KINDS[kind].list.length);
  tiles = KINDS[kind].list.map((it, i) => {
    const t = document.createElement('label'), input = document.createElement('input'), cloth = document.createElement('i'), price = document.createElement('span');
    input.type = 'radio'; input.name = 'look'; cloth.style.setProperty('--cloth', it.tile);
    input.addEventListener('click', () => { if (locker.at[kind] !== i) { playSound('count', 0.35, 0, 1.5); pick(i); } });
    t.append(input, cloth, price);
    return t;
  });
  $('pegs').replaceChildren(...tiles);
  drawLocker();
  if (focus) tiles[locker.at[kind]].firstChild.focus({ preventScroll: true });
}
const withKeys = () => !document.body.classList.contains('touch');
export function openLocker() {
  if (locker.open || !game.ready()) return;
  startSound(); bank();
  locker.open = true; locker.speed = 0; paying = 0;
  $('start').hidden = true; $('locker').hidden = false;
  showKind('suit', withKeys()); measure();
}
export function closeLocker(back = true) {
  if (!locker.open) return;
  locker.open = locker.held = false;
  dress();
  $('locker').hidden = true;
  if (!back) { locker.part = 0; return; }
  $('start').hidden = false; drawDoor();
  if (withKeys()) $('open-locker').focus({ preventScroll: true });
}
const brief = n => n < 1e5 ? number(n) : n < 1e7 ? number(Math.floor(n / 1e3)) + 'k' : number(Math.floor(n / 1e6)) + 'M';      // the button has room for six signs
export function drawDoor() { const n = load().coins; $('door-n').textContent = brief(n); $('open-locker').setAttribute('aria-label', `Locker, ${number(n)} coins`); }
// Returns true when the Locker took the key.
export function lockerKey(e) {
  if (!locker.open) return false;
  const way = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code], other = ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code);
  if (way) { playSound('count', 0.35, 0, 1.5); pick(locker.at[locker.kind] + way, true); }
  else if (other) { if (!e.repeat) showKind(locker.kind === 'suit' ? 'board' : 'suit', true); }
  else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) deal(); }
  else if (e.code === 'Escape' || shortcut(e) === 'KeyL') { if (!e.repeat) closeLocker(); }
  else return true;
  e.preventDefault();
  return true;
}

/* ---------- Camera and turntable ---------- */
// The rider always fills the part of the screen that the panel leaves free, whatever the size of the window.
const free = { x: 0, y: 0, w: 1, h: 1 };
function measure() { const r = $('stage').getBoundingClientRect(); Object.assign(free, { x: r.x + r.width / 2 - innerWidth / 2, y: r.y + r.height / 2 - innerHeight / 2, w: Math.max(r.width, 40), h: Math.max(r.height, 40) }); }
const LENS = 30, GLIDE = 1 / 42;                 // degrees of view; the camera needs 0.7 s to get there
const back = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3(), ground = {};
const towards = (v, to, step) => calm.matches ? to : v < to ? Math.min(v + step, to) : Math.max(v - step, to), soft = t => t * t * (3 - 2 * t);
export function stepLocker() {                   // with every update of the start screen, after its own camera
  const { rider, view, pose, terrain } = game;
  locker.part = towards(locker.part, locker.open ? 1 : 0, GLIDE); locker.board = towards(locker.board, locker.kind === 'board' ? 1 : 0, GLIDE);
  if (!locker.part) { pose.spin = 0; return; }
  if (locker.open) {
    if (locker.goal !== null) { locker.turn += (locker.goal - locker.turn) * (calm.matches ? 1 : 0.085); if (Math.abs(locker.goal - locker.turn) < 0.06) { locker.goal = null; locker.speed = calm.matches ? 0 : 0.3; } }
    else if (!locker.held) { locker.speed += ((calm.matches ? 0 : 0.42) - locker.speed) * 0.045; locker.turn += locker.speed / 60; }
  } else locker.turn += (Math.round(locker.turn / 2 / Math.PI) * 2 * Math.PI - locker.turn) * 0.14;      // back to facing down the hill, the short way
  pose.spin = locker.turn;

  const e = soft(locker.part), b = soft(locker.board), a = KINDS.suit, z = KINDS.board, between = key => a[key] + (z[key] - a[key]) * b;
  // On a tall screen the camera stands further back. There it looks straight down to the bay, past the smoke of the lava fountains.
  const side = (innerHeight > innerWidth ? between('side') * b : between('side')) / DEG, rise = between('up') / DEG, fov = view.fov + (LENS - view.fov) * e;
  const px = innerHeight / 2 / Math.tan(LENS / DEG / 2), far = Math.max(between('high') * px / free.h, between('wide') * px / free.w);
  back.set(Math.sin(side) * Math.cos(rise), Math.sin(rise), Math.cos(side) * Math.cos(rise));
  right.set(Math.cos(side), 0, -Math.sin(side)); up.crossVectors(back, right);
  look.copy(rider.pos).addScaledVector(right, -free.x * far / px).addScaledVector(up, free.y * far / px); look.y += between('middle');
  pos.copy(look).addScaledVector(back, far);
  pos.y = Math.max(pos.y, terrain(pos.x, pos.z, ground).h + 0.5);
  view.pos.lerp(pos, e); view.look.lerp(look, e); view.fov = fov;
}

export function useLocker(hooks) {
  game = hooks;
  dress(); drawDoor();
  for (const el of document.getElementsByName('kind')) el.addEventListener('click', () => { if (locker.kind !== el.value) { playSound('count', 0.35, 0, 1.2); showKind(el.value); } });
  $('open-locker').addEventListener('click', openLocker);
  $('locker-back').addEventListener('click', () => closeLocker());
  $('deal').addEventListener('click', deal);
  addEventListener('resize', () => { if (locker.open) measure(); });
  addEventListener('storage', () => { if (locker.open) drawLocker(); else { dress(); drawDoor(); } });      // bought something in another tab
  // Drag the rider round.
  const stage = $('stage');
  let x = 0, when = 0;
  stage.addEventListener('pointerdown', e => { if (locker.held || !e.isPrimary) return; locker.held = true; locker.goal = null; locker.speed = 0; x = e.clientX; when = e.timeStamp; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!locker.held || !e.isPrimary) return;
    const by = (e.clientX - x) * 0.011, passed = Math.max(e.timeStamp - when, 4) / 1000;
    locker.turn += by; locker.speed += (clamp(by / passed, -14, 14) - locker.speed) * 0.5; x = e.clientX; when = e.timeStamp;
  });
  const drop = e => { if (!e.isPrimary || !locker.held) return; locker.held = false; if (calm.matches || e.timeStamp - when > 90) locker.speed = 0; };
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, drop);
}
