// Enemy types (D12, D13) and bosses (D27-D29). Each type has its own behaviour in src/sim/enemies.ts;
// the numbers that drive those behaviours live here.

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  scale: number; // sprite size multiplier
  chips: number; // average chip drop at level 1 (0 = never drops chips)
  jackpot: number; // how much a kill fills the jackpot meter
  boss?: boolean;
  miniBoss?: boolean;
  spawnWeight: number; // 0 = never placed in ordinary packs
  minLevel?: number; // only appears in packs from this floor level up
  bane?: string; // the class this boss is the natural enemy of (that class gets extra loot from it)
  // free-form numbers used by this type's AI
  ai: Record<string, number>;
}

export const LEVEL_SCALING = { hpPerLevel: 0.32, damagePerLevel: 0.11, chipsPerLevel: 0.2 };

export const ENEMIES: Record<string, EnemyDef> = {
  // Slow. Keeps their distance and lobs coins out of a coin bucket (three at a time on later floors).
  old: {
    id: 'old', name: 'Old Timer', hp: 34, speed: 50, radius: 13, scale: 1, chips: 10, jackpot: 8, spawnWeight: 4,
    ai: { range: 290, windup: 0.5, cooldown: 1.8, coinSpeed: 250, coinDamage: 10, tripleFromLevel: 3, tripleArc: 0.5 },
  },
  // Staggers about, then lunges hard and is dazed afterwards.
  drunk: {
    id: 'drunk', name: 'Drunk', hp: 48, speed: 104, radius: 13, scale: 1, chips: 12, jackpot: 10, spawnWeight: 4,
    ai: { lungeRange: 185, windup: 0.42, lungeSpeed: 420, lungeTime: 0.42, dazedTime: 0.9, lungeDamage: 16, wobble: 0.9 },
  },
  // Card Shark: strafes at range and deals fans of cards; every third attack is a long sweeping stream.
  dealer: {
    id: 'dealer', name: 'Card Shark', hp: 40, speed: 92, radius: 12, scale: 1, chips: 14, jackpot: 10, spawnWeight: 3,
    ai: { range: 330, windup: 0.45, cooldown: 2.2, fanCount: 5, fanArc: 0.7, cardSpeed: 250, cardDamage: 8, streamCount: 9, streamGap: 0.09, streamSweep: 0.7, streamSpeed: 300 },
  },
  // Cocktail Waitress: quick, lobs drinks that splash where you are standing and leave a slowing puddle.
  waitress: {
    id: 'waitress', name: 'Cocktail Waitress', hp: 38, speed: 118, radius: 12, scale: 1, chips: 14, jackpot: 10, spawnWeight: 3, minLevel: 2,
    ai: { range: 300, windup: 0.4, cooldown: 2.6, lobDelay: 0.85, splashRadius: 62, splashDamage: 12, puddleTime: 4, puddleTick: 4 },
  },
  // High Roller: a tough elite who throws rings of chips in every direction.
  highroller: {
    id: 'highroller', name: 'High Roller', hp: 150, speed: 66, radius: 15, scale: 1.2, chips: 70, jackpot: 25, spawnWeight: 1, minLevel: 3,
    ai: { range: 380, windup: 0.6, cooldown: 2.8, ringCount: 14, ringSpeed: 190, ringDamage: 9, ringWaves: 2, ringGap: 0.35 },
  },
  // Fast pack that circles and punches. Gets angrier when the groom shouts or dies.
  bachelor: {
    id: 'bachelor', name: 'Bachelor', hp: 40, speed: 136, radius: 12, scale: 1, chips: 12, jackpot: 9, spawnWeight: 0,
    ai: { punchRange: 36, windup: 0.28, cooldown: 0.9, punchDamage: 9, rallySpeed: 1.4, avengeSpeed: 1.25 },
  },
  // Posted outside bathrooms. Ignores you until you get close or attack, then charges with a baton.
  security: {
    id: 'security', name: 'Security', hp: 170, speed: 150, radius: 15, scale: 1.25, chips: 40, jackpot: 20, spawnWeight: 0,
    ai: { aggroRange: 175, leash: 430, batonRange: 46, windup: 0.33, cooldown: 1.0, batonDamage: 22, regen: 20 },
  },

  // ------------------------------------------------------------------ boss rooms

  // Mini boss. Champagne sprays, bouncing corks, rallies his bachelors; below half health he spins and sprays everywhere.
  groom: {
    id: 'groom', name: 'The Groom', hp: 700, speed: 76, radius: 17, scale: 1.4, chips: 140, jackpot: 40, miniBoss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 2.2, phase2Cooldown: 1.5,
      sprayRange: 480, sprayWindup: 0.6, sprayCount: 9, sprayArc: 1.0, spraySpeed: 290, sprayDamage: 10,
      corkWindup: 0.5, corkCount: 3, corkArc: 0.5, corkSpeed: 340, corkDamage: 13, corkBounces: 3,
      rallyCooldown: 8, rallyTime: 4,
      spinWindup: 0.8, spinTime: 3.2, spinGap: 0.085, spinTurn: 0.26, spinArms: 2, spinSpeed: 230, spinDamage: 9,
    },
  },
  // D28 — Speed Dealer. Super fast. The longer you are in his room, the more chips you lose.
  speeddealer: {
    id: 'speeddealer', name: 'THE SPEED DEALER', hp: 950, speed: 250, radius: 15, scale: 1.3, chips: 0, jackpot: 0, boss: true, spawnWeight: 0, bane: 'kenny',
    ai: {
      dartSpeed: 780, dartMin: 200, dartMax: 340, dartPause: 0.28, phase2Pause: 0.16,
      fanCount: 7, fanArc: 0.9, cardSpeed: 330, cardDamage: 10,
      slashRange: 150, slashWindup: 0.3, slashSpeed: 900, slashTime: 0.28, slashDamage: 16,
      shuffleEvery: 4, shuffleWindup: 0.6, shuffleTime: 2.6, shuffleGap: 0.07, shuffleTurn: 0.4, shuffleSpeed: 240, shuffleDamage: 9,
      drainStart: 3, drainGrowth: 0.4, drainMax: 60, // chips per second: start + growth x seconds in the fight
      potReturn: 0.5, // share of the drained chips he drops when beaten
    },
  },
  // D27 — Big Pharma. Debuffer and spell caster; second phase is a giant pharmacist with laser eyes.
  bigpharma: {
    id: 'bigpharma', name: 'BIG PHARMA', hp: 1050, speed: 60, radius: 18, scale: 1.5, chips: 180, jackpot: 0, boss: true, spawnWeight: 0, bane: 'jimmy',
    ai: {
      castCooldown: 1.7, phase2Cooldown: 1.3, blinkEvery: 6, blinkTime: 0.5,
      pillWindup: 0.5, pillBursts: 3, pillGap: 0.4, pillCount: 5, pillArc: 1.1, pillSpeed: 180, pillHoming: 1.3, pillDamage: 9, pillLife: 3.6,
      cloudWindup: 0.5, cloudCount: 3, cloudDelay: 0.9, cloudRadius: 74, cloudTime: 5.5, cloudTick: 5, cloudDamage: 6,
      curseWindup: 0.45, curseSpeed: 460, curseDamage: 8, slowTime: 2.5, weakTime: 6,
      morphTime: 1.6, giantScale: 1.7, giantSpeed: 44,
      laserWindup: 1.0, laserTime: 2.8, laserSpread: 0.85, laserTurn: 0.55, laserDamage: 20, laserWidth: 26, laserLength: 1000,
      sweepTime: 4.4, sweepTurn: 1.45, ringCount: 12, ringSpeed: 170, ringEvery: 1.1,
    },
  },
  // D29 — Pit Boss. Counters wind-up attacks Smash-style. Drops NO chips.
  pitboss: {
    id: 'pitboss', name: 'THE PIT BOSS', hp: 1400, speed: 84, radius: 26, scale: 2.1, chips: 0, jackpot: 0, boss: true, spawnWeight: 0, bane: 'slick',
    ai: {
      attackCooldown: 2.0, phase2Cooldown: 1.2,
      stompWindup: 0.7, stompSpeed: 330, stompRadius: 520, stompDamage: 16, stomp2Delay: 0.45,
      diceWindup: 0.5, diceCount: 9, diceArc: 1.3, diceSpeed: 310, diceDamage: 10, diceBounces: 1,
      chargeWindup: 0.6, chargeSpeed: 520, chargeTime: 0.75, chargeDamage: 22, wallDaze: 1.3,
      rainWindup: 0.5, rainCount: 7, rainDelay: 0.95, rainRadius: 66, rainDamage: 16, rainSpread: 190,
      counterTime: 1.2, counterCooldown: 4.5, counterSightRange: 620, randomCounterEvery: 9,
      reflectDamage: 14, reflectChargedDamage: 32, reflectSpeed: 640,
    },
  },
};
