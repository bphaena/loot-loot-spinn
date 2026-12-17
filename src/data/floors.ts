// Floor themes (D2) and the order of floors in a run (D1).
// New sin industries (bars, strip clubs, meth labs...) get added here as new themes.

export interface ThemeDef {
  id: string;
  name: string;
  // which asset keys to paint the floor with
  floorTile: string;
  wallTile: string;
  wallFace: string;
  enemyPool: string[]; // randomly spawned enemy types
}

export const THEMES: Record<string, ThemeDef> = {
  casino: { id: 'casino', name: 'Casino', floorTile: 'tile_casino_floor', wallTile: 'tile_casino_wall', wallFace: 'tile_casino_wallface', enemyPool: ['old', 'drunk'] },
  rest: { id: 'rest', name: 'Rest Floor', floorTile: 'tile_rest_floor', wallTile: 'tile_casino_wall', wallFace: 'tile_casino_wallface', enemyPool: [] },
  boss: { id: 'boss', name: 'Boss Floor', floorTile: 'tile_boss_floor', wallTile: 'tile_casino_wall', wallFace: 'tile_casino_wallface', enemyPool: [] },
};

export type FloorKind = 'fight' | 'rest' | 'boss';

export interface FloorDef {
  kind: FloorKind;
  theme: string;
  title: string;
  objective: string;
  boss?: string;
  width: number; // in tiles
  height: number;
  maxBathrooms?: number; // D3: up to two
}

export const RUN_FLOORS: FloorDef[] = [
  { kind: 'fight', theme: 'casino', title: 'Floor 1 — The Casino Floor', objective: 'Beat the Groom to unlock the elevator', width: 52, height: 34, maxBathrooms: 2 },
  { kind: 'rest', theme: 'rest', title: 'Floor 2 — Rest Floor', objective: 'Visit the cashier, then ride the elevator up', width: 20, height: 14 },
  { kind: 'boss', theme: 'boss', title: 'Floor 3 — The High Limit Room', objective: 'Defeat THE PIT BOSS', boss: 'pitboss', width: 26, height: 20 },
];
