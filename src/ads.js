// The one door for ads. The game asks three things and never knows who answers: is there an ad, show one for a
// reward, show one in between. As it is, nobody answers: there are no ads, and so no button for one.
import { hush } from './sound.js';

const $ = id => document.getElementById(id);
const TO_START = 15, LONGEST = 150;              // seconds until an ad has to appear, and until it has to be over. After that the game goes on without it
// What a provider has to offer. It calls started() when the ad appears. rewarded() answers true only if the ad was watched to its end.
const NONE = { available: () => false, rewarded: async started => false, interstitial: async started => {} };      // eslint-disable-line no-unused-vars
let provider = NONE;
export const ads = { showing: false };           // while this is true the game stands still and takes no input
export function useProvider(p) { provider = p || NONE; }
export function available() { try { return provider.available() === true; } catch { return false; } }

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
  if (ads.showing || !available()) return false;
  ads.showing = true; block(true);
  let over = false, timer = 0, answer = false;
  try {
    answer = await new Promise((done, fail) => {
      const within = seconds => { clearTimeout(timer); timer = setTimeout(done, seconds * 1000, false); };
      within(TO_START);
      provider[kind](() => { if (!over) { hush(true); within(LONGEST); } }).then(done, fail);
    });
  } catch { /* no ad, no reward, and the game goes on */ }
  over = true; clearTimeout(timer);
  hush(false); block(false); ads.showing = false;
  return answer === true;
}
export const rewarded = () => show('rewarded');      // true: watched to the end
export const interstitial = async () => { await show('interstitial'); };