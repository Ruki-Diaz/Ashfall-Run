import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';

// The size of every game file, so the loading screen can show real progress.
const folder = new URL('./src/assets/', import.meta.url);
const sizes = Object.fromEntries(readdirSync(folder).filter(f => !f.startsWith('.')).map(f => [f, statSync(new URL(f, folder)).size]));

// Share pictures need a full address. Netlify puts the address of the site in URL while it builds.
const site = (process.env.URL || '').replace(/\/$/, '');
const fullAddress = { name: 'full-address', transformIndexHtml: html => html.replaceAll('%SITE%', site ? site + '/' : './') };

// Inside another site or an app there is no tab, no home screen icon and no link to share. So everything for those goes,
// and of the files next to the page only the licenses stay.
const packed = {
  name: 'packed',
  transformIndexHtml: { order: 'pre', handler: html => html.replace(/^<(meta (property="og:|name="(twitter:|mobile-web-app|apple-mobile))|link rel="(icon|apple-touch-icon|manifest)"|!-- %SITE%).*\n/gm, '').replace('</head>', '<link rel="icon" href="data:,">\n</head>') },      // the empty icon keeps browsers from asking for one
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: readFileSync(new URL('./public/licenses.txt', import.meta.url)) }); },
};
// CrazyGames allows no ads in a first launch, and no button for one.
const withoutAds = { name: 'without-ads', transformIndexHtml: { order: 'pre', handler: html => html.replace(/<button id="go-ad".*?<\/button>/, '') } };

// The ads of the Android app. Google's own test ads, unless `npm run release:android` asks for the real ones. Those are in
// admob.properties, which is never committed. admob.properties.example shows what belongs in it.
// Gradle reads the same three lines out of the finished build, so the app and its ads always belong together.
const TEST_ADS = { appId: 'ca-app-pub-3940256099942544~3347511713', rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' };
function adIds() {
  if (process.env.ASHFALL_ADS !== 'real') return TEST_ADS;
  const file = new URL('./admob.properties', import.meta.url);
  if (!existsSync(file)) throw new Error('admob.properties is missing. Copy admob.properties.example and fill in your IDs from AdMob.');
  const ids = Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(l => /^\s*\w+\s*=/.test(l)).map(l => l.split('=').map(s => s.trim())));
  for (const [name, form] of [['appId', /^ca-app-pub-\d{16}~\d{10}$/], ['rewarded', /^ca-app-pub-\d{16}\/\d{10}$/], ['interstitial', /^ca-app-pub-\d{16}\/\d{10}$/]]) {
    if (!form.test(ids[name] || '')) throw new Error(`admob.properties: ${name} is missing or not a complete AdMob ID.`);
    if (ids[name].startsWith('ca-app-pub-3940256099942544')) throw new Error(`admob.properties: ${name} is one of Google's test IDs. They earn nothing.`);
  }
  return { appId: ids.appId, rewarded: ids.rewarded, interstitial: ids.interstitial };
}
// What the start of the page says when something is wrong there. In an app nobody can reload or try another browser.
const WORDS = [['This browser can’t show the mountain', 'This phone can’t show the mountain'],
  ['it is turned off or missing here. Try an up-to-date Chrome, Edge, Firefox or Safari. If you already use one, switch on hardware acceleration in its settings, then reload.', 'it is missing here. Update Chrome and Android System WebView in the Play Store, then open the game again.'],
  ['One of the game’s files did not arrive. Check your internet connection, then reload.', 'One of the game’s files could not be read. Close the game and open it again. If that does not help, install it again.'],
  ['Reload the page to try again. If that does not help, try another browser.', 'Close the game and open it again. If that does not help, update Chrome and Android System WebView in the Play Store.']];
const appWords = { name: 'app-words', transformIndexHtml: { order: 'pre', handler: html => WORDS.reduce((h, [a, b]) => { if (!h.includes(a)) throw new Error('index.html no longer says: ' + a); return h.replace(a, b); }, html) } };
// The app also contains software that the website does not.
const appLicenses = { name: 'app-licenses', generateBundle(_, files) { files['licenses.txt'].source = ['./public/licenses.txt', './android/licenses.txt'].map(f => readFileSync(new URL(f, import.meta.url), 'utf8')).join(''); } };
const withAds = ids => ({ name: 'with-ads', generateBundle() { this.emitFile({ type: 'asset', fileName: 'admob.properties', source: Object.entries(ids).map(([k, v]) => `${k}=${v}\n`).join('') }); } });

// `npm run build` makes the website in dist, `npm run build:crazygames` the package in dist-crazygames,
// and `npm run build:android` what goes into the Android app, in dist-android.
export default defineConfig(({ mode }) => {
  const target = ['crazygames', 'android'].includes(mode) ? mode : 'web', store = target !== 'web', ids = target === 'android' ? adIds() : null;
  return {
    base: './',                                 // works from any folder on a server
    define: { ASSET_SIZES: JSON.stringify(sizes), __TARGET__: JSON.stringify(target), __TEST__: JSON.stringify(process.env.ASHFALL_TEST === '1'), __ADS__: JSON.stringify(ids) },
    plugins: target === 'web' ? [fullAddress] : target === 'android' ? [packed, appLicenses, appWords, withAds(ids)] : [packed, withoutAds],
    publicDir: store ? false : 'public',
    build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0, outDir: store ? `dist-${target}` : 'dist',
      rolldownOptions: target === 'android' ? { output: { codeSplitting: false } } : {} },      // one file, so the parts of the world are always made in the same order
  };
});
