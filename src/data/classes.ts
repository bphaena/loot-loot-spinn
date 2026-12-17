// Playable classes (D14–D16). Only Kenny is playable in Milestone 1;
// Slick and Jimmy are listed so the rest of the game already knows they exist.

export interface ClassDef {
  id: string;
  name: string;
  className: string;
  blurb: string;
  playable: boolean;
  bane?: string; // boss that is this class's natural enemy
}

export const CLASSES: Record<string, ClassDef> = {
  kenny: { id: 'kenny', name: 'Kenny', className: 'Gambler', blurb: 'Every hit is a jackpot after a kill.', playable: true, bane: 'speeddealer' },
  slick: { id: 'slick', name: 'Slick', className: 'Counter', blurb: 'Kills per floor give buffs. Kill fast!', playable: false, bane: 'pitboss' },
  jimmy: { id: 'jimmy', name: 'Jimmy', className: 'Addict', blurb: 'Boosts perma stack.', playable: false, bane: 'bigpharma' },
};
