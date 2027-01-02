import { readFileSync, readdirSync, statSync } from 'node:fs';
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

// `npm run build` makes the website in dist, `npm run build:crazygames` the package in dist-crazygames.
export default defineConfig(({ mode }) => {
  const target = mode === 'crazygames' ? mode : 'web', store = target !== 'web';
  return {
    base: './',                                 // works from any folder on a server
    define: { ASSET_SIZES: JSON.stringify(sizes), __TARGET__: JSON.stringify(target), __TEST__: JSON.stringify(process.env.ASHFALL_TEST === '1') },
    plugins: store ? [packed, withoutAds] : [fullAddress],
    publicDir: store ? false : 'public',
    build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0, outDir: store ? `dist-${target}` : 'dist' },
  };
});
