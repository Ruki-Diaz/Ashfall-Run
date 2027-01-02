// The one door for ads. The game asks three things and never knows who answers: is there an ad, show one for a
// reward, show one in between. As it is, nobody answers: there are no ads, and so no button for one.
import { hush } from './sound.js';

const $ = id => document.getElementById(id);
const TO_START = 15, LONGEST = 150;              // seconds until an ad has to appear, and until it has to be over. After that the game goes on without it
// What a provider has to offer. It calls started() when the ad appears, and earned() as soon as it was watched to its end.
// rewarded() answers true only then, when the ad is closed. available() is asked for each kind.
const NONE = { available: kind => false, rewarded: async (started, earned) => false, interstitial: async started => {} };      // eslint-disable-line no-unused-vars
let provider = NONE;
export const ads = { showing: false };           // while this is true the game stands still and takes no input
export function useProvider(p) { provider = p || NONE; }
export function available(kind = 'rewarded') { try { return provider.available(kind) === true; } catch { return false; } }

// Everything of the game is out of reach behind a dark screen. An ad puts itself on top of that.
let blocked = [], had = null;
function block(on) {
  if (on) {
    had = document.activeElement;
    blocked = [...document.body.children].filter(e => e !== $('ad-wait') && !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName));
    for (const e of blocked) e.inert = true;
  } else {
    for (const e of blocked) e.inert = false;
    had?.focus?.({ preventScroll: true }); blocked = []; had = null;
  }
  $('ad-wait').hidden = !on;
}
async function show(kind) {
  if (ads.showing || !available(kind)) return false;
  ads.showing = true; block(true);
  let over = false, begun = false, timer = 0, answer = false, got = false;
  try {
    answer = await new Promise((done, fail) => {
      // While an ad covers the whole page, nobody waits for the game. Then it may take as long as it likes.
      const within = seconds => { clearTimeout(timer); timer = setTimeout(() => { if (begun && document.hidden) within(5); else done(false); }, seconds * 1000); };
      within(TO_START);
      provider[kind](() => { if (!over) { begun = true; if (kind === 'rewarded') pace.rewarded = pace.runs; hush(true); within(LONGEST); } }, () => { got = true; }).then(done, fail);
    });
  } catch { /* no ad, no reward, and the game goes on */ }
  over = true; clearTimeout(timer);
  hush(false); block(false); ads.showing = false;
  return answer === true || got;                 // earned is earned, also when something went wrong after it
}
export const rewarded = () => show('rewarded');      // true: watched to the end
export const interstitial = async () => { await show('interstitial'); };

// An ad between two runs: when the player leaves the result screen, and never anywhere else. Not in the first two runs
// after opening the game, then at most every third, and not at the end of a run that already had an ad for digging out.
const FIRST = 2, EVERY = 3, pace = { runs: 0, last: 0, rewarded: -9 };
export function runOver() { pace.runs++; }       // once for every result
const due = () => !ads.showing && pace.runs > FIRST && pace.runs - pace.last >= EVERY && pace.runs - pace.rewarded > 1 && available('interstitial');
export function between(next) {                  // next: what the player asked for. Without an ad it happens at once
  if (ads.showing) return;
  if (!due()) return next();
  pace.last = pace.runs; interstitial().then(next);
}
