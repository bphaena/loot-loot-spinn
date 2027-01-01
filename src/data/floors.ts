// Floor themes (D2) and the order of floors in a run (D1).
// A trip up the tower ("lap") is ten floors and then the roof:
//   1 the casino, 2-4 three themed floors in any order, 5 the rest floor (with the rollercoaster),
//   6-8 three more themed floors in any order, 9 the vault, 10 the penthouse, then the Ballers Club.
// After that it repeats, harder, forever.

import { LAP } from './balance';

export interface ThemeDef {
  id: string;
  name: string;
  blurb: string; // shown when you choose where to go next
  floorTile: string; wallTile: string; wallFace: string; tableTile: string;
  pool: Record<string, number>; // ordinary enemies and how often each turns up
  boss?: string;
  decor: string[]; // solid furniture pictures (prop_<name>)
  decorChance: number; tableChance: number;
  layout: 'hall' | 'aisles' | 'open'; // how the inner walls are arranged
  gimmick: '' | 'tubs' | 'lights' | 'gift' | 'samples' | 'hats' | 'gold';
  tip?: string; // what is special about this floor
  music: string;
}

const T = (id: string, name: string, blurb: string, o: Partial<ThemeDef>): ThemeDef => ({
  id, name, blurb, floorTile: `tile_${id}_floor`, wallTile: `tile_${id}_wall`, wallFace: `tile_${id}_wallface`, tableTile: 'tile_table',
  pool: {}, decor: ['slotDecor'], decorChance: 0.14, tableChance: 0.22, layout: 'hall', gimmick: '', music: 'lounge', ...o,
});

export const THEMES: Record<string, ThemeDef> = {
  casino: T('casino', 'The Penny Slots', 'Cheap carpet. Cheaper drinks.', { pool: { old: 5, drunk: 5, dealer: 2 }, boss: 'groom', decor: ['slotDecor', 'slotDecor', 'gumball'], gimmick: '' }),
  gift: T('gift', 'The Gift Shop', 'Everything must go. Including you.', { pool: { tourist: 5, plush: 5, old: 2, loanshark: 1 }, boss: 'clawdia', decor: ['shelf', 'shelf', 'giftrack', 'mannequin'], decorChance: 0.1, tableChance: 0.05, layout: 'aisles', gimmick: 'gift', tip: 'Snow globes freeze whoever is near when they smash. You break it, you bought it.', music: 'gift' }),
  spa: T('spa', 'The Spa', 'Relax. That is a threat.', { pool: { towelboy: 5, bather: 4, drunk: 2, waitress: 2 }, boss: 'deeptissue', decor: ['plant', 'plant', 'bamboo', 'lantern'], decorChance: 0.14, tableChance: 0.08, layout: 'open', gimmick: 'tubs', tip: 'Hot tubs heal you, until the water runs out. They also make you slow.', music: 'spa' }),
  drag: T('drag', 'The Drag Brunch', 'Two shows daily. No refunds. No mercy.', { pool: { dancer: 6, bachelorette: 4, waitress: 2, tourist: 1 }, boss: 'anita', decor: ['speaker', 'vanity', 'speaker', 'mirrorball'], decorChance: 0.1, tableChance: 0.16, layout: 'open', gimmick: 'lights', tip: 'Fight in a SPOTLIGHT: +30% damage and double chips. The crowd loves you.', music: 'disco' }),
  highlimit: T('highlimit', 'The High-Limit Room', 'Real money. Real sharks.', { pool: { dealer: 4, highroller: 2, loanshark: 4, waitress: 3 }, boss: 'speeddealer', decor: ['slotDecor', 'goldstatue', 'fishtank'], decorChance: 0.12, tableChance: 0.24, tip: 'LOAN SHARKS take your chips and dive. Beat one and get back double.', music: 'lounge2' }),
  clinic: T('clinic', 'The Wellness Clinic', 'Side effects may include everything.', { pool: { capsule: 5, rep: 3, old: 3, riot: 1 }, boss: 'bigpharma', decor: ['cabinet', 'cabinet', 'drip', 'skeleton'], decorChance: 0.13, tableChance: 0.12, gimmick: 'samples', tip: 'FREE SAMPLES: probably fine! Pharma Reps heal everyone, so get them first.', music: 'clinic' }),
  magic: T('magic', 'The Magic Show', 'Now you see you.', { pool: { rabbit: 4, assistant: 4, statue: 3, elvish: 3 }, boss: 'vanisho', decor: ['magicbox', 'magicbox', 'cannon', 'birdcage'], decorChance: 0.1, tableChance: 0.12, layout: 'open', gimmick: 'hats', tip: 'Walk into a big TOP HAT and pop out of another one.', music: 'magic' }),
  vault: T('vault', 'The Counting Room', 'Where your money lives now.', { pool: { riot: 5, drone: 4, highroller: 1, dealer: 2 }, boss: 'pitboss', decor: ['server', 'goldpile', 'goldpile', 'safe'], decorChance: 0.14, tableChance: 0.1, layout: 'aisles', gimmick: 'gold', tip: 'Shoot the GOLD PILES. That is your money anyway.', music: 'vault' }),
  penthouse: T('penthouse', 'The Penthouse', 'He is home.', { boss: 'bigcasino', decor: ['goldstatue'], music: 'boss0' }),
  rest: T('rest', 'The All-You-Can-Eat Buffet', 'Unlimited crab legs. Limited dignity.', { decor: ['plant'], music: 'rest' }),
  club: T('club', 'The Ballers Club', 'You own it now.', { decor: ['goldstatue'], music: 'rest' }),
  coaster: T('coaster', 'The High Roller Coaster', 'Keep your arms and guns inside the ride.', { decor: ['cactus'], music: 'coaster' }),
};

export const EARLY_POOL = ['gift', 'spa', 'drag'];
export const LATE_POOL = ['highlimit', 'clinic', 'magic'];

// fight = enemies and a boss room; penthouse = the last boss; rest / club = safe; coaster = the ride
export type FloorKind = 'fight' | 'penthouse' | 'rest' | 'club' | 'coaster';

export interface FloorDef {
  kind: FloorKind;
  theme: string;
  title: string;
  objective: string;
  width: number; height: number; // in tiles
  level: number; // enemy level on this floor
  hpMult: number; damageMult: number; // endless mode
  maxBathrooms: number; // D3: up to two
  packs: number; packMin: number; packMax: number; // enemies are finite: nothing respawns
  guards: number; // how many of those packs stand guard over a slot machine, bigger than the rest
  boss?: string;
  sideRooms: number;
  extraMachines: number; // on top of one LUCKY 7s and one GUNSMITH
  partitions: number;
}

// Boss room interior sizes in tiles (the screen shows about 27 x 15).
export const BOSS_ROOM = { doorWidth: 3 };
export const BOSS_ROOMS: Record<string, { width: number; height: number }> = {
  groom: { width: 34, height: 22 },
  clawdia: { width: 36, height: 24 },
  deeptissue: { width: 38, height: 25 },
  anita: { width: 38, height: 24 },
  speeddealer: { width: 38, height: 24 },
  bigpharma: { width: 38, height: 25 },
  vanisho: { width: 38, height: 25 },
  pitboss: { width: 40, height: 26 },
  bigcasino: { width: 42, height: 28 },
};

export const lapOfIndex = (index: number) => Math.floor(index / LAP);
export const stopOf = (index: number) => index % LAP; // 0..10

/** Which themes could be on this floor (more than one = the player gets a say). */
export function themeChoices(index: number, visited: string[]): string[] {
  const s = stopOf(index);
  if (s === 0) return ['casino'];
  if (s <= 3) return EARLY_POOL.filter((t) => !visited.includes(t));
  if (s === 4) return ['rest'];
  if (s <= 7) return LATE_POOL.filter((t) => !visited.includes(t));
  return [s === 8 ? 'vault' : s === 9 ? 'penthouse' : 'club'];
}

/** The first three floors hit softer, so a new player gets far enough to learn something. */
const EASE_IN = [0.56, 0.7, 0.85];

export function floorDef(index: number, theme: string, endless: { hpGrowth: number; damageGrowth: number }): FloorDef {
  const s = stopOf(index), n = index + 1, th = THEMES[theme];
  const past = Math.max(0, index - (LAP - 1));
  const base = {
    theme, title: `Floor ${n} — ${th.name}`, level: [1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9][s] + lapOfIndex(index) * 8,
    hpMult: Math.pow(endless.hpGrowth, past), damageMult: Math.pow(endless.damageGrowth, past) * (EASE_IN[index] ?? 1),
    maxBathrooms: 0, packs: 0, guards: 0, packMin: 3, packMax: 5, sideRooms: 0, extraMachines: 0, partitions: 0, boss: th.boss,
  };
  if (theme === 'rest') return { ...base, kind: 'rest', width: 48, height: 31, objective: 'Nobody will bother you here. Eat, spin, ride the rollercoaster. Elevator when ready' };
  if (theme === 'club') return { ...base, kind: 'club', title: n === LAP ? 'The Roof — The Ballers Club' : `Floor ${n} — The Ballers Club`, width: 50, height: 31, objective: 'It is all yours. CASH OUT at the top, or keep climbing' };
  if (theme === 'penthouse') return { ...base, kind: 'penthouse', width: 62, height: 62, objective: 'One last spin. Then go get him' };
  if (theme === 'coaster') return { ...base, kind: 'coaster', title: th.name, width: 250, height: 28, objective: 'Shoot everything that is not somebody\'s grandma' };
  const size: [number, number] = s === 0 ? [126, 84] : s <= 3 ? [146, 98] : s <= 7 ? [156, 106] : [162, 106];
  const packs = s === 0 ? 14 : Math.round((11 + s) * 1.4);
  return {
    ...base, kind: 'fight', width: size[0], height: size[1], objective: 'Find the BOSS ROOM and clear it to unlock the elevator',
    maxBathrooms: 2, packs, guards: s === 0 ? 1 : 4 + Math.floor(s / 4), packMin: s === 0 ? 4 : 5, packMax: s === 0 ? 6 : s <= 3 ? 7 : 9,
    sideRooms: s === 0 ? 2 : 3, extraMachines: s === 0 ? 3 : 6, partitions: Math.round((size[0] * size[1]) / 260),
  };
}
