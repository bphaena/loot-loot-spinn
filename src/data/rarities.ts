// D24 — the nine rarity tiers, lowest to highest.
// Every number here is a tuning knob.

export interface RarityDef {
  id: string;
  name: string;
  color: number; // main colour
  color2?: number; // second colour (Chippy is green AND white)
  glow: boolean;
  glowStrength?: number; // 1 = full glow (default), lower = softer
  statMult: number; // multiplies the weapon's base stats
  slots: number; // trait slots a fresh item of this rarity has
  dropWeight: number; // relative chance when loot is rolled
  spinCostMult: number; // gear slot machine price multiplier
  chipValue: number; // what the item is "worth" in chips
}

export const RARITIES: RarityDef[] = [
  { id: 'grey', name: 'Grey', color: 0x9a9a9a, glow: false, statMult: 1.0, slots: 1, dropWeight: 60, spinCostMult: 1, chipValue: 50 },
  { id: 'blue', name: 'Blue', color: 0x4a8cff, glow: false, statMult: 1.15, slots: 1, dropWeight: 25, spinCostMult: 1.5, chipValue: 120 },
  { id: 'orange', name: 'Orange', color: 0xff9a2e, glow: false, statMult: 1.3, slots: 2, dropWeight: 9, spinCostMult: 2.25, chipValue: 300 },
  { id: 'red', name: 'Red', color: 0xff3b3b, glow: false, statMult: 1.5, slots: 2, dropWeight: 4, spinCostMult: 3.5, chipValue: 700 },
  { id: 'gold', name: 'Gold', color: 0xffd23e, glow: false, statMult: 1.75, slots: 3, dropWeight: 1.5, spinCostMult: 5, chipValue: 1500 },
  // Heavenly was called "White" and sat below Gold in the original brief; the owner renamed it and moved it above Gold.
  { id: 'heavenly', name: 'Heavenly', color: 0xffffff, color2: 0xfff0b0, glow: true, glowStrength: 0.55, statMult: 2.05, slots: 3, dropWeight: 0.4, spinCostMult: 7, chipValue: 4000 },
  { id: 'prismatic', name: 'Prismatic', color: 0x2ee6d6, glow: true, statMult: 2.5, slots: 4, dropWeight: 0.08, spinCostMult: 10, chipValue: 10000 },
  { id: 'darkmatter', name: 'Dark Matter', color: 0x1a1022, color2: 0x8a4dff, glow: true, statMult: 3.1, slots: 5, dropWeight: 0.015, spinCostMult: 14, chipValue: 25000 },
  // Chippy: same power as Dark Matter, worth 10x the chips, very rare, skin made of chips.
  { id: 'chippy', name: 'Chippy', color: 0x35d455, color2: 0xffffff, glow: true, statMult: 3.1, slots: 5, dropWeight: 0.003, spinCostMult: 14, chipValue: 250000 },
];

export const RARITY_DARK_MATTER = 7;
export const RARITY_CHIPPY = 8;
