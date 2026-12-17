// Playable classes (D14–D16). Their numbers are in balance.ts (KENNY, SLICK, JIMMY).

export interface ClassDef {
  id: string;
  name: string;
  className: string;
  blurb: string;
  how: string[]; // a few short lines for the character select screen
  playable: boolean;
  bane?: string; // boss that is this class's natural enemy
}

export const CLASSES: Record<string, ClassDef> = {
  kenny: { id: 'kenny', name: 'Kenny', className: 'Gambler', blurb: 'Every hit is a jackpot after a kill.', how: ['For 3 seconds after any kill, every hit', 'is a guaranteed critical.', 'Space: a quick parry.', 'Extra loot from the Speed Dealer.'], playable: true, bane: 'speeddealer' },
  slick: { id: 'slick', name: 'Slick', className: 'Counter', blurb: 'FOCUS: soak up shots, then spend them.', how: ['Space: a long ring that absorbs shots', 'into his COUNT. Hold F to burst,', 'hold G to heal. Overuse it on a floor', 'and security comes. Extra loot: Pit Boss.'], playable: true, bane: 'pitboss' },
  jimmy: { id: 'jimmy', name: 'Jimmy', className: 'Addict', blurb: 'Kills build BUZZ. Stop killing and crash.', how: ['Every kill adds BUZZ: more damage,', 'fire rate and speed, up to the floor cap.', 'Getting hit costs buzz. No kills = WITHDRAWAL.', 'Extra loot from Big Pharma.'], playable: true, bane: 'bigpharma' },
};
