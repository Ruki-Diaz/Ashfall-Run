// The Android app around the game: going to the background, the screen that stays on, and the ads.
// Only the app loads this file. The website and the package for CrazyGames do not contain it.
import { App } from '@capacitor/app';
import { KeepAwake } from '@capacitor-community/keep-awake';
import * as google from '@capacitor-community/admob';
import { admob } from './admob.js';
import { useProvider } from './ads.js';
import { useScreen } from './phone.js';

const $ = id => document.getElementById(id), quietly = () => {};

// Next to Done in Settings, for everyone whom Google's rules give a second choice.
function choiceButton(ads) {
  if (!ads.state.form || $('ad-choices')) return;
  const b = document.createElement('button');
  b.id = 'ad-choices'; b.type = 'button'; b.className = 'action quiet'; b.textContent = 'Ad choices';
  $('settings-done').after(b);
  b.addEventListener('click', async () => { if (b.disabled) return; b.disabled = true; await ads.choices().catch(quietly); b.disabled = false; });
}

export function startApp({ pause, resting }) {
  // In the background, or with something of Android on top: see MainActivity.java. A ride that is just starting cannot be
  // paused yet, so this tries again until the game is back in front.
  let covered = 0;
  const cover = on => { clearInterval(covered); covered = 0; if (on) { pause(); covered = setInterval(pause, 250); } };
  App.addListener('pause', () => cover(true)); App.addListener('resume', () => cover(false));
  addEventListener('covered', () => cover(true)); addEventListener('uncovered', () => cover(false));
  let lit = false;
  useScreen(on => { if (on !== lit) ((lit = on) ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(quietly); });
  const until = (yes, every, tries = Infinity) => new Promise(done => { const look = () => { if (yes() || --tries < 0) done(); else setTimeout(look, every); }; look(); });
  // calm: a moment for Google's form. front: the game is visible again after an ad, or 3 seconds have passed.
  const ads = admob(google, __ADS__, { calm: () => until(resting, 400), front: () => until(() => !covered, 50, 60) }), ask = async () => { await ads.begin(); choiceButton(ads); };
  useProvider(ads.provider); ask();
  // Google could not be asked, for example without a connection. So again when that is back, and when the player comes back.
  const again = () => { if (!ads.state.may || !ads.state.started) ask(); };
  App.addListener('resume', again); addEventListener('online', again);
  return ads;
}
