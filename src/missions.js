// Three missions at a time. A finished one pays at once and is replaced, but the new one only counts from the next run or lap.
// goals.js holds the list. This notes what happens in a run, pays, and draws the rows on the start, pause and result screens.
import { RUN_END, STEP, clamp, zoneMix } from './core.js';
import { GOALS, START } from './goals.js';
import { earn } from './coins.js';
import { load, save } from './store.js';
import { play as playSound } from './sound.js';

const FAST = 32, CLOSE = 25, KEEP = 10;          // m/s, meters, and how many finished missions may not come back yet
const $ = id => document.getElementById(id), number = n => Math.floor(n).toLocaleString('en-US'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const goal = id => GOALS.find(g => g.id === id);
export const missions = { slots: [], goals: GOALS, pick, draw: drawMissions, show: showMissions };
let game;                                        // rider, run, avalanche and buzz, handed over by game.js

/* ---------- Which three ---------- */
// The more missions are finished, the harder the next ones. Two of a kind at the same time only if nothing else is left.
function pick(active, past, finished) {
  if (!finished) for (const id of START) if (!active.includes(id)) return id;
  const level = finished < 3 ? 1 : finished < 8 ? 2 : 3, kinds = active.map(id => goal(id).kind);
  const open = GOALS.filter(g => g.level <= level && g.level >= level - 1 && !active.includes(g.id) && !past.includes(g.id)), other = open.filter(g => !kinds.includes(g.kind));
  const from = other.length ? other : open.length ? open : GOALS.filter(g => !active.includes(g.id));
  return from[Math.floor(Math.random() * from.length)].id;
}
function current() {                             // what is saved, filled up to three
  const s = load(), list = s.missions;
  if (list.length === 3) return list;
  while (list.length < 3) list.push({ id: pick(list.map(m => m.id), s.past, s.finished), have: 0 });
  save({ missions: list });
  return list;
}

/* ---------- During a run ---------- */
const five = () => [0, 0, 0, 0, 0];
const fresh = () => ({ near: 0, nearIn: five(), spins: 0, spinsIn: five(), coins: 0, coinsIn: five(), hits: 0, hitsIn: five(), jumps: 0, doubles: 0, score: 0, top: 0, fast: 0, close: 0, zone: 0, bridge: false });
const begin = m => ({ goal: goal(m.id), have: m.have, noted: 0, done: false, next: null, stats: fresh() });
// What the run had at the last update. Every mission counts for itself what comes on top.
const COUNTS = Object.entries({ near: 'nearMisses', spins: 'tricks', coins: 'coins', hits: 'hits', jumps: 'jumps', doubles: 'doubles', score: 'score' }), seen = {};
// Every run starts to count from zero, except what counts over several runs. In the next lap of a run everything goes on,
// and a mission that took the place of a finished one starts. Only "without a hit" looks at each lap by itself.
export function resetMissions(goesOn) {
  bankMissions();
  const list = current();
  if (goesOn) missions.slots = missions.slots.map(s => { const m = s.done && list.find(m => m.id === s.next); s.stats.hits = 0; s.stats.hitsIn.fill(0); return m ? begin(m) : s; });
  else { missions.slots = list.map(begin); for (const [key] of COUNTS) seen[key] = 0; }
  waiting.length = 0; clearTimeout(toastOver); toastOver = 0; clearTimeout(swapping); $('toast').className = '';
}
const value = slot => slot.have + slot.goal.count(slot.stats);
export function stepMissions() {                 // with every update of a run
  const { run, rider, avalanche } = game, d = -rider.pos.z;
  if (run.phase !== 'ride' || run.practice) return;
  const m = zoneMix(d), zone = m.t > 0.5 ? m.bi : m.ai;
  for (const [key, from] of COUNTS) {
    const more = run[from] - seen[key];
    if (!more) continue;
    seen[key] = run[from];
    for (const { stats: s } of missions.slots) { s[key] += more; if (s[key + 'In']) s[key + 'In'][zone] += more; }
  }
  for (const slot of missions.slots) {
    const s = slot.stats;
    s.zone = zone; s.top = Math.max(s.top, rider.speed); s.bridge = d > RUN_END;
    if (rider.speed > FAST) s.fast += STEP;
    if (avalanche.gap < CLOSE) s.close += STEP;
    if (!slot.done && value(slot) >= slot.goal.need) finish(slot);
  }
}
function finish(slot) {
  const s = load(), at = s.missions.findIndex(m => m.id === slot.goal.id);
  slot.done = true;
  if (at < 0) return;                            // finished in another tab a moment ago: it pays only once
  const past = [...s.past, slot.goal.id].slice(-KEEP);
  slot.next = pick(s.missions.map(m => m.id), past, s.finished + 1);
  s.missions[at] = { id: slot.next, have: 0 };
  save({ missions: s.missions, past, finished: s.finished + 1 });
  earn(slot.goal.pays);
  waiting.push(slot.goal); if (!toastOver) toast();
}
// Missions that count over several runs: added to what is saved by then, like the coins.
export function bankMissions() {
  for (const slot of missions.slots) {
    if (!slot.goal.total || slot.done) continue;
    const now = slot.goal.count(slot.stats), more = now - slot.noted, list = more > 0 ? load().missions : [], m = list.find(m => m.id === slot.goal.id);
    if (!m) continue;
    m.have = Math.min(m.have + more, slot.goal.need - 1); slot.noted = now;
    save({ missions: list });
  }
}
addEventListener('pagehide', bankMissions);
document.addEventListener('visibilitychange', () => { if (document.hidden) bankMissions(); });

/* ---------- Toast ---------- */
const waiting = [];
let toastOver = 0, turn = 0, swapping = 0;
function toast() {
  const g = waiting.shift();
  toastOver = 0;
  if (!g) return;
  $('toast-text').textContent = g.text; $('toast-n').textContent = '+' + g.pays;
  $('toast').className = (turn ^= 1) ? 'a' : 'b';
  playSound('mission'); game.buzz([20, 60, 20]);
  toastOver = setTimeout(toast, 3000);
}

/* ---------- Rows ---------- */
const COIN = '<svg class="coin" viewBox="0 0 32 32" aria-hidden="true"><use href="#coin"/></svg>', TICK = '<svg class="tick" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 17L13 25L27 7"/></svg>';
function row(g, have, look) {                    // look: '', 'done' or 'new'
  const li = document.createElement('li'), done = look === 'done', many = g.need > 1 && g.need < 1000 && !done && have >= 1;
  li.className = 'mission ' + look; li.style.setProperty('--share', done ? 1 : clamp(have / g.need, 0, 1).toFixed(3));
  li.innerHTML = `${done ? TICK : ''}<span class="what">${g.text}</span>${many ? `<span class="far">${number(have)}/${g.need}</span>` : ''}<span class="pays">${COIN}<b>${done ? '+' : ''}${g.pays}</b></span>`;
  li.setAttribute('aria-label', `${look === 'new' ? 'New: ' : ''}${g.text}. ${done ? `Done, ${g.pays} coins earned` : `${many ? `${number(have)} of ${g.need}. ` : ''}${g.pays} coins`}`);
  return li;
}
export function drawMissions() { $('start-missions').replaceChildren(...missions.slots.map(s => row(s.goal, s.have, ''))); }
// In the pause of a run: how far it is by now.
export function restMissions(hide) { $('rest-missions').hidden = hide; $('rest-missions').replaceChildren(...missions.slots.map(s => row(s.goal, s.done ? s.goal.need : value(s), s.done ? 'done' : ''))); }
// The result: how far this run got. A finished mission shows its reward first, then makes room for the new one.
export function showMissions() {
  bankMissions();
  const list = $('end-missions'), slots = missions.slots;
  list.replaceChildren(...slots.map(s => row(s.goal, s.done ? s.goal.need : value(s), s.done ? 'done' : '')));
  clearTimeout(swapping);
  if (slots.some(s => s.next)) swapping = setTimeout(() => slots.forEach((s, i) => {
    if (!s.next) return;
    const li = row(goal(s.next), 0, 'new');
    list.children[i].replaceWith(li);
    if (!calm.matches) li.animate([{ opacity: 0, transform: 'translateX(34px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: i * 90, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'backwards' });
  }), 3200);
}
export function useMissions(hooks) {
  game = hooks;
  addEventListener('storage', () => { if (game.run.phase === 'menu') { resetMissions(); drawMissions(); } });      // finished one in another tab
}
