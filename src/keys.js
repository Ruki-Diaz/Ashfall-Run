// The same key sits in the same place on every keyboard, but has another letter on it: where W is in London, Z is in Paris
// and Berlin has its Z where London has Y. Steering goes by the place, and the hints show the letter that is on it.
// Shortcuts like M for mute go by the letter.
import { allowed } from './motion.js';

// A keyboard with other letters, like a Russian one, goes by the place. A comma where M is in London means nothing.
export const shortcut = e => /^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : /^[!-~]$/.test(e.key) ? '' : e.code;
const shown = [...document.querySelectorAll('kbd[data-at]')];
function label(code, letter) { if (/^[a-z]$/i.test(letter)) for (const k of shown) if (k.dataset.at === code) k.textContent = letter.toUpperCase(); }
// Chrome and Edge tell at once, if the page around the game allows it. Everywhere else the first press tells.
if (navigator.keyboard?.getLayoutMap && allowed('keyboard-map')) navigator.keyboard.getLayoutMap().then(map => { for (const k of shown) label(k.dataset.at, map.get(k.dataset.at) || ''); }, () => {});
addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) label(e.code, e.key); });
