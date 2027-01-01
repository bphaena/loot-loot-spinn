// Enemy types (D12, D13) and bosses (D27-D29). Each type has its own behaviour in src/sim/enemies.ts;
// the numbers that drive those behaviours live here.

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  scale: number; // sprite size multiplier
  chips: number; // average chip drop on floor 1; grows with the floor's money scale (0 = never drops chips)
  jackpot: number; // how much a kill fills the jackpot meter
  boss?: boolean;
  miniBoss?: boolean;
  spawnWeight: number; // 0 = never placed in ordinary packs
  minLevel?: number; // only appears in packs from this floor level up
  prop?: boolean; // a thing, not a person: never moves, no chips, does not count as a kill
  fly?: boolean; // ignores walls and furniture
  bane?: string; // the class this boss is the natural enemy of (that class gets extra loot from it)
  // free-form numbers used by this type's AI
  ai: Record<string, number>;
}

// Guests multiply in health every floor, because your gun does too. Skip the slot machines and you fall behind.
export const LEVEL_SCALING = { hpGrowth: 1.52, bossHpGrowth: 1.5, damagePerLevel: 0.15, lateDamage: 0.06 };
export const hpScale = (level: number, boss = false): number => Math.pow(boss ? LEVEL_SCALING.bossHpGrowth : LEVEL_SCALING.hpGrowth, level - 1);

/**
 * Bosses roll with the punches: the faster you are already hurting one, the less each extra hit does.
 * It is invisible to an ordinary gun and stops a freak lucky one from ending a fight in two seconds.
 * Up to FREE x GRIT of a boss's health a second counts in full. Past that every hit is worth sharply less, so a
 * good gun wins in half a minute and even a monster build gets to see the fight.
 */
export const BOSS_GRIT = 0.016;
export const BOSS_GRIT_FREE = 1.2;
export const BOSS_GRIT_WALL = 2.2;
export const BOSS_HIT_CAP = 0.03; // and no single hit takes more than this share of a boss's health

/** Damage a hit does to something armoured, until its trick is worked out. Never zero, so nothing can get stuck. */
export const ARMOUR = 0.22;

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
    id: 'highroller', name: 'High Roller', hp: 150, speed: 66, radius: 15, scale: 1.2, chips: 40, jackpot: 25, spawnWeight: 1, minLevel: 3,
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

  // ------------------------------------------------------------------ the gift shop
  // Takes flash photos: get caught in the cone and you are slowed and seeing stars.
  tourist: {
    id: 'tourist', name: 'Tourist', hp: 40, speed: 96, radius: 13, scale: 1, chips: 13, jackpot: 9, spawnWeight: 0,
    ai: { range: 250, windup: 0.7, cooldown: 2.6, cone: 0.55, reach: 290, flashDamage: 9 },
  },
  // Looks like merchandise until you get close. Hops at you. Burst it and two little ones fall out.
  plush: {
    id: 'plush', name: 'Suspicious Plush', hp: 46, speed: 300, radius: 14, scale: 1.15, chips: 14, jackpot: 9, spawnWeight: 0,
    ai: { aggro: 190, hopTime: 0.34, restTime: 0.42, damage: 11, spawn: 2 },
  },
  plushling: {
    id: 'plushling', name: 'Keychain', hp: 12, speed: 210, radius: 8, scale: 0.6, chips: 2, jackpot: 2, spawnWeight: 0,
    ai: { aggro: 600, hopTime: 0.2, restTime: 0.24, damage: 6, spawn: 0 },
  },

  // ------------------------------------------------------------------ the spa
  // Cracks a wet towel from range and yanks you toward him.
  towelboy: {
    id: 'towelboy', name: 'Towel Boy', hp: 42, speed: 112, radius: 12, scale: 1, chips: 13, jackpot: 9, spawnWeight: 0,
    ai: { range: 250, windup: 0.55, cooldown: 1.9, reach: 285, width: 17, damage: 12, pull: 520 },
  },
  // The rubber ring soaks up the first few hits, however big they are. Then he is just a man.
  bather: {
    id: 'bather', name: 'Cannonballer', hp: 58, speed: 78, radius: 15, scale: 1.1, chips: 16, jackpot: 11, spawnWeight: 0,
    ai: { ring: 5, range: 300, windup: 0.6, cooldown: 2.4, rollSpeed: 390, rollTime: 1.25, damage: 15 },
  },

  // ------------------------------------------------------------------ the drag brunch
  // Backup dancers move and attack on the beat, all together. Learn the count.
  dancer: {
    id: 'dancer', name: 'Backup Dancer', hp: 42, speed: 190, radius: 12, scale: 1, chips: 13, jackpot: 9, spawnWeight: 0,
    ai: { bar: 2.4, moveTime: 1.5, throwAt: 2.1, range: 210, count: 3, arc: 0.45, speed: 300, damage: 9 },
  },
  // WOOO! A shout that shoves you away and fires up everyone else.
  bachelorette: {
    id: 'bachelorette', name: 'Bridesmaid', hp: 48, speed: 134, radius: 12, scale: 1, chips: 13, jackpot: 9, spawnWeight: 0,
    ai: { range: 100, windup: 0.5, cooldown: 2.6, reach: 150, damage: 9, rally: 3.2, rallySpeed: 1.35 },
  },

  // ------------------------------------------------------------------ the magic show
  // Never stops hopping, and leaves a lit bomb behind every other hop.
  rabbit: {
    id: 'rabbit', name: 'Stage Rabbit', hp: 34, speed: 330, radius: 11, scale: 0.95, chips: 13, jackpot: 9, spawnWeight: 0,
    ai: { hopTime: 0.28, restTime: 0.38, orbit: 200, bombDelay: 1.05, bombRadius: 60, bombDamage: 14 },
  },
  // Throws knives. Saw her in half and both halves keep coming.
  assistant: {
    id: 'assistant', name: "Magician's Assistant", hp: 52, speed: 104, radius: 12, scale: 1, chips: 15, jackpot: 10, spawnWeight: 0,
    ai: { range: 280, windup: 0.45, cooldown: 1.9, count: 3, arc: 0.24, speed: 400, damage: 9 },
  },
  tophalf: {
    id: 'tophalf', name: 'Top Half', hp: 24, speed: 60, radius: 10, scale: 1, chips: 3, jackpot: 4, spawnWeight: 0,
    ai: { range: 320, windup: 0.4, cooldown: 1.5, count: 1, arc: 0, speed: 420, damage: 9 },
  },
  bottomhalf: {
    id: 'bottomhalf', name: 'Bottom Half', hp: 22, speed: 196, radius: 10, scale: 1, chips: 3, jackpot: 4, spawnWeight: 0,
    ai: { punchRange: 32, windup: 0.26, cooldown: 0.8, damage: 9 },
  },
  // A silver street performer. Only moves when you are NOT aiming at them.
  statue: {
    id: 'statue', name: 'Living Statue', hp: 105, speed: 285, radius: 13, scale: 1.1, chips: 22, jackpot: 13, spawnWeight: 0,
    ai: { view: 0.62, reach: 34, damage: 20, cooldown: 1.1 },
  },
  // Off-brand King. Sings wavy notes and has dangerous hips.
  elvish: {
    id: 'elvish', name: 'Off-Brand King', hp: 60, speed: 92, radius: 13, scale: 1.05, chips: 17, jackpot: 11, spawnWeight: 0,
    ai: { range: 330, windup: 0.5, cooldown: 2.3, notes: 5, gap: 0.16, speed: 210, wave: 2.6, damage: 9, hipRange: 95, hipReach: 130, hipDamage: 14 },
  },

  // ------------------------------------------------------------------ the clinic
  // Runs from you and heals everybody else. Get them first.
  rep: {
    id: 'rep', name: 'Pharma Rep', hp: 38, speed: 126, radius: 12, scale: 1, chips: 20, jackpot: 12, spawnWeight: 0,
    ai: { reach: 340, heal: 0.075, flee: 260, cooldown: 2.8, speed: 260, damage: 8 },
  },
  // A mascot. When he pops, pills go everywhere (you can parry them).
  capsule: {
    id: 'capsule', name: 'Cappy the Capsule', hp: 46, speed: 128, radius: 14, scale: 1.05, chips: 14, jackpot: 9, spawnWeight: 0,
    ai: { punchRange: 32, windup: 0.32, cooldown: 1.0, damage: 11, burst: 9, burstSpeed: 200, burstDamage: 9 },
  },

  // ------------------------------------------------------------------ the counting room
  // The shield stops everything from the front. Get round him, parry his bash, or blow him up.
  riot: {
    id: 'riot', name: 'Riot Guard', hp: 95, speed: 84, radius: 15, scale: 1.2, chips: 24, jackpot: 14, spawnWeight: 0,
    ai: { turn: 1.7, arc: 1.05, bashRange: 60, windup: 0.5, cooldown: 1.5, dash: 460, dashTime: 0.22, damage: 19 },
  },
  // Flies over walls, paints a line on you, then shoots along it.
  drone: {
    id: 'drone', name: 'Eye in the Sky', hp: 32, speed: 150, radius: 12, scale: 1, chips: 15, jackpot: 10, spawnWeight: 0, fly: true,
    ai: { range: 300, windup: 0.85, cooldown: 1.8, speed: 720, damage: 14 },
  },

  // ------------------------------------------------------------------ the high-limit room
  // Swims under the carpet, bites, takes a cut of your chips. Beat him and get back double.
  loanshark: {
    id: 'loanshark', name: 'Loan Shark', hp: 74, speed: 225, radius: 14, scale: 1.15, chips: 20, jackpot: 13, spawnWeight: 0,
    ai: { biteRange: 105, windup: 0.42, leapSpeed: 430, leapTime: 0.38, flop: 1.5, damage: 15, steal: 0.08, minSteal: 25 },
  },

  // ------------------------------------------------------------------ things
  dripbag: { id: 'dripbag', name: 'Drip Bag', hp: 14, speed: 0, radius: 13, scale: 1, chips: 0, jackpot: 0, spawnWeight: 0, prop: true, ai: {} },
  decoy: { id: 'decoy', name: '?', hp: 1, speed: 0, radius: 15, scale: 1.3, chips: 0, jackpot: 0, spawnWeight: 0, prop: true, ai: { doves: 9, doveSpeed: 200, doveDamage: 10 } },
  target: { id: 'target', name: 'Cutout', hp: 1, speed: 0, radius: 16, scale: 1, chips: 0, jackpot: 0, spawnWeight: 0, prop: true, fly: true, ai: {} },

  // ------------------------------------------------------------------ boss rooms

  // Mini boss. Champagne sprays, bouncing corks, rallies his bachelors; below half health he spins and sprays everywhere.
  groom: {
    id: 'groom', name: 'THE GROOM', hp: 2300, speed: 76, radius: 17, scale: 1.4, chips: 0, jackpot: 40, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 2.2, phase2Cooldown: 1.5,
      sprayRange: 480, sprayWindup: 0.6, sprayCount: 9, sprayArc: 1.0, spraySpeed: 290, sprayDamage: 10,
      corkWindup: 0.5, corkCount: 3, corkArc: 0.5, corkSpeed: 340, corkDamage: 13, corkBounces: 3,
      rallyCooldown: 8, rallyTime: 4, guests: 3,
      toastWindup: 0.6, toastRows: 6, toastGap: 190, toastDelay: 0.85, toastBeat: 0.26, toastDamage: 14, // a wall of glasses with one gap
      rocketWindup: 0.9, rocketSpeed: 560, rocketBounces: 4, rocketDamage: 14, puddleEvery: 0.1, puddleRadius: 30, puddleTime: 4, puddleTick: 4, dizzy: 2.4, // rides the bottle off the walls
      bouquetEvery: 5, bouquetWindup: 0.6, bouquetMin: 150, bouquetMax: 300, bouquetTime: 2.1, bouquetRadius: 62, bouquetStun: 1.6, petals: 14, petalSpeed: 190, petalDamage: 10, // catch it
    },
  },
  // D28 — Speed Dealer. Super fast. The longer you are in his room, the more chips you lose.
  speeddealer: {
    id: 'speeddealer', name: 'THE SPEED DEALER', hp: 3400, speed: 250, radius: 15, scale: 1.3, chips: 0, jackpot: 0, boss: true, spawnWeight: 0, bane: 'kenny',
    ai: {
      dartSpeed: 780, dartMin: 200, dartMax: 340, dartPause: 0.28, phase2Pause: 0.16,
      fanCount: 7, fanArc: 0.9, cardSpeed: 330, cardDamage: 10,
      slashRange: 150, slashWindup: 0.3, slashSpeed: 900, slashTime: 0.28, slashDamage: 16,
      dealAfter: 5, dealWindup: 0.7, dealSpeed: 1150, dealPasses: 3, dealEvery: 44, dealGap: 185, dealCard: 330, dealDamage: 9, crash: 2.4, // THE DEAL
      anteEvery: 10, anteMin: 40, anteWindup: 0.45, anteShare: 0.4, anteRadius: 78, antePay: 1.5, anteTime: 4.6, anteBeat: 0.85, anteStun: 0.9, // your money in a circle: stand in it antePay seconds to get it all
      drainStart: 5, drainGrowth: 0.6, drainMax: 90, // chips per second: start + growth x seconds in the fight
      potReturn: 0.5, // share of the drained chips he drops when beaten
    },
  },
  // D27 — Big Pharma. Debuffer and spell caster; second phase is a giant pharmacist with laser eyes.
  bigpharma: {
    id: 'bigpharma', name: 'BIG PHARMA', hp: 2900, speed: 60, radius: 18, scale: 1.5, chips: 0, jackpot: 40, boss: true, spawnWeight: 0, bane: 'jimmy',
    ai: {
      dripHeal: 0.001, castCooldown: 2.1, phase2Cooldown: 1.9, blinkEvery: 7, blinkTime: 0.5,
      pillWindup: 0.5, pillBursts: 3, pillGap: 0.4, pillCount: 5, pillArc: 1.1, pillSpeed: 180, pillHoming: 0.9, pillDamage: 7, pillLife: 3.6,
      cloudWindup: 0.5, cloudCount: 3, cloudDelay: 0.9, cloudRadius: 74, cloudTime: 5.5, cloudTick: 4, cloudDamage: 6,
      curseWindup: 0.45, curseSpeed: 460, curseDamage: 8, slowTime: 2.5, weakTime: 6,
      morphTime: 1.6, giantScale: 1.7, giantSpeed: 44,
      laserWindup: 1.15, laserTime: 2.6, laserSpread: 0.85, laserTurn: 0.5, laserDamage: 12, laserWidth: 26, laserLength: 1000,
      sweepTime: 4.4, sweepTurn: 1.3, capsuleEvery: 0.8, capsuleSpeed: 190,
      doses: 3, doseGap: 1.15, doseDelay: 1.15, doseDamage: 12, // TAKE ONE DAILY
    },
  },
  // D29 — Pit Boss. Counters wind-up attacks Smash-style. Drops NO chips.
  pitboss: {
    id: 'pitboss', name: 'THE PIT BOSS', hp: 4400, speed: 84, radius: 26, scale: 2.1, chips: 0, jackpot: 0, boss: true, spawnWeight: 0, bane: 'slick',
    ai: {
      attackCooldown: 2.0, phase2Cooldown: 1.2,
      stompWindup: 0.7, stompSpeed: 330, stompRadius: 520, stompDamage: 16, stomp2Delay: 0.45,
      diceWindup: 0.5, diceCount: 9, diceArc: 1.3, diceSpeed: 310, diceDamage: 10, diceBounces: 1,
      chargeWindup: 0.6, chargeSpeed: 520, chargeTime: 0.75, chargeDamage: 22, wallDaze: 1.3,
      rainWindup: 0.5, rainCount: 7, rainDelay: 0.95, rainRadius: 66, rainDamage: 16, rainSpread: 190,
      crapsWindup: 0.55, crapsRows: 2, crapsGap: 0.75, crapsSpeed: 290, crapsHole: 150,
      safeEvery: 15, safeDice: 0.75, safeWindup: 0.5, safeTime: 2.4, safeSpeed: 250, safeDelay: 0.7, safeRadius: 92, safeDamage: 22, safeStun: 1.8, // bring him under it
      counterTime: 1.2, counterCooldown: 4.5, counterSightRange: 620, randomCounterEvery: 9,
      reflectDamage: 14, reflectChargedDamage: 32, reflectSpeed: 640,
    },
  },
  // The claw machine that ate the gift shop. Armoured: only a coin opens her up.
  clawdia: {
    id: 'clawdia', name: 'CLAWDIA', hp: 3000, speed: 46, radius: 30, scale: 1, chips: 0, jackpot: 40, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.5, phase2Cooldown: 0.95, openTime: 5.5, reopen: 2.5,
      clawTrack: 0.95, clawRadius: 62, clawDamage: 16, clawGap: 0.62,
      ballWindup: 0.45, capsules: 4, ballSpeed: 210, ballDamage: 10,
      plushWindup: 0.6, plushCount: 2, plushMax: 4,
      tiltWindup: 0.7, tiltRows: 4, tiltGap: 0.95, tiltSpeed: 270, tiltHole: 160, // every ball rolls across the room
    },
  },
  // A very large masseur. Steam armour until his charge carries him through a cold pool.
  deeptissue: {
    id: 'deeptissue', name: 'DEEP TISSUE', hp: 3000, speed: 82, radius: 24, scale: 1.9, chips: 0, jackpot: 40, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.6, phase2Cooldown: 1.05, chargeWindup: 0.65, chargeSpeed: 540, chargeTime: 0.95, chargeDamage: 20,
      shockStun: 2.2, openTime: 6.5,
      stoneWindup: 0.5, stones: 5, stoneDelay: 0.95, stoneRadius: 58, stoneDamage: 14, stoneTime: 4, stoneTick: 6,
      slamWindup: 0.65, slamSpeed: 330, slamReach: 480, slamDamage: 15,
      towelWindup: 0.4, towelBeats: 4, towelGap: 0.8, towelThick: 88, towelSpace: 215, towelDelay: 0.95, towelDamage: 12, // stripes, down then across
      saunaEvery: 6, saunaWindup: 0.5, saunaTime: 2.6, saunaDamage: 24, // only the cold pools are safe
    },
  },
  // Headliner. Dazzling (armoured) unless she is standing in the spotlight. She cannot bear anyone else in it.
  anita: {
    id: 'anita', name: 'ANITA JACKPOT', hp: 2700, speed: 120, radius: 17, scale: 1.45, chips: 0, jackpot: 40, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.65, phase2Cooldown: 1.3, stealEvery: 5, stealSpeed: 760, stage: 4.2, lightRadius: 92, lightMove: 7,
      heelWindup: 0.45, heelCount: 5, heelArc: 0.8, heelSpeed: 340, heelDamage: 11,
      dropWindup: 0.7, dropSpeed: 340, dropReach: 460, dropDamage: 16,
      boaWindup: 0.5, boaCount: 12, boaGap: 0.06, boaSweep: 2.2, boaSpeed: 270, boaDamage: 9,
      songWindup: 0.45, beats: 5, beatGap: 0.8, beatDelay: 0.8, square: 132, songDamage: 11, // the dance floor
    },
  },
  // Three of him, one of them any good.
  vanisho: {
    id: 'vanisho', name: 'THE GREAT VANISHO', hp: 3600, speed: 90, radius: 16, scale: 1.35, chips: 0, jackpot: 40, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.3, phase2Cooldown: 0.85, shellEvery: 4, shellTime: 2.3, shellRadius: 165, guessTime: 4.2, foundStun: 3,
      cardWindup: 0.4, cages: 2, cageGap: 1.1, cageCards: 30, cageHole: 4, cageRadius: 270, cageSpeed: 215, cageWait: 0.6, cardDamage: 10, // cards that close in on you
      swordWindup: 0.4, swords: 9, swordSpace: 58, swordGap: 0.75, swordWait: 0.85, // a row of hanging swords
      doveWindup: 0.5, doves: 5, doveArc: 1.6, doveSpeed: 190, doveHoming: 1.5, doveDamage: 10, doveLife: 3.4,
      knifeWindup: 0.5, knives: 9, knifeGap: 0.07, knifeSpeed: 520, knifeDamage: 11,
      hatWindup: 0.5, hats: 4, hatRadius: 64, hatDelay: 1, hatDamage: 16,
    },
  },
  // The man himself. Three phases: the bodyguards, the roulette floor, and the machine.
  bigcasino: {
    id: 'bigcasino', name: 'BIG CASINO', hp: 10500, speed: 84, radius: 24, scale: 1.9, chips: 0, jackpot: 0, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.5, phase2Cooldown: 1.2, phase3Cooldown: 1.0, guards: 2, guardEvery: 18,
      cigarWindup: 0.5, cigars: 4, cigarRadius: 60, cigarDelay: 0.9, cigarDamage: 14, cigarTime: 5, cigarTick: 7,
      bagWindup: 0.5, bags: 7, bagArc: 1.2, bagSpeed: 300, bagDamage: 11, bagBounces: 2,
      caneWindup: 0.45, caneSpeed: 760, caneTime: 0.32, caneDamage: 20,
      stompWindup: 0.6, stompSpeed: 340, stompReach: 560, stompDamage: 16,
      callTime: 5.2, warnTime: 1.6, wrongDamage: 20, wrongStun: 3,
      morphTime: 2.6, reelTime: 2.0, malfunction: 5,
      bombs: 9, bombRadius: 62, bombDelay: 1.0, bombDamage: 16, laserTime: 3, laserTurn: 1.1, laserDamage: 20, laserWidth: 24, laserLength: 1100,
      ringDamage: 14, coinSpeed: 280, coinDamage: 11, fallRows: 5, fallGap: 0.75, fallHole: 145, lineBeats: 5, lineGap: 0.75, lineDelay: 0.9,
      dealRows: 2, dealGap: 0.9, dealSpeed: 270, dealHole: 160,
      plinkoWaves: 2, plinkoGap: 1.6, plinkoSpace: 300, plinkoRow: 118, plinkoStep: 72, plinkoBeat: 0.22, plinkoDelay: 0.9, plinkoRadius: 50, plinkoDamage: 15, // THE BIG DROP
    },
  },
  // SUPER BOSS. Only shows up if you pull the wrong lever.
  bandit: {
    id: 'bandit', name: 'THE ONE-ARMED BANDIT', hp: 5200, speed: 88, radius: 28, scale: 1, chips: 0, jackpot: 0, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 1.2, pullEvery: 4, pullTime: 1.7, jamShare: 0.07, jamStun: 4,
      sprayWindup: 0.45, sprayTime: 1.5, sprayGap: 0.06, spraySweep: 1.1, spraySpeed: 330, sprayDamage: 10,
      stompWindup: 0.6, stompSpeed: 340, stompReach: 460, stompDamage: 17,
      reelWindup: 0.5, reels: 3, reelSpeed: 300, reelDamage: 14, reelBounces: 4,
      payouts: 4, payGap: 0.95, payDelay: 0.9, jackpotSpeed: 240, jackpotDamage: 15,
    },
  },
};
