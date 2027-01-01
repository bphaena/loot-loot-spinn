// Places that do something: the boss room door, side rooms and their games, the roulette floor,
// hot tubs, steam vents, spotlights, top hats.

import { DROPS, econ, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { lightRadius, SIDE_GAMES } from '../data/rooms';
import { THEMES } from '../data/floors';
import { curtain, spawnEnemy, sound } from './ai';
import { houseLoses } from './bosses';
import { blocked, bossPick, charmPick, damagePlayer, dist, healPlayer, rngOf, spawnPickup, spawnPrize, zoneAt } from './core';
import { charmTier } from './charms';
import { center, inBossRoom, sideRoomAt, tileAtWorld, tileHeight } from './map';
import type { Rng } from './rng';
import { T_SIDE, T_SOLID, type Enemy, type Player, type Roulette, type SideRoom, type World } from './types';

/** The boss fight starts when a player walks properly into the boss room. The doorway seals until it is over. */
export function stepBossRoom(w: World, dt: number): void {
  const f = w.floor, br = f.bossRoom;
  if (!br || f.objectiveDone) return;
  if (f.bossAwake) { f.fightT += dt; return; }
  const first = w.players.find((p) => !p.dead && inBossRoom(f, p.x, p.y) && p.y < (br.ty + br.th - 1) * TILE);
  if (!first) return;
  f.bossAwake = true; f.fightT = 0;
  for (const i of f.gate) f.tiles[i] = T_SOLID;
  f.gateClosed = true;
  // nobody gets left outside
  for (const p of w.players) if (!p.dead && p !== first && !inBossRoom(f, p.x, p.y)) { p.x = first.x; p.y = first.y; p.menu = null; }
  const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss);
  for (const e of w.enemies) if (e.bossRoom) e.angry = true;
  w.events.push({ type: 'bossRoomEntered', boss: boss?.type ?? 'groom' });
}

/** Safety net: during a boss fight or a challenge room, a player with no spare ammo gets an ammo box now and then. */
export function stepDirector(w: World, dt: number): void {
  const f = w.floor;
  const fighting = (p: Player) => (f.bossAwake && !f.objectiveDone && inBossRoom(f, p.x, p.y)) || sideRoomAt(f, p.x, p.y)?.state === 'active';
  if (!w.players.some((p) => !p.dead && fighting(p))) return;
  f.spawnT -= dt;
  if (f.spawnT > 0) return;
  f.spawnT = DROPS.mercyAmmoEvery;
  const needy = w.players.find((p) => !p.dead && p.reserve === 0 && fighting(p));
  if (needy && !w.pickups.some((k) => k.kind === 'ammo')) {
    const pk = spawnPickup(w, 'ammo', needy.x, needy.y, 1, undefined, 260);
    pk.age = -0.6; // give it a moment to scatter before it can be grabbed
  }
}

// ------------------------------------------------------------------ side rooms

function gates(w: World, r: SideRoom, shut: boolean): void { for (const i of r.gate) w.floor.tiles[i] = shut ? T_SOLID : T_SIDE; }

/** Bring in guests for a side room, away from the player. `elite` can be a type of elite, or 'mix'. */
function fill(w: World, r: SideRoom, n: number, elite: string, cards: number[] = []): void {
  const rng = rngOf(w), f = w.floor, pool = THEMES[f.def.theme].pool, ids = Object.keys(pool);
  for (let i = 0; i < n; i++) {
    // one Pharma Rep at a time, and never as the bouncer: two of them heal each other for ever
    const reps = elite === 'champ' || w.enemies.some((e) => e.room === r.id && !e.dead && e.type === 'rep');
    const type = rng.weighted(reps ? ids.filter((id) => id !== 'rep') : ids, (id) => pool[id]);
    let x = center(r.tx + Math.floor(r.tw / 2)), y = center(r.ty + Math.floor(r.th / 2));
    for (let k = 0; k < 60; k++) {
      const sx = center(rng.int(r.tx + 1, r.tx + r.tw - 2)), sy = center(rng.int(r.ty + 1, r.ty + r.th - 2));
      if (blocked(f, sx, sy, ENEMIES[type].radius + 4, 0, true) || w.players.some((p) => dist(p.x, p.y, sx, sy) < (k < 40 ? 230 : 110))) continue;
      x = sx; y = sy; break;
    }
    const e = spawnEnemy(w, type, x, y, f.def.level, elite === 'mix' ? rng.pick(['comped', 'wired', 'explosive', 'insured']) : elite);
    if (!ENEMIES[type].prop) e.hp = e.maxHp = Math.round(e.hp * (SIDE_GAMES.tough + SIDE_GAMES.toughPerFloor * Math.min(w.floorIndex, 10)));
    e.room = r.id; e.angry = true; e.state = 'chase'; e.cd = 0.9 + rng.next(); e.card = cards[i] ?? 0;
    w.events.push({ type: 'security', x, y });
  }
}
/** Extra guests in every wave, the higher you climb. */
const more = (w: World): number => Math.min(SIDE_GAMES.moreMax, Math.floor(w.floorIndex / SIDE_GAMES.moreEvery));
/** What a trap in a challenge room does to you on this floor. */
const sting = (w: World, base: number): number => base * (1 + 0.09 * (w.floor.def.level - 1)) * w.floor.def.damageMult;
const poof = (w: World, list: Enemy[]): void => { for (const e of list) { e.dead = true; w.events.push({ type: 'kill', x: e.x, y: e.y, enemy: 'poof' }); } };

/** Cards for one hand of the 21 Club: three of them always make 21. */
export function dealHand(rng: Rng, n: number): number[] {
  for (;;) {
    const a = rng.int(4, 10), b = rng.int(4, 10), c = 21 - a - b;
    if (c < 2 || c > 11) continue;
    return [a, b, c, ...Array.from({ length: n - 3 }, () => rng.int(2, 11))];
  }
}
/** Can some of these cards still make exactly this much? */
export function canMake(cards: number[], want: number): boolean {
  let sums = new Set([0]);
  for (const c of cards) sums = new Set([...sums, ...[...sums].map((s) => s + c)]);
  return want > 0 && sums.has(want);
}

export function stepSideRooms(w: World, dt: number): void {
  const f = w.floor, G = SIDE_GAMES, rng = rngOf(w);
  for (const r of f.sideRooms) {
    const inside = (p: Player) => !p.dead && sideRoomAt(f, p.x, p.y) === r && p.y > (r.ty + 0.6) * TILE && p.y < (r.ty + r.th - 0.6) * TILE;
    const mid = { x: (r.tx + r.tw / 2) * TILE, y: (r.ty + r.th / 2) * TILE };
    const say = (t: string, color: number, up = 60) => { w.events.push({ type: 'text', x: mid.x, y: mid.y - up, text: t, color }); };
    if (r.state === 'idle') {
      const p = w.players.find(inside);
      if (!p) continue;
      r.state = 'active'; r.t = 0; r.sum = 0; r.stage = 0; r.busts = 0; r.fill = 0; r.spawnT = 1;
      gates(w, r, true);
      for (const q of w.players) if (!q.dead && !inside(q)) { q.x = p.x; q.y = p.y; q.menu = null; }
      sound(w, 'gate'); say(G[r.kind].title, 0xffe14a);
      if (r.kind === 'club21') fill(w, r, G.club21.guests[0] + more(w), '', dealHand(rng, G.club21.guests[0] + more(w)));
      else if (r.kind === 'vip') fill(w, r, G.vip.rounds[0] + more(w), 'comped');
      else if (r.kind === 'hotseat') { r.light = { x: mid.x, y: mid.y, vx: 0, vy: 0 }; r.wave = 3; }
      else {
        f.roulette = { tx: r.tx, ty: r.ty, tw: r.tw, th: r.th, t: G.roulette.period + 1, period: G.roulette.period, call: rng.chance(0.5) ? 1 : 0, damage: sting(w, G.roulette.damage), flash: 0, patch: PATCH };
        r.wave = G.roulette.balls; fill(w, r, G.roulette.waves[r.wave] + more(w), '');
      }
      continue;
    }
    if (r.state !== 'active') continue;
    r.t += dt;
    const mine = w.enemies.filter((e) => e.room === r.id && !e.dead);
    // nobody gets knocked into the doorway and left there, out of reach, with the room waiting for them
    for (const e of mine) {
      const q = ENEMIES[e.type].radius + 2, x = Math.max(r.tx * TILE + q, Math.min((r.tx + r.tw) * TILE - q, e.x)), y = Math.max(r.ty * TILE + q, Math.min((r.ty + r.th) * TILE - q, e.y));
      if (Math.abs(x - e.x) + Math.abs(y - e.y) > q) { e.x = x; e.y = y; }
    }
    const over = (won: boolean) => {
      r.state = won ? 'won' : 'lost'; gates(w, r, false); sound(w, won ? 'prize' : 'deny'); r.light = null; f.roulette = f.bossAwake ? f.roulette : null;
      say(won ? G[r.kind].won : G[r.kind].lost, won ? 0x9aff6a : 0xff8a8a);
      if (won) for (let i = 0; i < 8; i++) spawnPickup(w, 'chips', mid.x, mid.y, Math.round(14 * econ(w.floorIndex)), undefined, 260);
    };
    const prize = (n: number) => { for (let i = 0; i < n; i++) spawnPrize(w, mid.x + i * 70 - (n - 1) * 35, mid.y, charmPick(w, G[r.kind].title, charmTier(rng, w.floorIndex, G[r.kind].bonus))); };
    if (r.kind === 'club21') {
      const table = mine.filter((e) => e.card > 0), crew = mine.some((e) => !e.card);
      if (r.sum === 21) {
        poof(w, mine); r.sum = 0; r.stage++;
        if (r.stage >= G.club21.hands) { over(true); prize(r.busts ? 1 : 2); if (!r.busts) say('NOT ONE BUST! DOUBLE PRIZE!', 0xffd23e, 100); continue; }
        say('21!', 0xffd23e, 100); sound(w, 'winBig'); fill(w, r, G.club21.guests[r.stage] + more(w), '', dealHand(rng, G.club21.guests[r.stage] + more(w)));
      } else if (r.sum > 21) {
        poof(w, table); r.busts++; r.sum = 0; sound(w, 'deny');
        if (r.busts >= G.club21.maxBusts) { poof(w, mine.filter((e) => !e.dead)); over(false); continue; }
        say('BUST! PIT CREW!', 0xff5a5a, 100); fill(w, r, G.club21.crew + r.stage, 'mix');
      } else if (!table.length && !crew) fill(w, r, G.club21.guests[r.stage] + more(w), '', r.sum ? [] : dealHand(rng, G.club21.guests[r.stage] + more(w)));
      // nobody left who can make 21? The dealer hits, with exactly what is missing (one card, or two if one is not enough)
      else if (table.length && !canMake(table.map((e) => e.card), 21 - r.sum)) { const need = 21 - r.sum; const one = need <= 11 ? need : rng.int(need - 11, 10), cards = one === need ? [one] : [one, need - one]; fill(w, r, cards.length, '', cards); say('DEALER HITS', 0x5af0ff, 100); }
      // after the first hand the cards change owners every so often (the cards on the table stay the same, so 21 stays possible)
      const tick = (every: number) => Math.floor(r.t / every) !== Math.floor((r.t - dt) / every);
      if (r.state === 'active' && r.stage > 0 && table.every((e) => !e.dead)) {
        if (table.length > 1 && tick(G.club21.swapEvery)) { const first = table[0].card; table.forEach((e, i) => { e.card = table[i + 1]?.card ?? first; }); say('SWAP!', 0x5af0ff, 100); sound(w, 'menu'); }
        // and the dealer deals a whole row of cards across the room, with gaps in it
        const t = w.players.find(inside);
        if (t && mine.length && tick(G.club21.dealEvery)) curtain(w, mine[0], rng.pick(['left', 'right', 'top', 'bottom'] as const), 'card', G.club21.dealSpeed, sting(w, G.club21.dealDamage), t, G.club21.dealGap);
      }
      // a leftover hand with no cards on the table gets a new one
      if (r.state === 'active' && r.sum > 0 && r.sum < 21 && !w.enemies.some((e) => e.room === r.id && !e.dead && e.card > 0)) fill(w, r, 1, '', [Math.min(11, 21 - r.sum)]);
    } else if (r.kind === 'vip') {
      if (mine.length) continue;
      r.stage++;
      if (r.stage < G.vip.rounds.length) {
        const last = r.stage === G.vip.rounds.length - 1;
        fill(w, r, G.vip.rounds[r.stage] + more(w), 'mix');
        const twins = w.floorIndex >= G.vip.twinsFrom; if (last) fill(w, r, twins ? 2 : 1, 'champ');
        say(last ? (twins ? 'THE BOUNCER. AND HIS BROTHER' : 'THE BOUNCER') : `ROUND ${r.stage + 1}`, 0xffe14a); sound(w, 'gate');
        continue;
      }
      over(true); prize(2);
      for (const q of f.props) if (q.machine && sideRoomAt(f, q.x, q.y) === r) q.machine.free += G.vip.freeSpins;
      spawnPrize(w, mid.x, mid.y + 70, bossPick(w, 0.3, 'VIP GIFT BAG'));
    } else if (r.kind === 'hotseat') {
      const H = G.hotseat, l = r.light!;
      // the light drifts to somewhere new
      if (Math.floor(r.t / H.moveEvery) !== Math.floor((r.t - dt) / H.moveEvery)) { l.vx = center(rng.int(r.tx + 3, r.tx + r.tw - 4)); l.vy = center(rng.int(r.ty + 2, r.ty + r.th - 3)); }
      const far = l.vx ? dist(l.x, l.y, l.vx, l.vy) : 0;
      if (far > 5) { l.x += ((l.vx - l.x) / far) * H.speed * dt; l.y += ((l.vy - l.y) / far) * H.speed * dt; }
      const lit = w.players.some((p) => !p.dead && dist(p.x, p.y, l.x, l.y) < lightRadius(r.fill));
      r.fill = Math.max(0, r.fill + (lit ? 1 : -H.drain) * (dt / H.seconds));
      if (r.fill >= 1) { poof(w, mine); over(true); prize(2); continue; }
      if (r.t >= H.limit) { poof(w, mine); over(false); continue; }
      // the crowd throws drinks at whoever is on stage: one where you stand, sometimes one where you would run to
      r.wave -= dt;
      if (r.wave <= 0) {
        r.wave = H.drinkEvery[0] + (H.drinkEvery[1] - H.drinkEvery[0]) * r.fill;
        const t = w.players.find(inside);
        if (t) for (let i = 0; i < (r.fill > 0.5 ? 2 : 1); i++) { const a = rng.range(0, 6.28), far = i * rng.range(70, 120); zoneAt(w, t.x + Math.cos(a) * far, t.y + Math.sin(a) * far, H.drinkRadius, H.drinkDelay, sting(w, H.drinkDamage), { look: 'puddle' }); }
      }
      r.spawnT -= dt;
      if (r.spawnT <= 0 && mine.length < H.most + 2 * more(w)) { r.spawnT = H.every; fill(w, r, 1 + (r.fill > 0.5 ? 1 : 0) + (more(w) > 1 ? 1 : 0), rng.chance(0.15 + r.fill * 0.35) ? 'mix' : ''); }
    } else {
      if (f.roulette && r.wave <= 0) f.roulette = null;
      if (r.wave > 0 || mine.length) continue;
      over(true); prize(2);
    }
  }
}

// ------------------------------------------------------------------ the roulette floor

export const PATCH = 3; // tiles per patch (2 when it gets serious)
/** 0 = red, 1 = black. The pattern flips every time so nobody can camp one spot. */
export function patchColor(r: Roulette, x: number, y: number): 0 | 1 {
  return ((Math.floor((x / TILE - r.tx) / r.patch) + Math.floor((y / TILE - r.ty) / r.patch)) & 1) as 0 | 1;
}
export function stepRoulette(w: World, dt: number): void {
  const r = w.floor.roulette;
  if (!r) return;
  const inArea = (x: number, y: number) => x > r.tx * TILE && x < (r.tx + r.tw) * TILE && y > r.ty * TILE && y < (r.ty + r.th) * TILE;
  r.flash -= dt;
  const before = r.t;
  r.t -= dt;
  if (before > 1 && r.t <= 1) sound(w, 'ballDrop');
  if (r.t > 0) return;
  // the ball lands: stand on the colour that was called, or pay
  for (const p of w.players) if (!p.dead && inArea(p.x, p.y) && patchColor(r, p.x, p.y) !== r.call) damagePlayer(w, p, r.damage);
  for (const e of w.enemies) {
    if (e.dead || !inArea(e.x, e.y) || patchColor(r, e.x, e.y) === r.call) continue;
    if (e.type === 'bigcasino') houseLoses(w, e);
    else if (!ENEMIES[e.type].boss) e.stunT = Math.max(e.stunT, 1.6);
  }
  w.events.push({ type: 'roulette', call: r.call });
  r.flash = 0.45;
  r.t = r.period;
  r.call = rngOf(w).chance(0.5) ? 1 : 0;
  const room = w.floor.sideRooms.find((s) => s.kind === 'roulette' && s.state === 'active');
  if (room) {
    const G = SIDE_GAMES.roulette;
    room.wave--;
    r.t = r.period = Math.max(1.55, G.period - G.faster * (G.balls - room.wave));
    if (room.wave <= G.small) r.patch = 2;
    if (G.waves[room.wave]) fill(w, room, G.waves[room.wave] + more(w), room.wave <= G.small ? 'mix' : '');
  }
}

// ------------------------------------------------------------------ tubs, vents, lights, hats

export function stepSpots(w: World, dt: number): void {
  const f = w.floor;
  for (const p of w.players) p.lit = false;
  for (const s of f.spots) {
    if (s.kind === 'light') {
      if (!s.boss) {
        // the spotlights wander, and turn round at walls
        if (tileHeight(tileAtWorld(f, s.x + Math.sign(s.vx) * 40, s.y)) > 0) s.vx = -s.vx;
        if (tileHeight(tileAtWorld(f, s.x, s.y + Math.sign(s.vy) * 40)) > 0) s.vy = -s.vy;
        s.x += s.vx * dt; s.y += s.vy * dt;
      }
      for (const p of w.players) if (!p.dead && dist(p.x, p.y, s.x, s.y) < s.r) p.lit = true;
    } else if (s.kind === 'tub') {
      if (s.left <= 0) continue;
      for (const p of w.players) {
        if (p.dead || dist(p.x, p.y, s.x, s.y) > s.r) continue;
        p.slowT = Math.max(p.slowT, 0.1);
        if (p.hp >= p.maxHp || f.rule === 'noheal') continue;
        const heal = Math.min(s.left, SIDE_GAMES.tubHeal * dt);
        s.left -= heal; healPlayer(p, heal);
      }
    } else {
      s.left -= dt;
      if (s.left > 0) continue;
      s.left = rngOf(w).range(4.5, 8);
      if (w.players.some((p) => dist(p.x, p.y, s.x, s.y) < 700)) zoneAt(w, s.x, s.y, s.r, 0.9, SIDE_GAMES.ventDamage * (1 + 0.09 * (f.def.level - 1)) * f.def.damageMult, { look: 'steam', hitsEnemies: true });
    }
  }
  for (const p of w.players) {
    p.hatT -= dt;
    if (p.dead || p.hatT > 0) continue;
    const hat = f.props.find((q) => q.kind === 'hat' && dist(q.x, q.y, p.x, p.y) < 26);
    const other = hat && f.props.find((q) => q.id === hat.link);
    if (!other) continue;
    w.events.push({ type: 'explosion', x: p.x, y: p.y, r: 40 });
    p.x = other.x; p.y = other.y; p.hatT = 1.6; p.invuln = Math.max(p.invuln, 0.7);
    w.events.push({ type: 'wrap', playerId: p.id }); sound(w, 'hat');
  }
  if (f.rule === 'tax' && Math.floor(f.time / 5) !== Math.floor((f.time - dt) / 5)) for (const p of w.players) p.chips -= Math.floor(p.chips * 0.01);
}
