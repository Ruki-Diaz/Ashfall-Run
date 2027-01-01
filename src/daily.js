// The daily run: everyone who rides on the same date gets the same bombs and coins. It has its own best score, which
// lasts until midnight, and counts the days in a row. course.js makes the layout, this keeps the numbers.
import { load, save } from './store.js';

const $ = id => document.getElementById(id), number = n => Math.round(n).toLocaleString('en-US');
// Days since 1970 by the calendar of the player, so a new one starts at their midnight.
export function today() { const now = new Date(); return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5; }
export const dateOf = day => new Date(day * 864e5).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
export const inARow = n => `${number(n)} ${n === 1 ? 'day' : 'days'}`;

// A day counts when its run has ended, at the bridge or under the snow. Flying west can put the last ride a day ahead: that breaks nothing.
function now() {
  const { day, best, streak } = load().daily, ago = today() - day;
  return { rode: ago === 0, best: ago === 0 ? best : 0, streak: Math.abs(ago) <= 1 ? streak : 0 };
}
export function recordDaily(day, score) {
  const last = load().daily, later = day - last.day, old = later === 0 ? last.best : 0;
  const streak = later === 1 ? last.streak + 1 : later === 0 || later === -1 ? last.streak : 1, best = Math.max(old, score);
  save({ daily: { day, best, streak } });
  return { old, best, streak };
}

/* ---------- Its button on the start screen ---------- */
export function drawDaily() {
  const { rode, best, streak } = now(), note = rode ? `Best ${number(best)}` : 'New today';
  $('daily-note').textContent = note;
  $('daily').className = `action quiet${rode ? ' rode' : ''}${streak ? ' streak' : ''}`;
  $('streak-n').textContent = number(streak);
  $('daily').setAttribute('aria-label', `Daily run. ${rode ? `Today’s best is ${number(best)}` : 'A new one today'}.${streak ? ` ${inARow(streak)} in a row${rode ? '' : ', ride today to go on'}.` : ''}`);
}
// The page can stay open past midnight, and another tab may have done better.
export function useDaily() {
  const again = () => { if (!document.hidden) drawDaily(); };
  document.addEventListener('visibilitychange', again); addEventListener('focus', again); addEventListener('storage', again);
}
