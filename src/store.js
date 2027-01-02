// Keeps the best score, the coins and the settings between visits. A private window, blocked cookies or full storage
// make localStorage throw. Then the game plays as usual and forgets them when the page closes.
import { BOARDS, SUITS } from './looks.js';
import { GOALS } from './goals.js';
import { CHOICES } from './graphics.js';
import { PORTAL, asked } from './build.js';

const KEY = 'ashfall-run';
const trial = asked.has('zone') || asked.has('speed');      // test rides that start further down or at a fixed speed: nothing they earn is kept
let memory = null;                               // what could not be saved
function read() {
  if (memory) return memory;
  try { const found = JSON.parse(localStorage.getItem(KEY)); return found && typeof found === 'object' ? found : {}; } catch { return {}; }
}
const SHOP = [...SUITS, ...BOARDS].filter(i => i.price).map(i => i.id);
const whole = (v, lo, hi, otherwise) => Number.isInteger(v) && v >= lo && v <= hi ? v : otherwise;
export function load() {                         // only values the game can use, whatever is in there
  const s = read(), owned = Array.isArray(s.owned) ? SHOP.filter(id => s.owned.includes(id)) : [];
  const worn = (list, id) => (list.find(i => i.id === id && (!i.price || owned.includes(id))) || list[0]).id;      // nobody wears what they do not own
  const list = v => Array.isArray(v) ? v : [], missions = [];
  for (const m of list(s.missions)) {
    const g = GOALS.find(g => g.id === m?.id);
    if (g && missions.length < 3 && !missions.some(o => o.id === g.id)) missions.push({ id: g.id, have: g.total ? whole(m.have, 0, g.need - 1, 0) : 0 });
  }
  // The daily run: the day it was last ridden, the best score of that day and the days in a row up to it.
  const d = s.daily && typeof s.daily === 'object' ? s.daily : {}, day = whole(d.day, 1, 1e5, 0);
  return { daily: { day, best: day ? whole(d.best, 0, 1e9, 0) : 0, streak: day ? whole(d.streak, 1, day, 1) : 0 }, missions, past: [...new Set(list(s.past))].filter(id => GOALS.some(g => g.id === id)).slice(-10), finished: whole(s.finished, 0, 1e6, 0),
    best: whole(s.best, 0, 1e9, 0), steer: s.steer === 'touch' || (PORTAL && s.steer !== 'tilt') ? 'touch' : 'tilt',      // on CrazyGames the first tap starts the ride, without a question about motion
     sense: whole(s.sense, 0, 4, 2), taught: s.taught === true, muted: s.muted === true, music: s.music !== false, sfx: s.sfx !== false,      // both are on until they are switched off
    graphics: CHOICES.includes(s.graphics) ? s.graphics : 'auto',
    coins: whole(s.coins, 0, 1e9, 0), owned, suit: worn(SUITS, s.suit), board: worn(BOARDS, s.board) };
}
export function save(changes) {
  const all = { ...read(), ...changes };
  if (trial) { memory = all; return; }
  try { localStorage.setItem(KEY, JSON.stringify(all)); memory = null; } catch { memory = all; }
}
