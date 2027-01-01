// Every mission there is. `id` is what gets saved, so it must never change; the text and the numbers may.
// level: 1 for the first missions, 3 for the hardest. total: counts over several runs, everything else within one.
// count looks at what missions.js notes during a run: numbers, and `In` lists with one number per zone.
const [LAVA, FOREST, CAVE, HARBOR, SHIP] = [0, 1, 2, 3, 4];
export const START = ['coins-25', 'near-4', 'spins-2'];           // what a new player gets
export const GOALS = [
  { id: 'coins-25', kind: 'coins', level: 1, pays: 100, need: 25, text: 'Collect 25 coins in one run', count: s => s.coins },
  { id: 'near-4', kind: 'near', level: 1, pays: 100, need: 4, text: '4 near misses in one run', count: s => s.near },
  { id: 'spins-2', kind: 'spins', level: 1, pays: 100, need: 2, text: 'Land 2 spins in one run', count: s => s.spins },
  { id: 'jumps-4', kind: 'jumps', level: 1, pays: 100, need: 4, text: 'Land 4 jumps in one run', count: s => s.jumps },
  { id: 'cave', kind: 'far', level: 1, pays: 100, need: 1, text: 'Reach the ice cave', count: s => +(s.zone >= CAVE) },
  { id: 'speed-30', kind: 'speed', level: 1, pays: 100, need: 30, text: 'Reach 30 m/s', count: s => s.top },
  { id: 'coins-120', kind: 'coins', level: 1, pays: 150, need: 120, total: true, text: 'Collect 120 coins in total', count: s => s.coins },
  { id: 'spins-12', kind: 'spins', level: 1, pays: 150, need: 12, total: true, text: 'Land 12 spins in total', count: s => s.spins },

  { id: 'near-lava', kind: 'near', level: 2, pays: 150, need: 4, text: '4 near misses in the lava field', count: s => s.nearIn[LAVA] },
  { id: 'near-forest', kind: 'near', level: 2, pays: 150, need: 4, text: '4 near misses in the forest', count: s => s.nearIn[FOREST] },
  { id: 'near-harbor', kind: 'near', level: 2, pays: 200, need: 4, text: '4 near misses in the harbor', count: s => s.nearIn[HARBOR] },
  { id: 'near-40', kind: 'near', level: 2, pays: 200, need: 40, total: true, text: '40 near misses in total', count: s => s.near },
  { id: 'spins-cave', kind: 'spins', level: 2, pays: 150, need: 3, text: 'Land 3 spins in the cave', count: s => s.spinsIn[CAVE] },
  { id: 'coins-cave', kind: 'coins', level: 2, pays: 150, need: 10, text: 'Collect 10 coins in the cave', count: s => s.coinsIn[CAVE] },
  { id: 'coins-60', kind: 'coins', level: 2, pays: 150, need: 60, text: 'Collect 60 coins in one run', count: s => s.coins },
  { id: 'clean-forest', kind: 'clean', level: 2, pays: 150, need: 1, text: 'Cross the forest without a hit', count: s => +(s.zone >= CAVE && !s.hitsIn[FOREST]) },
  { id: 'bridge', kind: 'far', level: 2, pays: 200, need: 1, text: 'Reach the ship’s bridge', count: s => +s.bridge },
  { id: 'speed-36', kind: 'speed', level: 2, pays: 150, need: 36, text: 'Reach 36 m/s', count: s => s.top },
  { id: 'fast-10', kind: 'speed', level: 2, pays: 150, need: 10, text: 'Ride 10 s faster than 32 m/s', count: s => s.fast },
  { id: 'double-8', kind: 'points', level: 2, pays: 150, need: 8, text: '8 double scores in one run', count: s => s.doubles },

  { id: 'near-15', kind: 'near', level: 3, pays: 200, need: 15, text: '15 near misses in one run', count: s => s.near },
  { id: 'near-ship', kind: 'near', level: 3, pays: 250, need: 4, text: '4 near misses on the ship', count: s => s.nearIn[SHIP] },
  { id: 'spins-10', kind: 'spins', level: 3, pays: 200, need: 10, text: 'Land 10 spins in one run', count: s => s.spins },
  { id: 'coins-90', kind: 'coins', level: 3, pays: 250, need: 90, text: 'Collect 90 coins in one run', count: s => s.coins },
  { id: 'clean-harbor', kind: 'clean', level: 3, pays: 200, need: 1, text: 'Reach the harbor without a hit', count: s => +(s.zone >= HARBOR && !s.hits) },
  { id: 'clean-bridge', kind: 'clean', level: 3, pays: 250, need: 1, text: 'Reach the bridge without a hit', count: s => +(s.bridge && !s.hits) },
  { id: 'close-6', kind: 'close', level: 3, pays: 250, need: 6, text: 'Avalanche under 25 m for 6 s', count: s => s.close },
  { id: 'points-15000', kind: 'points', level: 3, pays: 200, need: 15000, text: 'Score 15,000 in one run', count: s => s.score },
];
