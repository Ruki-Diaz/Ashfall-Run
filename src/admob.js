// Google's ads, behind the door of src/ads.js. Only the Android app loads this file.
// The plugin comes in from outside. So nothing here starts by itself, and a test can hand over one of its own.
const AGAIN = [10, 60, 300];                     // seconds until the next try when an ad did not load
const FRESH = 55 * 60000;                        // Google throws a loaded ad away after an hour

export function admob({ AdMob, RewardAdPluginEvents: REWARD, InterstitialAdPluginEvents: BETWEEN, AdmobConsentStatus: CONSENT, MaxAdContentRating: RATING }, ids, { calm, front }) {
  const state = { may: false, form: false, started: false };      // may: Google says ads may be asked for. form: the player has a right to change their mind, so Settings needs a button
  const since = { rewarded: 0, interstitial: 0 }, tries = { rewarded: 0, interstitial: 0 }, busy = {};
  const LOAD = { rewarded: o => AdMob.prepareRewardVideoAd(o), interstitial: o => AdMob.prepareInterstitial(o) };
  const tell = (what, e) => console.info(`No ads for now (${what}):`, e?.message || e);      // to be read in Android Studio, under Logcat
  const fresh = kind => since[kind] > 0 && Date.now() - since[kind] < FRESH;

  async function load(kind) {
    if (!state.started || !state.may || busy[kind] || fresh(kind)) return;
    busy[kind] = true; let wait = FRESH;
    try { await LOAD[kind]({ adId: ids[kind], immersiveMode: true }); since[kind] = Date.now(); tries[kind] = 0; }
    catch (e) { tell(kind, e); wait = AGAIN[Math.min(tries[kind]++, AGAIN.length - 1)] * 1000; }
    busy[kind] = false; clearTimeout(busy[kind + 'Later']); busy[kind + 'Later'] = setTimeout(load, wait + 1000, kind);
  }
  // Shows one and waits until the player has closed it. The answer: was there a reward?
  async function play(kind, events, show, started, earned = () => {}) {
    if (!fresh(kind)) { load(kind); return false; }
    since[kind] = 0; let reward = false; const ears = [];
    try {
      return await new Promise((done, fail) => {
        const on = (name, f) => ears.push(AdMob.addListener(name, f));
        on(events.Showed, started); on(events.FailedToShow, fail);
        if (events.Rewarded) on(events.Rewarded, () => { reward = true; earned(); });
        on(events.Dismissed, () => setTimeout(async () => { await front(); done(reward); }, 250));      // in case the reward is told a moment later
        Promise.all(ears).then(show).catch(fail);
      });
    } finally { for (const e of ears) Promise.resolve(e).then(h => h.remove()).catch(() => {}); load(kind); }
  }
  // Before anything else, Google's form asks for consent where the law wants it. It waits until nobody is riding.
  function read(info) { state.may = info.canRequestAds === true; state.form = info.privacyOptionsRequirementStatus === 'REQUIRED'; return state; }
  async function start() {
    if (!state.may) return;
    if (!state.started) { await AdMob.initialize({ maxAdContentRating: RATING.ParentalGuidance }); state.started = true; }
    load('rewarded'); load('interstitial');
  }
  let asking = null;
  async function ask() {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === CONSENT.REQUIRED) { await calm(); info = await AdMob.showConsentForm(); }
    read(info); await start();
  }
  return {
    state,
    begin: () => asking ??= ask().catch(e => tell('consent', e)).finally(() => { asking = null; }),      // without a connection there are no ads, and the game goes on
    async choices() { await AdMob.showPrivacyOptionsForm(); read(await AdMob.requestConsentInfo()); await start(); },
    provider: {
      available: kind => state.may && fresh(kind),
      rewarded: (started, earned) => play('rewarded', REWARD, () => AdMob.showRewardVideoAd(), started, earned),
      interstitial: started => play('interstitial', BETWEEN, () => AdMob.showInterstitial(), started),
    },
  };
}
