// Enemy types (D12, D13). Each type has its own behaviour in src/sim/enemies.ts;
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
  spawnWeight: number; // 0 = never randomly spawned
  // free-form numbers used by this type's AI
  ai: Record<string, number>;
}

export const LEVEL_SCALING = { hpPerLevel: 0.3, damagePerLevel: 0.15, chipsPerLevel: 0.25 };

export const ENEMIES: Record<string, EnemyDef> = {
  // Slow. Keeps their distance and lobs coins out of a coin bucket.
  old: {
    id: 'old', name: 'Old Timer', hp: 32, speed: 46, radius: 13, scale: 1, chips: 12, jackpot: 8, spawnWeight: 5,
    ai: { range: 270, windup: 0.5, cooldown: 2.0, coinSpeed: 210, coinDamage: 8 },
  },
  // Staggers about, then lunges hard and is dazed afterwards.
  drunk: {
    id: 'drunk', name: 'Drunk', hp: 44, speed: 88, radius: 13, scale: 1, chips: 15, jackpot: 10, spawnWeight: 4,
    ai: { lungeRange: 165, windup: 0.45, lungeSpeed: 350, lungeTime: 0.42, dazedTime: 1.0, lungeDamage: 13, wobble: 0.9 },
  },
  // Fast pack that circles and punches. Gets angrier when the groom shouts or dies.
  bachelor: {
    id: 'bachelor', name: 'Bachelor', hp: 36, speed: 122, radius: 12, scale: 1, chips: 14, jackpot: 9, spawnWeight: 0,
    ai: { punchRange: 36, windup: 0.3, cooldown: 1.0, punchDamage: 7, rallySpeed: 1.4, avengeSpeed: 1.25 },
  },
  // Mini boss. Sprays champagne in a cone and rallies his bachelors.
  groom: {
    id: 'groom', name: 'The Groom', hp: 520, speed: 68, radius: 17, scale: 1.4, chips: 140, jackpot: 40, miniBoss: true, spawnWeight: 0,
    ai: { sprayRange: 400, sprayWindup: 0.65, sprayCooldown: 3.4, sprayCount: 7, sprayArc: 0.9, spraySpeed: 270, sprayDamage: 9, rallyCooldown: 8, rallyTime: 4, partySize: 4 },
  },
  // Posted outside bathrooms. Ignores you until you get close or attack, then charges with a baton.
  security: {
    id: 'security', name: 'Security', hp: 150, speed: 138, radius: 15, scale: 1.25, chips: 40, jackpot: 20, spawnWeight: 0,
    ai: { aggroRange: 175, leash: 430, batonRange: 46, windup: 0.35, cooldown: 1.1, batonDamage: 18, regen: 20 },
  },
  // D29 — boss. Counters wind-up attacks Smash-style. Drops NO chips.
  pitboss: {
    id: 'pitboss', name: 'THE PIT BOSS', hp: 1100, speed: 78, radius: 26, scale: 2.1, chips: 0, jackpot: 0, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 2.4, phase2Cooldown: 1.5,
      stompWindup: 0.75, stompSpeed: 310, stompRadius: 440, stompDamage: 15,
      diceWindup: 0.5, diceCount: 7, diceArc: 1.1, diceSpeed: 300, diceDamage: 9,
      chargeWindup: 0.65, chargeSpeed: 430, chargeTime: 0.7, chargeDamage: 18,
      counterTime: 1.2, counterCooldown: 4.5, counterSightRange: 560, randomCounterEvery: 9,
      reflectDamage: 14, reflectChargedDamage: 32, reflectSpeed: 640,
    },
  },
};
