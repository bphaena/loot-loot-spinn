// Floor themes (D2) and the order of floors in a run (D1).
// New sin industries (bars, strip clubs, meth labs...) get added here as new themes.

export interface ThemeDef {
  id: string;
  name: string;
  // which asset keys to paint the floor with ('*' = the carpet set, which changes from floor to floor)
  floorTile: string;
  wallTile: string;
  wallFace: string;
  enemyPool: string[]; // enemy types that make up the ordinary packs (how often, and from which floor, is in enemies.ts)
}

export const THEMES: Record<string, ThemeDef> = {
  casino: { id: 'casino', name: 'Casino', floorTile: 'floor_carpet_*', wallTile: 'wall_top', wallFace: 'wall_face_*', enemyPool: ['old', 'drunk', 'dealer', 'waitress', 'highroller'] },
  rest: { id: 'rest', name: 'Rest Floor', floorTile: 'floor_rest', wallTile: 'wall_top', wallFace: 'wall_face_*', enemyPool: [] },
  club: { id: 'club', name: 'Ballers Club', floorTile: 'floor_club', wallTile: 'wall_top', wallFace: 'wall_face_club', enemyPool: [] },
};

// fight = enemies, with a boss room that must be cleared to unlock the elevator
// rest  = safe floor with a cashier
// club  = the end-of-run hub (no enemies, gamble for fun, cash out to finish)
export type FloorKind = 'fight' | 'rest' | 'club';

export interface FloorDef {
  kind: FloorKind;
  theme: string;
  title: string;
  objective: string;
  width: number; // in tiles
  height: number;
  level?: number; // enemy level on this floor
  maxBathrooms?: number; // D3: up to two
  // Enemies are FINITE: this many packs are placed when the floor is built and nothing respawns.
  packs?: number;
  // The boss room: a walled room somewhere on the floor. Clearing it unlocks the elevator.
  boss?: string; // 'groom' (comes with his bachelor party), 'speeddealer', 'bigpharma' or 'pitboss'
  bossLevel?: number;
  partySize?: number; // bachelors that come with the Groom
  gearSlots?: number; // gear slot machines out on the open floor (bathrooms each have one too)
  twist?: number; // how winding the maze is: 0 = roomy, 1 = the most (see MAZE in balance.ts)
}

// Boss room interior sizes in tiles (the screen shows about 27 x 15).
export const BOSS_ROOM = { doorWidth: 3 };
export const BOSS_ROOMS: Record<string, { width: number; height: number }> = {
  groom: { width: 26, height: 18 },
  speeddealer: { width: 28, height: 18 },
  bigpharma: { width: 28, height: 20 },
  pitboss: { width: 30, height: 20 },
};

const fight = (n: number, level: number, width: number, height: number, packs: number, boss: string, bossLevel: number, partySize: number, gearSlots: number): FloorDef => ({
  kind: 'fight', theme: 'casino', title: `Floor ${n} — The Casino Floor`, objective: 'Find the BOSS ROOM and clear it to unlock the elevator',
  width, height, level, maxBathrooms: 2, packs, boss, bossLevel, partySize, gearSlots, twist: Math.min(1, (level - 1) / 7),
});

/**
 * The floor at any point in a run. The first ten are RUN_FLOORS; after that the same ten repeat
 * forever (endless mode), with every enemy `levelsPerLap` levels higher each time round.
 */
export function floorAt(index: number, levelsPerLap: number): FloorDef {
  const base = RUN_FLOORS[index % RUN_FLOORS.length];
  const lap = Math.floor(index / RUN_FLOORS.length);
  if (lap === 0) return base;
  const up = lap * levelsPerLap;
  return {
    ...base,
    title: base.title.replace(/^Floor \d+/, `Floor ${index + 1}`) + `  (lap ${lap + 1})`,
    level: base.level === undefined ? undefined : base.level + up,
    bossLevel: base.bossLevel === undefined ? undefined : base.bossLevel + up,
  };
}

export const RUN_FLOORS: FloorDef[] = [
  fight(1, 1, 100, 66, 12, 'groom', 1, 4, 2),
  fight(2, 2, 100, 66, 14, 'speeddealer', 2, 0, 2),
  fight(3, 3, 110, 72, 16, 'bigpharma', 3, 0, 2),
  fight(4, 4, 110, 72, 18, 'pitboss', 4, 0, 3),
  { kind: 'rest', theme: 'rest', title: 'Floor 5 — Rest Floor', objective: 'Safe floor: cashier, gear slots and blackjack. Elevator when ready', width: 24, height: 16 },
  fight(6, 5, 120, 80, 20, 'groom', 5, 7, 3),
  fight(7, 6, 120, 80, 22, 'speeddealer', 6, 0, 3),
  fight(8, 7, 120, 80, 24, 'bigpharma', 7, 0, 3),
  fight(9, 8, 120, 80, 26, 'pitboss', 8, 0, 3),
  { kind: 'club', theme: 'club', title: 'Floor 10 — The Ballers Club', objective: 'You made it. Gamble all you like, then CASH OUT at the top', width: 32, height: 20 },
];
