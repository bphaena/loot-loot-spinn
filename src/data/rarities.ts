// D24 — the nine rarity tiers, lowest to highest.
// Every number here is a tuning knob.

export interface RarityDef {
  id: string;
  name: string;
  color: number; // main colour
  color2?: number; // second colour (Chippy is green AND white)
  glow: boolean;
  glowStrength?: number; // 1 = full glow (default), lower = softer
  statMult: number; // multiplies the weapon's base damage
  chipValue: number; // what the item is "worth" in chips
}

export const RARITIES: RarityDef[] = [
  { id: 'grey', name: 'Grey', color: 0x9a9a9a, glow: false, statMult: 1.0, chipValue: 50 },
  { id: 'blue', name: 'Blue', color: 0x4a8cff, glow: false, statMult: 1.2, chipValue: 120 },
  { id: 'orange', name: 'Orange', color: 0xff9a2e, glow: false, statMult: 1.42, chipValue: 300 },
  { id: 'red', name: 'Red', color: 0xff3b3b, glow: false, statMult: 1.68, chipValue: 700 },
  { id: 'gold', name: 'Gold', color: 0xffd23e, glow: false, statMult: 1.98, chipValue: 1500 },
  // Heavenly was called "White" and sat below Gold in the original brief; the owner renamed it and moved it above Gold.
  { id: 'heavenly', name: 'Heavenly', color: 0xffffff, color2: 0xfff0b0, glow: true, glowStrength: 0.55, statMult: 2.35, chipValue: 4000 },
  { id: 'prismatic', name: 'Prismatic', color: 0x2ee6d6, glow: true, statMult: 2.8, chipValue: 10000 },
  { id: 'darkmatter', name: 'Dark Matter', color: 0x1a1022, color2: 0x8a4dff, glow: true, statMult: 3.4, chipValue: 25000 },
  // Chippy: same power as Dark Matter, worth 10x the chips, very rare, skin made of chips.
  { id: 'chippy', name: 'Chippy', color: 0x35d455, color2: 0xffffff, glow: true, statMult: 3.4, chipValue: 250000 },
];

export const RARITY_DARK_MATTER = 7;
export const RARITY_CHIPPY = 8;

/** The colour to write a rarity's name in (Dark Matter's own colour is too dark to read). */
export const rarityInk = (r: number): number => (r === RARITY_DARK_MATTER ? 0x9a5dff : RARITIES[r].color);

// How good a rolled part or gun is depends on the FLOOR, not on being lucky: every run climbs the same
// ladder, and luck only nudges it. That keeps luck deciding HOW you play, not how well.
export const TIER_ROLL = {
  base: 0.35, // average rarity on floor 1
  perFloor: 0.52, // ...and how much it rises each floor
  spread: 0.95, // how far a single roll can land from the average
  spikeChance: 0.07, // chance of a roll landing well above
  spikeSize: 1.8,
  max: 7,
  chippyChance: 0.08, // a Dark Matter result has this chance of being Chippy instead
};
