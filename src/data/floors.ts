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
  casino: T('casino', 'The Penny Slots', 'Cheap carpet. Cheaper drinks.', { pool: { old: 5, drunk: 5, dealer: 2 }, boss: 'groom', gimmick: '' }),
  gift: T('gift', 'The Gift Shop', 'Everything must go. Including you.', { pool: { tourist: 5, plush: 5, old: 2, loanshark: 1 }, boss: 'clawdia', decor: ['shelf', 'shelf', 'giftrack'], decorChance: 0.1, tableChance: 0.05, layout: 'aisles', gimmick: 'gift', tip: 'Snow globes freeze whoever is near when they smash. You break it, you bought it.', music: 'gift' }),
  spa: T('spa', 'The Spa', 'Relax. That is a threat.', { pool: { towelboy: 5, bather: 4, drunk: 2, waitress: 2 }, boss: 'deeptissue', decor: ['plant', 'plant', 'bamboo'], decorChance: 0.14, tableChance: 0.08, layout: 'open', gimmick: 'tubs', tip: 'Hot tubs heal you, until the water runs out. They also make you slow.', music: 'spa' }),
  drag: T('drag', 'The Drag Brunch', 'Two shows daily. No refunds. No mercy.', { pool: { dancer: 6, bachelorette: 4, waitress: 2, tourist: 1 }, boss: 'anita', decor: ['speaker', 'vanity', 'speaker'], decorChance: 0.1, tableChance: 0.16, layout: 'open', gimmick: 'lights', tip: 'Fight in a SPOTLIGHT: +30% damage and double chips. The crowd loves you.', music: 'disco' }),
  highlimit: T('highlimit', 'The High-Limit Room', 'Real money. Real sharks.', { pool: { dealer: 4, highroller: 2, loanshark: 4, waitress: 3 }, boss: 'speeddealer', decor: ['slotDecor', 'goldstatue'], decorChance: 0.12, tableChance: 0.24, tip: 'LOAN SHARKS take your chips and dive. Beat one and get back double.', music: 'lounge2' }),
  clinic: T('clinic', 'The Wellness Clinic', 'Side effects may include everything.', { pool: { capsule: 5, rep: 3, old: 3, riot: 1 }, boss: 'bigpharma', decor: ['cabinet', 'cabinet', 'drip'], decorChance: 0.13, tableChance: 0.12, gimmick: 'samples', tip: 'FREE SAMPLES: probably fine! Pharma Reps heal everyone, so get them first.', music: 'clinic' }),
  magic: T('magic', 'The Magic Show', 'Now you see you.', { pool: { rabbit: 4, assistant: 4, statue: 3, elvish: 3 }, boss: 'vanisho', decor: ['magicbox', 'magicbox', 'cannon'], decorChance: 0.1, tableChance: 0.12, layout: 'open', gimmick: 'hats', tip: 'Walk into a big TOP HAT and pop out of another one.', music: 'magic' }),
  vault: T('vault', 'The Counting Room', 'Where your money lives now.', { pool: { riot: 5, drone: 4, highroller: 1, dealer: 2 }, boss: 'pitboss', decor: ['server', 'goldpile', 'goldpile'], decorChance: 0.14, tableChance: 0.1, layout: 'aisles', gimmick: 'gold', tip: 'Shoot the GOLD PILES. That is your money anyway.', music: 'vault' }),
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
  boss?: string;
  sideRooms: number;
  extraMachines: number; // on top of one LUCKY 7s and one GUNSMITH
  partitions: number;
}

// Boss room interior sizes in tiles (the screen shows about 27 x 15).
export const BOSS_ROOM = { doorWidth: 3 };
export const BOSS_ROOMS: Record<string, { width: number; height: number }> = {
  groom: { width: 24, height: 16 },
  clawdia: { width: 26, height: 17 },
  deeptissue: { width: 28, height: 18 },
  anita: { width: 28, height: 17 },
  speeddealer: { width: 28, height: 18 },
  bigpharma: { width: 28, height: 18 },
  vanisho: { width: 28, height: 18 },
  pitboss: { width: 28, height: 18 },
  bigcasino: { width: 30, height: 20 },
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

/** The first floors hit softer: you are still learning the place. */
const EASE_IN = [0.8, 0.72, 0.78, 0.86];

export function floorDef(index: number, theme: string, endless: { hpGrowth: number; damageGrowth: number }): FloorDef {
  const s = stopOf(index), n = index + 1, th = THEMES[theme];
  const past = Math.max(0, index - (LAP - 1));
  const base = {
    theme, title: `Floor ${n} — ${th.name}`, level: [1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9][s] + lapOfIndex(index) * 8,
    hpMult: Math.pow(endless.hpGrowth, past), damageMult: Math.pow(endless.damageGrowth, past) * (index < 4 ? EASE_IN[index] : 1),
    maxBathrooms: 0, packs: 0, packMin: 3, packMax: 5, sideRooms: 0, extraMachines: 0, partitions: 0, boss: th.boss,
  };
  if (theme === 'rest') return { ...base, kind: 'rest', width: 34, height: 22, objective: 'Nobody will bother you here. Eat, spin, ride the rollercoaster. Elevator when ready' };
  if (theme === 'club') return { ...base, kind: 'club', title: n === LAP ? 'The Roof — The Ballers Club' : `Floor ${n} — The Ballers Club`, width: 36, height: 22, objective: 'It is all yours. CASH OUT at the top, or keep climbing' };
  if (theme === 'penthouse') return { ...base, kind: 'penthouse', width: 44, height: 46, objective: 'One last spin. Then go get him' };
  if (theme === 'coaster') return { ...base, kind: 'coaster', title: th.name, width: 250, height: 28, objective: 'Shoot everything that is not somebody\'s grandma' };
  const size: [number, number] = s === 0 ? [70, 46] : s <= 3 ? [78, 52] : s <= 7 ? [84, 56] : [86, 56];
  const packs = s === 0 ? 6 : 6 + s;
  return {
    ...base, kind: 'fight', width: size[0], height: size[1], objective: 'Find the BOSS ROOM and clear it to unlock the elevator',
    maxBathrooms: 2, packs, packMin: 3, packMax: s === 0 ? 4 : s <= 3 ? 5 : 6,
    sideRooms: s === 0 ? 1 : 2, extraMachines: s === 0 ? 1 : 2, partitions: Math.round((size[0] * size[1]) / 300),
  };
}
