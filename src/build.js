// One game, three places: the website, the package for CrazyGames and the Android app. Vite fills in which one this is,
// and leaves out of each what belongs to the others.
export const TARGET = __TARGET__;                // web, crazygames or android
export const WEB = TARGET === 'web', PORTAL = TARGET === 'crazygames', APP = TARGET === 'android';
// What the address asks for: ?zone, ?speed, ?debug and ?test. Only the website listens. __TEST__ is for testing the other two.
export const asked = new URLSearchParams(WEB || __TEST__ ? location.search : '');
