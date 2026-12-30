// Places that do something: the boss room door, side rooms and their games, the roulette floor,
// hot tubs, steam vents, spotlights, top hats.

import { DROPS, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { SIDE_GAMES } from '../data/rooms';
import { THEMES } from '../data/floors';
import { spawnEnemy, sound } from './ai';
import { houseLoses } from './bosses';
import { blocked, bossPick, charmPick, damagePlayer, dist, healPlayer, rngOf, spawnPickup, spawnPrize, zoneAt } from './core';
import { charmTier } from './charms';
import { center, inBossRoom, sideRoomAt, tileAtWorld, tileHeight } from './map';
import { T_SIDE, T_SOLID, type Player, type Roulette, type SideRoom, type World } from './types';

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

/** Safety net: during a boss fight, a player with no spare ammo gets an ammo box now and then. */
export function stepDirector(w: World, dt: number): void {
  const f = w.floor;
  if (!f.bossAwake || f.objectiveDone) return;
  f.spawnT -= dt;
  if (f.spawnT > 0) return;
  f.spawnT = DROPS.mercyAmmoEvery;
  const needy = w.players.find((p) => !p.dead && p.reserve === 0 && inBossRoom(f, p.x, p.y));
  if (needy && !w.pickups.some((k) => k.kind === 'ammo')) {
    const pk = spawnPickup(w, 'ammo', needy.x, needy.y, 1, undefined, 260);
    pk.age = -0.6; // give it a moment to scatter before it can be grabbed
  }
}

// ------------------------------------------------------------------ side rooms

function gates(w: World, r: SideRoom, shut: boolean): void { for (const i of r.gate) w.floor.tiles[i] = shut ? T_SOLID : T_SIDE; }

/** Bring in guests for a side room, away from the player. */
function fill(w: World, r: SideRoom, n: number, elite: string): void {
  const rng = rngOf(w), f = w.floor, pool = THEMES[f.def.theme].pool, ids = Object.keys(pool);
  for (let i = 0; i < n; i++) {
    const type = rng.weighted(ids, (id) => pool[id]);
    let x = center(r.tx + 7), y = center(r.ty + 5);
    for (let k = 0; k < 60; k++) {
      const sx = center(rng.int(r.tx + 1, r.tx + r.tw - 2)), sy = center(rng.int(r.ty + 1, r.ty + r.th - 2));
      if (blocked(f, sx, sy, ENEMIES[type].radius + 4, 0, true) || w.players.some((p) => dist(p.x, p.y, sx, sy) < (k < 40 ? 190 : 90))) continue;
      x = sx; y = sy; break;
    }
    const e = spawnEnemy(w, type, x, y, f.def.level, elite);
    e.room = r.id; e.angry = true; e.cd = 0.9 + rng.next();
    w.events.push({ type: 'security', x, y });
  }
}

export function stepSideRooms(w: World, dt: number): void {
  const f = w.floor, G = SIDE_GAMES;
  for (const r of f.sideRooms) {
    const inside = (p: Player) => !p.dead && sideRoomAt(f, p.x, p.y) === r && p.y > (r.ty + 0.6) * TILE && p.y < (r.ty + r.th - 0.6) * TILE;
    const mid = { x: center(r.tx + 7), y: center(r.ty + 4) };
    if (r.state === 'idle') {
      const p = w.players.find(inside);
      if (!p) continue;
      r.state = 'active'; r.t = 0; r.shots = 0;
      gates(w, r, true);
      for (const q of w.players) if (!q.dead && !inside(q)) { q.x = p.x; q.y = p.y; q.menu = null; }
      sound(w, 'gate');
      w.events.push({ type: 'text', x: mid.x, y: mid.y - 60, text: G[r.kind].title, color: 0xffe14a });
      if (r.kind === 'club21') fill(w, r, G.club21.guests, '');
      else if (r.kind === 'vip') fill(w, r, G.vip.guests, 'comped');
      else {
        fill(w, r, G.roulette.guests, '');
        f.roulette = { tx: r.tx, ty: r.ty, tw: r.tw, th: r.th, t: G.roulette.period + 1, period: G.roulette.period, call: rngOf(w).chance(0.5) ? 1 : 0, damage: G.roulette.damage * (1 + 0.09 * (f.def.level - 1)) * f.def.damageMult, flash: 0 };
        r.wave = G.roulette.balls;
      }
      continue;
    }
    if (r.state !== 'active') continue;
    r.t += dt;
    const left = w.enemies.some((e) => e.room === r.id && !e.dead);
    const over = (won: boolean) => {
      r.state = won ? 'won' : 'lost'; gates(w, r, false); sound(w, won ? 'prize' : 'deny');
      w.events.push({ type: 'text', x: mid.x, y: mid.y - 60, text: won ? G[r.kind].won : G[r.kind].lost, color: won ? 0x9aff6a : 0xff8a8a });
    };
    const prize = (n: number) => { for (let i = 0; i < n; i++) spawnPrize(w, mid.x + i * 60 - (n - 1) * 30, mid.y, charmPick(w, G[r.kind].title, charmTier(rngOf(w), w.floorIndex, G[r.kind].bonus))); };
    if (r.kind === 'club21') {
      // 21 shots or fewer. Like the card game: over 21 and you are bust
      if (left) continue;
      const shots = Math.ceil(r.shots - 0.001);
      over(shots <= 21);
      if (shots <= 21) prize(shots >= 21 ? 2 : 1); // hit 21 on the nose and it pays double
      if (shots === 21) w.events.push({ type: 'text', x: mid.x, y: mid.y - 100, text: 'EXACTLY 21! DOUBLE PRIZE!', color: 0xffd23e });
    } else if (r.kind === 'vip') {
      if (left) continue;
      over(true);
      for (const q of f.props) if (q.machine && sideRoomAt(f, q.x, q.y) === r) q.machine.free += G.vip.freeSpins;
      spawnPrize(w, mid.x, mid.y + 60, bossPick(w, 0.3, 'VIP GIFT BAG'));
    } else {
      if (f.roulette && r.wave <= 0) f.roulette = null;
      if (r.wave > 0 || left) continue;
      over(true); prize(1);
    }
  }
}

// ------------------------------------------------------------------ the roulette floor

export const PATCH = 3; // tiles per patch
/** 0 = red, 1 = black. The pattern flips every time so nobody can camp one spot. */
export function patchColor(r: Roulette, x: number, y: number): 0 | 1 {
  return ((Math.floor((x / TILE - r.tx) / PATCH) + Math.floor((y / TILE - r.ty) / PATCH)) & 1) as 0 | 1;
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
  if (room) room.wave--;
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
