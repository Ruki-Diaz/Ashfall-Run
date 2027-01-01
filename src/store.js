// Keeps the best score, the coins and the settings between visits. A private window, blocked cookies or full storage
// make localStorage throw. Then the game plays as usual and forgets them when the page closes.
const KEY = 'ashfall-run';
const trial = /[?&](zone|speed)=/.test(location.search);      // test rides that start further down or at a fixed speed: nothing they earn is kept
let memory = null;                               // what could not be saved
function read() {
  if (memory) return memory;
  try { const found = JSON.parse(localStorage.getItem(KEY)); return found && typeof found === 'object' ? found : {}; } catch { return {}; }
}
const whole = (v, lo, hi, otherwise) => Number.isInteger(v) && v >= lo && v <= hi ? v : otherwise;
export function load() {                         // only values the game can use, whatever is in there
  const s = read();
  return { best: whole(s.best, 0, 1e9, 0), steer: s.steer === 'touch' ? 'touch' : 'tilt', sense: whole(s.sense, 0, 4, 2), taught: s.taught === true, muted: s.muted === true,
    coins: whole(s.coins, 0, 1e9, 0) };
}
export function save(changes) {
  const all = { ...read(), ...changes };
  if (trial) { memory = all; return; }
  try { localStorage.setItem(KEY, JSON.stringify(all)); memory = null; } catch { memory = all; }
}
