// Android's back button. It works from the first moment, also while the game loads or when it cannot start: then it leaves
// the app. Later the game says what one step back is, and answers false where there is none.
import { APP } from './build.js';

let step = () => false;
export const useBack = f => { step = f; };
if (APP) import('@capacitor/app').then(({ App }) => App.addListener('backButton', () => { if (!step()) App.exitApp(); }));
