import { readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';

// The size of every game file, so the loading screen can show real progress.
const folder = new URL('./src/assets/', import.meta.url);
const sizes = Object.fromEntries(readdirSync(folder).filter(f => !f.startsWith('.')).map(f => [f, statSync(new URL(f, folder)).size]));

// Share pictures need a full address. Netlify puts the address of the site in URL while it builds.
const site = (process.env.URL || '').replace(/\/$/, '');
const fullAddress = { name: 'full-address', transformIndexHtml: html => html.replaceAll('%SITE%', site ? site + '/' : './') };

export default defineConfig({
  base: './',                                   // works from any folder on a server
  define: { ASSET_SIZES: JSON.stringify(sizes) },
  plugins: [fullAddress],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
});
