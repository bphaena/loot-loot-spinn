// THE HIGH ROLLER COASTER: an on-rails shooting gallery in the desert behind the casino.
// Every number for the ride is here. The rules are in src/sim/coaster.ts.
export const COASTER = {
  speed: 285, // pixels per second on the flat
  slope: 0.55, // how much hills speed it up and slow it down
  lean: 46, // how far you can lean either side of the track
  startDelay: 3.2, // seconds in the station before it moves
  spawnAhead: 620, // targets pop up this far ahead of the cart
  every: 0.62, // seconds between targets at the start...
  everyEnd: 0.34, // ...and at the end
  bars: 6, // low signs you have to duck under (Shift)
  duckTime: 0.55,
  barPenalty: 250,
  comboTime: 2.2, // seconds before the combo cools off
  comboStep: 5, // hits per extra x1
  comboMax: 5,
  // what pops up. points are before the combo
  targets: [
    { id: 'thug', points: 100, w: 10, r: 22, shoots: 0 },
    { id: 'gunman', points: 150, w: 4, r: 22, shoots: 1.5 },
    { id: 'gold', points: 400, w: 1.6, r: 18, shoots: 0 },
    { id: 'barrel', points: 100, w: 2, r: 22, shoots: 0 },
    { id: 'grandma', points: -300, w: 3, r: 22, shoots: 0 },
  ],
  shotDamage: 8,
  // what the score wins
  tiers: [
    { score: 0, name: 'PARTICIPANT', prizes: 0 },
    { score: 8000, name: 'BRONZE', prizes: 1 },
    { score: 18000, name: 'SILVER', prizes: 2 },
    { score: 32000, name: 'GOLD', prizes: 3 },
  ],
  consolation: 90, // chips, x the floor's money scale
};
