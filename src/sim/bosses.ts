// The bosses. Every one of them has a trick: something to work out besides dodging and shooting.
// While the trick is unsolved they are armoured (see armour() in core.ts), never fully immune.

import { CHIP_THROW, PLAYER, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { aimAngle, aimAt, arena, chase, checker, columns, curtain, fan, go, goDir, lanes, march, ring, roomSpot, sees, setState, shoot, shove, sound, spawnEnemy, strike, text, wave, zone } from './ai';
import { blocked, damagePlayer, dist, newId, rngOf, spawnProjectile } from './core';
import { center, inBossRoom, tileAtWorld } from './map';
import { T_COLD, type Enemy, type Player, type World } from './types';

/** Bring more people into a boss fight, near the walls. */
function guests(w: World, boss: Enemy, type: string, n: number): void {
  const br = w.floor.bossRoom;
  if (!br) return;
  const rng = rngOf(w);
  for (let i = 0; i < n; i++) {
    let x = boss.x, y = boss.y;
    for (let k = 0; k < 40; k++) {
      const sx = center(rng.int(br.tx + 1, br.tx + br.tw - 2)), sy = center(rng.chance(0.5) ? br.ty + 1 : br.ty + br.th - 2);
      if (blocked(w.floor, sx, sy, ENEMIES[type].radius + 4, 0, true) || w.players.some((p) => dist(p.x, p.y, sx, sy) < 180)) continue;
      x = sx; y = sy; break;
    }
    const e = spawnEnemy(w, type, x, y, Math.max(1, boss.level));
    e.bossRoom = true; e.angry = true; e.state = 'chase';
    w.events.push({ type: 'security', x, y });
  }
}
/** Big Pharma's drip bags, spread around the room. */
function drips(w: World, e: Enemy, n: number): void {
  const br = w.floor.bossRoom;
  if (!br) return;
  const spots = [[3, 3], [br.tw - 4, 3], [3, br.th - 4], [br.tw - 4, br.th - 4], [Math.floor(br.tw / 2), 2]];
  const rng = rngOf(w);
  for (let i = 0; i < n; i++) {
    const [x, y] = spots.splice(rng.int(0, spots.length - 1), 1)[0];
    const b = spawnEnemy(w, 'dripbag', center(br.tx + x), center(br.ty + y), e.level);
    b.bossRoom = true;
  }
  text(w, e, 80, 'HIS DRIP BAGS PROTECT HIM', 0x9aff6a);
}

/** Runs while a boss is stunned: anything he was in the middle of stops. */
export function stunnedBoss(e: Enemy): void {
  if (e.type === 'deeptissue' && e.state === 'charge') setState(e, 'chase');
  if (e.type === 'bandit' && e.state === 'pull') setState(e, 'chase');
  if (['bouquet', 'ante', 'sauna', 'safe', 'safeDrop'].includes(e.state)) setState(e, 'chase');
}
/** Is anybody standing in the circle this boss has put on the floor? */
const standing = (w: World, e: Enemy, r: number): Player | undefined => w.players.find((p) => !p.dead && dist(p.x, p.y, e.homeX, e.homeY) < r);
/** How far this player is from the nearest cold pool in the room (Infinity = there is none). */
function toPool(w: World, p: Player): number {
  const br = w.floor.bossRoom; let best = Infinity;
  if (br) for (let y = br.ty; y < br.ty + br.th; y++) for (let x = br.tx; x < br.tx + br.tw; x++) if (w.floor.tiles[y * w.floor.w + x] === T_COLD) best = Math.min(best, dist(p.x, p.y, center(x), center(y)));
  return best;
}

/** A thrown chip lands on a boss. Some of them only speak one language. */
export function chipHitsBoss(w: World, e: Enemy): void {
  if (e.type === 'clawdia' && e.open <= 0 && e.cd2 <= 0) {
    const ai = ENEMIES.clawdia.ai;
    e.open = ai.openTime; e.cd2 = ai.openTime + ai.reopen;
    text(w, e, 90, 'THANK YOU! HATCH OPEN!', 0xffe14a); sound(w, 'coinIn');
  } else if (e.type === 'bigcasino' && e.phase === 3) lockReel(w, e);
}

/** Big Casino, last phase: stop one of his reels on a 7. Three of them and the machine breaks. */
function lockReel(w: World, e: Enemy): void {
  if (e.open > 0 || e.state !== 'reels') return;
  const i = e.list.findIndex((r) => r !== 7);
  if (i < 0 || e.t2 > 0) return;
  e.list[i] = 7; e.t2 = 0.45; // one at a time
  text(w, e, 120, ['7', '7 7', '7 7 7'][i], 0xff3b3b); sound(w, 'reelStop');
  if (i < 2) return;
  const ai = ENEMIES.bigcasino.ai;
  e.open = ai.malfunction; e.stunT = ai.malfunction;
  w.projectiles = w.projectiles.filter((q) => q.fromPlayer); w.beams.length = 0; w.zones.length = 0;
  text(w, e, 150, 'MALFUNCTION!!!', 0xffe14a); sound(w, 'jackpot');
  w.events.push({ type: 'explosion', x: e.x, y: e.y, r: 120 });
}

/** One wave of giant plinko balls: every ball is a zigzag of warning circles that go off from the top of the room to the bottom. */
export function plinko(w: World, e: Enemy, t: { x: number; y: number }, dmg: number): void {
  const a = arena(w, e), ai = ENEMIES.bigcasino.ai, rng = rngOf(w), wide = a.x1 - a.x0, balls = Math.max(3, Math.round(wide / ai.plinkoSpace)), rows = Math.max(4, Math.floor((a.y1 - a.y0) / ai.plinkoRow));
  const gap = wide / balls, tall = (a.y1 - a.y0) / rows, off = (((t.x - a.x0) % gap) + gap) % gap; // one of them always starts above you
  for (let i = 0; i < balls; i++) {
    let x = a.x0 + off + i * gap;
    const late = rng.range(0, ai.plinkoBeat);
    for (let j = 0; j < rows; j++) {
      zone(w, x, a.y0 + (j + 0.5) * tall, ai.plinkoRadius, ai.plinkoDelay + late + j * ai.plinkoBeat, ai.plinkoDamage * dmg, { look: 'ball' });
      const side = rng.chance(0.5) ? 1 : -1, nx = x + side * ai.plinkoStep;
      x = nx < a.x0 + 30 || nx > a.x1 - 30 ? x - side * ai.plinkoStep : nx;
    }
  }
}

const beam = (w: World, e: Enemy, angle: number, turn: number, delay: number, life: number, width: number, length: number, damage: number) =>
  w.beams.push({ id: newId(w), ownerId: e.id, angle, turn, delay, life, width, length, reach: length, damage, dead: false });

export function stepBoss(w: World, e: Enemy, t: Player | null, d: number, dmg: number, dt: number): void {
  const def = ENEMIES[e.type], ai = def.ai, rng = rngOf(w), f = w.floor, br = f.bossRoom;
  switch (e.type) {
    // ---------------------------------------------------------------- THE GROOM
    case 'groom': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 70, text: 'OPEN BAR!!', color: 0xffe14a });
        guests(w, e, 'bachelor', ai.guests);
      }
      const after = () => { e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'windup') {
        if (e.stateT >= ai.sprayWindup) {
          fan(w, e, 'champagne', ai.sprayCount + (e.phase === 2 ? 2 : 0), ai.sprayArc, ai.spraySpeed, ai.sprayDamage * dmg);
          w.events.push({ type: 'sound', name: 'spray' });
          after();
        }
      } else if (e.state === 'corkWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.corkWindup) {
          fan(w, e, 'cork', ai.corkCount, ai.corkArc, ai.corkSpeed, ai.corkDamage * dmg, aimAngle(e), { bounces: ai.corkBounces, life: 3.4, radius: 7 });
          w.events.push({ type: 'sound', name: 'cork' });
          after();
        }
      } else if (e.state === 'toastWind') {
        // CHEERS! A wall of smashing glasses comes down the room. Run for the gap.
        if (e.stateT >= ai.toastWindup) { march(w, e, e.y < (br ? center(br.ty + br.th / 2) : e.y), ai.toastRows, ai.toastGap - (e.phase === 2 ? 30 : 0), ai.toastDelay, ai.toastBeat, ai.toastDamage * dmg, t ?? e, 'puddle'); sound(w, 'cork'); after(); }
      } else if (e.state === 'rocketWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.rocketWindup) { setState(e, 'rocket'); e.count = 0; e.a = 0; sound(w, 'spray'); }
      } else if (e.state === 'rocket') {
        // shook the big bottle, and is now holding on to it: he flies off every wall and leaves the floor soaked
        const moved = goDir(w, e, e.dirX, e.dirY, ai.rocketSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 6, ai.rocketDamage * dmg, true)) { e.n = 1; if (t) shove(t, e.dirX, e.dirY, 480); }
        if (e.stateT - e.a >= ai.puddleEvery) { e.a = e.stateT; zone(w, e.x, e.y, ai.puddleRadius, 0.25, 0, { life: ai.puddleTime, tick: ai.puddleTick * dmg, effect: 'slow', effectTime: 0.4, look: 'puddle' }); }
        if (!moved) {
          e.count++; e.n = 0; sound(w, 'shockwave');
          fan(w, e, 'cork', 5, 1.5, ai.corkSpeed * 0.8, ai.corkDamage * dmg, t ? Math.atan2(t.y - e.y, t.x - e.x) : 0, { bounces: 1, life: 3, radius: 7 });
          if (e.count >= ai.rocketBounces || !t) { after(); e.stunT = ai.dizzy; text(w, e, 70, 'gonna be sick...', 0xffe14a); }
          else { aimAt(e, t); const k = rng.range(-0.35, 0.35), a = aimAngle(e) + k; e.dirX = Math.cos(a); e.dirY = Math.sin(a); }
        } else if (e.stateT >= 7) { after(); e.stunT = ai.dizzy; }
      } else if (e.state === 'bouquetWind') {
        if (e.stateT >= ai.bouquetWindup) {
          const spot = t && roomSpot(w, e, t.x, t.y, ai.bouquetMin, ai.bouquetMax, false);
          if (spot) { e.homeX = spot.x; e.homeY = spot.y; setState(e, 'bouquet'); sound(w, 'lob'); } else after();
        }
      } else if (e.state === 'bouquet') {
        // THE BOUQUET: be under it when it comes down and he loses his mind. Miss it and it goes everywhere. The corks keep coming
        if (t && e.n < 2 && e.stateT >= 0.6 + e.n * 0.7) { aimAt(e, t); fan(w, e, 'cork', ai.corkCount, ai.corkArc, ai.corkSpeed, ai.corkDamage * dmg, aimAngle(e), { bounces: 1, life: 2.4, radius: 7 }); sound(w, 'cork'); e.n++; }
        if (e.stateT >= ai.bouquetTime) {
          const caught = standing(w, e, ai.bouquetRadius);
          after();
          if (caught) {
            e.stunT = ai.bouquetStun; sound(w, 'crowd');
            w.events.push({ type: 'text', x: e.homeX, y: e.homeY - 70, text: 'YOU CAUGHT IT!', color: 0xffe14a }); text(w, e, 70, "NO! I'M NOT READY!", 0xff8ad8);
          } else {
            sound(w, 'splash');
            for (let i = 0; i < ai.petals; i++) { const a = (i / ai.petals) * Math.PI * 2; spawnProjectile(w, { kind: 'feather', x: e.homeX, y: e.homeY, vx: Math.cos(a) * ai.petalSpeed, vy: Math.sin(a) * ai.petalSpeed, damage: ai.petalDamage * dmg, radius: 7, life: 2.4 }); }
          }
        }
      } else if (t) {
        if (e.cd2 <= 0 && d < 700) {
          e.cd2 = ai.rallyCooldown;
          for (const o of w.enemies) if (o.type === 'bachelor' && !o.dead) o.buffT = ai.rallyTime;
          w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: "LET'S GOOO!", color: 0xffe14a });
        }
        if (e.cd <= 0 && d < ai.sprayRange && sees(w, e, t)) {
          aimAt(e, t);
          const r = rng.next();
          e.atk++;
          if (e.atk % ai.bouquetEvery === 3) { setState(e, 'bouquetWind'); text(w, e, 70, 'WHO WANTS THE BOUQUET?!', 0xff8ad8); }
          else setState(e, e.phase === 2 && e.atk % 3 === 0 ? 'rocketWind' : e.atk % 3 === 1 ? 'toastWind' : r < 0.45 ? 'corkWind' : 'windup');
        } else if (d > 200) chase(w, e, t, def.speed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- THE SPEED DEALER (D28)
    case 'speeddealer': {
      // The longer the fight goes on, the faster he takes your chips.
      const rate = Math.min(ai.drainMax, ai.drainStart + ai.drainGrowth * f.fightT);
      e.t2 += rate * dt;
      if (e.t2 >= 1) {
        const whole = Math.floor(e.t2); e.t2 -= whole;
        for (const p of w.players) {
          if (p.dead || !inBossRoom(f, p.x, p.y)) continue;
          const take = Math.min(p.chips, whole);
          p.chips -= take; e.pot += take;
        }
      }
      if (t && Math.floor(f.fightT) !== Math.floor(f.fightT - dt)) w.events.push({ type: 'drain', x: t.x, y: t.y, amount: Math.round(rate) });

      if (e.phase === 1 && e.hp < e.maxHp * 0.4) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 70, text: 'ALL IN.', color: 0xff3b3b });
      }
      const two = e.phase === 2;
      if (e.state === 'dart') {
        // zips to a new spot faster than you can track him
        const arrived = dist(e.x, e.y, e.homeX, e.homeY) < 14 || !go(w, e, e.homeX, e.homeY, ai.dartSpeed, dt) || e.stateT > 0.7;
        if (arrived) {
          if (t) {
            aimAt(e, t);
            fan(w, e, 'card', ai.fanCount, ai.fanArc, ai.cardSpeed, ai.cardDamage * dmg);
            if (two) fan(w, e, 'card', ai.fanCount - 1, ai.fanArc * 0.85, ai.cardSpeed * 0.72, ai.cardDamage * dmg);
            w.events.push({ type: 'sound', name: 'card' });
          }
          e.atk++;
          e.cd = two ? ai.phase2Pause : ai.dartPause;
          setState(e, 'chase');
        }
      } else if (e.state === 'slashWind') {
        if (e.stateT >= ai.slashWindup) setState(e, 'slash');
      } else if (e.state === 'slash') {
        // a blink-fast lunge straight through you: parry it and he is wide open
        goDir(w, e, e.dirX, e.dirY, ai.slashSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 8, ai.slashDamage * dmg)) e.n = 1;
        if (e.state === 'slash' && e.stateT >= ai.slashTime) { e.atk++; e.cd = 0.35; setState(e, 'chase'); }
      } else if (e.state === 'dealWind') {
        // off to a corner, faster than anything has a right to be
        const a = arena(w, e), x = a.x0 + 60, y = a.y0 + 60, l = dist(e.x, e.y, x, y);
        if (l > 8) { const k = Math.min(l, ai.dartSpeed * 1.6 * dt); e.x += ((x - e.x) / l) * k; e.y += ((y - e.y) / l) * k; e.moving = true; }
        else if (e.stateT >= ai.dealWindup) { setState(e, 'deal'); e.count = 0; e.homeX = t ? t.x + rng.range(-160, 160) : x; e.a = e.x; }
      } else if (e.state === 'deal') {
        // THE DEAL: he runs the length of the wall and deals the whole deck across the table. There is always a gap.
        const a = arena(w, e), right = e.count % 2 === 0, end = right ? a.x1 - 60 : a.x0 + 60, top = e.y < (a.y0 + a.y1) / 2;
        e.x += (right ? 1 : -1) * ai.dealSpeed * dt; e.moving = true; e.facing = right ? 1 : -1;
        while (Math.abs(e.x - e.a) >= ai.dealEvery) {
          e.a += (right ? 1 : -1) * ai.dealEvery;
          if (Math.abs(e.a - e.homeX) < ai.dealGap / 2 || Math.abs(Math.abs(e.a - e.homeX) - 520) < ai.dealGap / 2) continue;
          spawnProjectile(w, { kind: 'card', x: e.a, y: e.y, vx: 0, vy: (top ? 1 : -1) * ai.dealCard, damage: ai.dealDamage * dmg, radius: 6, life: 5 });
        }
        if (Math.floor(e.stateT * 12) !== Math.floor((e.stateT - dt) * 12)) sound(w, 'card');
        if (right ? e.x >= end : e.x <= end) {
          e.x = end; e.a = e.x; e.count++;
          if (t) e.homeX = t.x + rng.range(-220, 220);
          if (two) e.y = top ? a.y1 - 60 : a.y0 + 60; // and now from the other side
          if (e.count >= ai.dealPasses + (two ? 1 : 0)) {
            // the comedown: this is your window
            e.atk++; e.cd = 0.6; setState(e, 'chase'); e.stunT = ai.crash;
            text(w, e, 70, 'crashing...', 0xffe14a); sound(w, 'deny');
          }
        }
      } else if (e.state === 'anteWind') {
        if (e.stateT >= ai.anteWindup) {
          const spot = t && roomSpot(w, e, t.x, t.y, 150, 280, false);
          if (spot) { e.homeX = spot.x; e.homeY = spot.y; e.a = e.count = Math.ceil(e.pot * ai.anteShare); setState(e, 'ante'); sound(w, 'chip'); } else { e.atk++; setState(e, 'chase'); }
        }
      } else if (e.state === 'ante') {
        // DOUBLE DOWN: some of your own money, on the floor, in a circle he is throwing cards at. How much do you want it back?
        const p = standing(w, e, ai.anteRadius), l = dist(e.x, e.y, e.homeX, e.homeY) || 1, in_ = l > 300 ? 0.7 : l < 220 ? -0.7 : 0;
        goDir(w, e, (-(e.homeY - e.y) + (e.homeX - e.x) * in_) / l, ((e.homeX - e.x) + (e.homeY - e.y) * in_) / l, def.speed * 1.3, dt); // round and round it
        if (p) {
          const pay = Math.min(e.a, e.pot, Math.ceil(e.count / (ai.antePay / dt)));
          e.a -= pay; e.pot -= pay; p.chips += pay;
          if (Math.floor(e.stateT * 8) !== Math.floor((e.stateT - dt) * 8)) sound(w, 'coin');
        }
        if (t && e.stateT >= 0.5 + e.n * ai.anteBeat) { aimAt(e, t); fan(w, e, 'card', two ? 5 : 3, two ? 0.7 : 0.4, ai.cardSpeed, ai.cardDamage * dmg); sound(w, 'card'); e.n++; }
        if (e.a <= 0) { e.atk++; e.cd = 0.5; setState(e, 'chase'); e.stunT = ai.anteStun; text(w, e, 70, 'HEY! THAT WAS MINE!', 0xffe14a); sound(w, 'winBig'); }
        else if (e.stateT >= ai.anteTime) { e.atk++; e.cd = 0.3; setState(e, 'chase'); text(w, e, 70, 'house wins', 0xff8a8a); }
      } else if (t && e.cd <= 0) {
        if (e.atk % ai.anteEvery === 2 && e.pot >= ai.anteMin) { setState(e, 'anteWind'); text(w, e, 70, 'WANT IT BACK? COME GET IT.', 0xffe14a); }
        else if (e.atk % ai.dealAfter === ai.dealAfter - 1) { setState(e, 'dealWind'); text(w, e, 70, 'NEW DECK.', 0xff8ad8); }
        else if (d < ai.slashRange && rng.chance(0.6)) { aimAt(e, t); setState(e, 'slashWind'); }
        else {
          const spot = roomSpot(w, e, t.x, t.y, ai.dartMin, ai.dartMax, true);
          if (spot) { e.homeX = spot.x; e.homeY = spot.y; setState(e, 'dart'); }
          else { aimAt(e, t); setState(e, 'slashWind'); }
        }
      }
      break;
    }

    // ---------------------------------------------------------------- BIG PHARMA (D27)
    case 'bigpharma': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5 && e.state !== 'morph') {
        // second phase: he overdoses on his own supply and becomes a giant with laser eyes
        setState(e, 'morph');
        w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
        w.events.push({ type: 'text', x: e.x, y: e.y - 80, text: 'SIDE EFFECTS MAY INCLUDE...', color: 0x9aff6a });
        w.events.push({ type: 'sound', name: 'morph' });
      }
      if (e.count === 0) { e.count = 1; drips(w, e, 2); }
      const bags = w.enemies.filter((o) => o.type === 'dripbag' && !o.dead).length;
      if (bags && e.state !== 'morph') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * ai.dripHeal * bags * dt); // topped up by the drip
      const after = () => { e.atk++; e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.castCooldown; setState(e, 'chase'); };
      if (e.state === 'morph') {
        if (e.stateT >= ai.morphTime) {
          e.phase = 2; e.cd = 0.8; e.atk = 0; setState(e, 'chase'); drips(w, e, 2);
          w.events.push({ type: 'text', x: e.x, y: e.y - 120, text: '...LASER EYES.', color: 0xff3b3b });
          w.events.push({ type: 'shockwave', x: e.x, y: e.y });
        }
      } else if (e.state === 'blink') {
        // teleports across the room
        if (e.n === 0 && e.stateT >= ai.blinkTime / 2) {
          const spot = t ? roomSpot(w, e, t.x, t.y, 260, 420, false) : null;
          if (spot) { e.x = spot.x; e.y = spot.y; }
          e.n = 1;
        }
        if (e.stateT >= ai.blinkTime) setState(e, 'chase');
      } else if (e.state === 'pills') {
        // volleys of pills that curve toward you
        while (e.n < ai.pillBursts && e.stateT >= ai.pillWindup + e.n * ai.pillGap) {
          if (t) aimAt(e, t);
          fan(w, e, 'pill', ai.pillCount, ai.pillArc, ai.pillSpeed, ai.pillDamage * dmg, aimAngle(e), { homing: ai.pillHoming, life: ai.pillLife, effect: 'slow' });
          w.events.push({ type: 'sound', name: 'pill' });
          e.n++;
        }
        if (e.n >= ai.pillBursts) after();
      } else if (e.state === 'clouds') {
        if (e.stateT >= ai.cloudWindup) {
          // gas clouds that linger and slow you down
          for (let i = 0; i < ai.cloudCount && t; i++) {
            const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(90, 190);
            zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.cloudRadius, ai.cloudDelay + i * 0.12, ai.cloudDamage * dmg, { life: ai.cloudTime, tick: ai.cloudTick * dmg, effect: 'slow', effectTime: 0.6, look: 'cloud' });
          }
          w.events.push({ type: 'sound', name: 'lob' });
          after();
        }
      } else if (e.state === 'dose') {
        // TAKE ONE DAILY: the room is a pill box with seven days in it. Stand in the empty ones.
        while (e.n < ai.doses + (e.phase === 2 ? 1 : 0) && e.stateT >= 0.3 + e.n * ai.doseGap) { columns(w, e, 7, e.phase === 2 ? 2 : 3, ai.doseDelay, ai.doseDamage * dmg, t ?? e, 'cloud'); sound(w, 'pill'); e.n++; }
        if (e.stateT >= 0.3 + (ai.doses + (e.phase === 2 ? 1 : 0)) * ai.doseGap + 0.3) after();
      } else if (e.state === 'curse') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.curseWindup) {
          // a fast bolt that weakens your damage
          fan(w, e, 'curse', e.phase === 2 ? 3 : 1, 0.5, ai.curseSpeed, ai.curseDamage * dmg, aimAngle(e), { effect: 'weak', radius: 8 });
          w.events.push({ type: 'sound', name: 'curse' });
          after();
        }
      } else if (e.state === 'lasers') {
        if (e.stateT >= ai.laserWindup + ai.laserTime + 0.2) after();
      } else if (e.state === 'sweep') {
        // one beam turning, then thinking again and turning back, while capsules drop from the ceiling and burst
        if (e.count < 2 && e.stateT >= ai.laserWindup + ai.sweepTime * 0.5) { e.count = 2; for (const b of w.beams) if (b.ownerId === e.id) b.turn *= -1.15; sound(w, 'laserCharge'); }
        while (e.stateT >= ai.laserWindup * 0.5 + e.n * ai.capsuleEvery && e.stateT < ai.laserWindup + ai.sweepTime) {
          if (t) { const a = rng.range(0, 6.28), r = e.n % 2 ? rng.range(120, 260) : 20; zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 52, 0.95, ai.pillDamage * 1.4 * dmg, { look: 'bomb', burst: { kind: 'pill', n: 4, speed: ai.capsuleSpeed, damage: ai.pillDamage * dmg } }); }
          sound(w, 'pill');
          e.n++;
        }
        if (e.stateT >= ai.laserWindup + ai.sweepTime + 0.2) after();
      } else if (t) {
        if (e.phase === 1) {
          if (e.buffT <= 0) { e.buffT = ai.blinkEvery; setState(e, 'blink'); }
          else if (e.cd <= 0) { setState(e, ['pills', 'clouds', 'dose', 'curse'][e.atk % 4]); if (e.state === 'dose') text(w, e, 90, 'TAKE ONE DAILY.', 0x9aff6a); }
          else if (d < 230) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
          else if (d > 430 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        } else if (e.cd <= 0) {
          aimAt(e, t);
          const pick = e.atk % 4;
          const beam = (angle: number, turn: number, life: number) => w.beams.push({
            id: newId(w), ownerId: e.id, angle, turn, delay: ai.laserWindup, life, width: ai.laserWidth, length: ai.laserLength, reach: ai.laserLength, damage: ai.laserDamage * dmg, dead: false,
          });
          if (pick === 0 || pick === 2) {
            // two eye beams that start either side of you and sweep across
            const a = aimAngle(e);
            beam(a - ai.laserSpread, ai.laserTurn, ai.laserTime);
            beam(a + ai.laserSpread, -ai.laserTurn, ai.laserTime);
            setState(e, 'lasers');
          } else if (pick === 1) setState(e, e.atk % 8 === 1 ? 'dose' : 'pills');
          else {
            beam(aimAngle(e) + Math.PI, ai.sweepTurn * (rng.chance(0.5) ? 1 : -1), ai.sweepTime);
            setState(e, 'sweep'); e.count = 1;
          }
          if (e.state !== 'pills' && e.state !== 'dose') w.events.push({ type: 'sound', name: 'laserCharge' });
        } else if (d > 150) chase(w, e, t, ai.giantSpeed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- THE PIT BOSS (D29)
    case 'pitboss': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 110, text: "NOW YOU'VE DONE IT.", color: 0xff3b3b });
      }
      const two = e.phase === 2;
      const fast = two ? 0.8 : 1;
      const afterAttack = () => { e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      const stomp = () => {
        w.shockwaves.push({ id: newId(w), x: e.x, y: e.y, r: 20, maxR: ai.stompRadius, speed: ai.stompSpeed, damage: ai.stompDamage * dmg, hit: [], dead: false });
        w.events.push({ type: 'shockwave', x: e.x, y: e.y });
      };
      if (e.state === 'counter') {
        if (e.stateT >= ai.counterTime) { e.cd2 = ai.counterCooldown; setState(e, 'chase'); }
      } else if (e.state === 'safeWind') {
        if (e.stateT >= ai.safeWindup) { if (t) { e.homeX = t.x; e.homeY = t.y; setState(e, 'safe'); } else afterAttack(); }
      } else if (e.state === 'safe') {
        // DROP THE SAFE: its shadow follows you about, and he follows you too. A safe does not care who is under it.
        if (t) {
          const l = dist(e.homeX, e.homeY, t.x, t.y), k = Math.min(l, ai.safeSpeed * dt);
          if (l > 1) { e.homeX += ((t.x - e.homeX) / l) * k; e.homeY += ((t.y - e.homeY) / l) * k; }
          if (d > 70) chase(w, e, t, def.speed * 1.25, dt);
          if (e.stateT >= 0.7 + e.n * ai.safeDice) { aimAt(e, t); fan(w, e, 'dice', two ? 7 : 5, 1.1, ai.diceSpeed, ai.diceDamage * dmg, aimAngle(e), { bounces: 1, life: 2.4 }); sound(w, 'dice'); e.n++; }
        }
        if (e.stateT >= (e.count ? ai.safeTime * 0.6 : ai.safeTime)) { setState(e, 'safeDrop'); zone(w, e.homeX, e.homeY, ai.safeRadius, ai.safeDelay, ai.safeDamage * dmg, { look: 'safe' }); sound(w, 'lock'); }
      } else if (e.state === 'safeDrop') {
        if (e.stateT >= ai.safeDelay) {
          if (dist(e.x, e.y, e.homeX, e.homeY) < ai.safeRadius + def.radius) { e.count = 0; afterAttack(); e.stunT = ai.safeStun; text(w, e, 110, 'WHO SIGNED FOR THIS?!', 0xffe14a); sound(w, 'crowd'); }
          else if (two && !e.count) { e.count = 1; setState(e, 'safe'); text(w, e, 110, 'ANOTHER ONE.', 0xff3b3b); }
          else { e.count = 0; afterAttack(); }
        }
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup * fast) { stomp(); if (two) setState(e, 'stomp2'); else afterAttack(); }
      } else if (e.state === 'stomp2') {
        if (e.stateT >= ai.stomp2Delay) { stomp(); afterAttack(); }
      } else if (e.state === 'diceWind') {
        if (e.stateT >= ai.diceWindup * fast) {
          if (t) aimAt(e, t);
          fan(w, e, 'dice', ai.diceCount, ai.diceArc, ai.diceSpeed, ai.diceDamage * dmg, aimAngle(e), { bounces: ai.diceBounces, life: 3 });
          if (two) fan(w, e, 'dice', ai.diceCount - 1, ai.diceArc, ai.diceSpeed * 0.7, ai.diceDamage * dmg, aimAngle(e), { bounces: ai.diceBounces, life: 3.4 });
          w.events.push({ type: 'sound', name: 'dice' });
          afterAttack();
        }
      } else if (e.state === 'rainWind') {
        if (e.stateT >= ai.rainWindup * fast) {
          // chips rain from the ceiling: get out of the circles
          for (let i = 0; i < ai.rainCount + (two ? 3 : 0) && t; i++) {
            const a = rng.range(0, 6.28), r = i < 2 ? i * 40 : rng.range(60, ai.rainSpread);
            zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.rainRadius, ai.rainDelay + i * 0.09, ai.rainDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'lob' });
          afterAttack();
        }
      } else if (e.state === 'crapsWind') {
        // he sweeps the whole table: dice from wall to wall
        while (e.n < ai.crapsRows + (two ? 1 : 0) && e.stateT >= ai.crapsWindup + e.n * ai.crapsGap) { curtain(w, e, (['left', 'right', 'top'] as const)[(e.n + e.atk) % (two ? 3 : 2)], 'dice', ai.crapsSpeed, ai.diceDamage * dmg, t ?? e, ai.crapsHole); sound(w, 'dice'); e.n++; }
        if (e.stateT >= ai.crapsWindup + (ai.crapsRows + (two ? 1 : 0)) * ai.crapsGap) { e.atk++; afterAttack(); }
      } else if (e.state === 'chargeWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.chargeWindup * fast) setState(e, 'charge');
      } else if (e.state === 'charge') {
        // cannot be parried: dash out of the way. If he hits a wall he stuns himself.
        const moved = goDir(w, e, e.dirX, e.dirY, ai.chargeSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 6, ai.chargeDamage * dmg, true)) e.n = 1;
        if (!moved && e.stateT > 0.12) {
          afterAttack();
          e.stunT = ai.wallDaze;
          w.events.push({ type: 'text', x: e.x, y: e.y - 110, text: 'CRASH!', color: 0xffe14a });
          w.events.push({ type: 'sound', name: 'shockwave' });
        } else if (e.stateT >= ai.chargeTime) afterAttack();
      } else if (t) {
        // D29 — the Smash-style counter: he reads a wind-up (a chip throw or a charging gun) and braces to throw it back.
        const sawWindup = w.players.some((p) => !p.dead && (p.chargeT >= CHIP_THROW.windupThreshold || p.gunCharge >= CHIP_THROW.windupThreshold) && dist(p.x, p.y, e.x, e.y) < ai.counterSightRange);
        if (e.cd2 <= 0 && (sawWindup || e.buffT <= 0)) {
          e.buffT = ai.randomCounterEvery * rng.range(0.7, 1.3);
          setState(e, 'counter');
          w.events.push({ type: 'counterStance', x: e.x, y: e.y });
        } else if (e.cd <= 0) {
          const r = rng.next();
          aimAt(e, t);
          if (f.fightT >= e.t2 + ai.safeEvery) { e.t2 = f.fightT; e.count = 0; setState(e, 'safeWind'); text(w, e, 110, 'DROP THE SAFE.', 0xff3b3b); }
          else if (d < 230) setState(e, r < 0.45 ? 'stompWind' : r < 0.75 ? 'chargeWind' : 'rainWind');
          else setState(e, r < 0.2 ? 'crapsWind' : r < 0.38 ? 'diceWind' : r < 0.6 ? 'chargeWind' : r < 0.85 ? 'rainWind' : 'stompWind');
        } else if (d > 70) chase(w, e, t, def.speed * (two ? 1.25 : 1), dt);
      }
      break;
    }

    // ---------------------------------------------------------------- CLAWDIA: only a coin opens her
    case 'clawdia': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; text(w, e, 90, 'TILT! TILT! TILT!', 0xff3b3b); }
      const two = e.phase === 2;
      const after = () => { e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'claw') {
        // the claw keeps coming down on your shadow
        const n = two ? 5 : 3;
        if (e.n < n && e.stateT >= e.n * ai.clawGap && t) { zone(w, t.x, t.y, ai.clawRadius, ai.clawTrack - (two ? 0.15 : 0), ai.clawDamage * dmg, { look: 'claw' }); e.n++; sound(w, 'claw'); }
        if (e.n >= n && e.stateT >= n * ai.clawGap + 0.4) after();
      } else if (e.state === 'ballWind') {
        // prize capsules: they land where you are, then pop open
        while (e.n < ai.capsules + (two ? 2 : 0) && e.stateT >= ai.ballWindup + e.n * 0.16) {
          const a = rng.range(0, 6.28), r = e.n === 0 ? 0 : rng.range(90, 260);
          if (t) zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 46, 0.95, ai.ballDamage * 1.3 * dmg, { look: 'bomb', burst: { kind: 'ball', n: two ? 6 : 5, speed: ai.ballSpeed, damage: ai.ballDamage * dmg } });
          e.n++; sound(w, 'cork');
        }
        if (e.stateT >= ai.ballWindup + 1.1) after();
      } else if (e.state === 'plushWind') {
        if (e.stateT >= ai.plushWindup) {
          for (let i = 0; i < ai.plushCount + (two ? 1 : 0); i++) {
            const a = rng.range(0, 6.28), p = spawnEnemy(w, 'plush', e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, e.level);
            if (blocked(f, p.x, p.y, 16, 0, true)) { p.x = e.x; p.y = e.y; }
            p.bossRoom = true; p.angry = true; p.state = 'chase';
          }
          sound(w, 'prize'); after();
        }
      } else if (e.state === 'tiltWind') {
        if (e.stateT >= ai.tiltWindup) { setState(e, 'tilt'); e.count = rng.int(0, 1); text(w, e, 90, 'TILT!', 0xff3b3b); }
      } else if (e.state === 'tilt') {
        // somebody is shaking the machine: every ball in the place rolls to one side, then the other
        const rows = ai.tiltRows + (two ? 2 : 0);
        while (e.n < rows && e.stateT >= e.n * ai.tiltGap) {
          curtain(w, e, (two && e.n % 3 === 2 ? 'top' : (e.n + e.count) % 2 ? 'left' : 'right'), 'ball', ai.tiltSpeed, ai.ballDamage * dmg, t ?? e, ai.tiltHole);
          e.n++; sound(w, 'shockwave'); w.events.push({ type: 'shockwave', x: e.x, y: e.y });
        }
        if (e.stateT >= rows * ai.tiltGap + 0.4) after();
      } else if (t) {
        if (e.cd <= 0) {
          e.atk++;
          const pets = w.enemies.filter((o) => !o.dead && (o.type === 'plush' || o.type === 'plushling')).length;
          setState(e, e.atk % 4 === 0 ? 'tiltWind' : e.atk % 3 === 0 && pets < ai.plushMax ? 'plushWind' : e.atk % 2 ? 'claw' : 'ballWind');
        } else if (d > 160) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ---------------------------------------------------------------- DEEP TISSUE: cool him down
    case 'deeptissue': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; text(w, e, 100, 'DEEPER.', 0xff3b3b); }
      const two = e.phase === 2;
      const after = () => { e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'chargeWind') {
        if (t && e.stateT < ai.chargeWindup * 0.75) aimAt(e, t);
        if (e.stateT >= ai.chargeWindup) setState(e, 'charge');
      } else if (e.state === 'charge') {
        const moved = goDir(w, e, e.dirX, e.dirY, ai.chargeSpeed, dt);
        if (tileAtWorld(f, e.x, e.y) === T_COLD) {
          after(); e.open = ai.openTime; e.stunT = ai.shockStun;
          text(w, e, 100, 'COLD!! COLD COLD COLD!', 0x9ae8ff); sound(w, 'splash');
          w.events.push({ type: 'explosion', x: e.x, y: e.y, r: 90 });
          return;
        }
        if (e.n === 0 && strike(w, e, def.radius + 6, ai.chargeDamage * dmg, true)) { e.n = 1; if (t) shove(t, e.dirX, e.dirY, 520); }
        if (!moved && e.stateT > 0.12) { after(); e.stunT = 0.6; sound(w, 'shockwave'); }
        else if (e.stateT >= ai.chargeTime) after();
      } else if (e.state === 'stoneWind') {
        if (e.stateT >= ai.stoneWindup) {
          for (let i = 0; i < ai.stones + (two ? 2 : 0) && t; i++) {
            const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(70, 210);
            zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.stoneRadius, ai.stoneDelay + i * 0.1, ai.stoneDamage * dmg, { life: ai.stoneTime, tick: ai.stoneTick * dmg, look: 'stone' });
          }
          sound(w, 'lob'); after();
        }
      } else if (e.state === 'slamWind') {
        if (e.stateT >= ai.slamWindup) { wave(w, e, ai.slamSpeed, ai.slamReach, ai.slamDamage * dmg); if (two && e.n === 0) { e.n = 1; e.stateT = ai.slamWindup - 0.4; } else after(); }
      } else if (e.state === 'towelWind') {
        if (e.stateT >= ai.towelWindup) { setState(e, 'towel'); e.count = rng.int(0, 1); }
      } else if (e.state === 'towel') {
        // hot towels cracked right across the room: down, across, down...
        const beats = ai.towelBeats + (two ? 2 : 0);
        while (e.n < beats && e.stateT >= e.n * ai.towelGap) { lanes(w, e, (e.n + e.count) % 2 === 0, ai.towelThick, ai.towelSpace - (two ? 30 : 0), ai.towelDelay, ai.towelDamage * dmg, t ?? e, 'steam'); e.n++; sound(w, 'card'); }
        if (e.stateT >= beats * ai.towelGap + 0.3) after();
      } else if (e.state === 'saunaWind') {
        // long enough for whoever is furthest from the water to walk there
        if (e.stateT >= ai.saunaWindup) { setState(e, 'sauna'); e.a = Math.max(ai.saunaTime, ...w.players.filter((p) => !p.dead).map((p) => (toPool(w, p) / PLAYER.speed) * 1.15 + 0.8)); sound(w, 'laserCharge'); }
      } else if (e.state === 'sauna') {
        // SAUNA: the whole room cooks. Only the cold pools are safe... and then he comes to get you out of yours
        if (e.n < (two ? 2 : 1) && e.stateT >= 0.9 + e.n * 0.8) { wave(w, e, ai.slamSpeed, ai.slamReach * 1.4, ai.slamDamage * dmg); e.n++; } // and stamps about while you run
        if (e.stateT >= e.a) {
          for (const p of w.players) if (!p.dead && inBossRoom(f, p.x, p.y) && tileAtWorld(f, p.x, p.y) !== T_COLD) damagePlayer(w, p, ai.saunaDamage * dmg);
          w.events.push({ type: 'sauna' }); sound(w, 'splash');
          if (t) aimAt(e, t);
          setState(e, 'chargeWind'); text(w, e, 100, 'OUT OF THE POOL!', 0xff8a5a);
        }
      } else if (t) {
        if (e.cd <= 0) {
          e.atk++; aimAt(e, t);
          if (e.atk % ai.saunaEvery === 4 && toPool(w, t) < Infinity) { setState(e, 'saunaWind'); text(w, e, 100, 'SAUNA TIME. EVERYBODY SWEATS.', 0xff8a5a); }
          else setState(e, e.atk % 2 === 1 ? 'chargeWind' : e.atk % 4 === 2 ? 'towelWind' : e.atk % 8 === 0 ? 'slamWind' : 'stoneWind');
        } else if (d > 120) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ---------------------------------------------------------------- ANITA JACKPOT: get her into the light
    case 'anita': {
      const light = f.spots.find((s) => s.boss);
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; text(w, e, 80, 'ENCORE!', 0xff5ad1); }
      const two = e.phase === 2;
      if (light) {
        light.left += dt;
        if (dist(e.x, e.y, light.x, light.y) < light.r) e.open = 0.12;
        // the operator swings the light somewhere new now and then
        if (light.left > ai.lightMove && e.state !== 'steal' && e.state !== 'stage' && br) {
          light.left = 0;
          light.vx = center(rng.int(br.tx + 4, br.tx + br.tw - 5)); light.vy = center(rng.int(br.ty + 4, br.ty + br.th - 5));
        }
        if (light.vx) {
          const l = dist(light.x, light.y, light.vx, light.vy);
          if (l > 6) { light.x += ((light.vx - light.x) / l) * 240 * dt; light.y += ((light.vy - light.y) / l) * 240 * dt; }
        }
        // somebody else in her spotlight? absolutely not
        const thief = w.players.some((p) => !p.dead && dist(p.x, p.y, light.x, light.y) < light.r);
        e.pot = thief ? e.pot + dt : Math.max(0, e.pot - dt);
        if (e.state === 'chase' && e.cd2 <= 0 && (e.pot > 0.9 || e.atk >= ai.stealEvery)) {
          e.atk = 0; e.pot = 0; setState(e, 'steal'); text(w, e, 80, thief ? 'THAT IS MY LIGHT.' : 'WATCH ME.', 0xff5ad1);
        }
      }
      const after = () => { e.atk++; e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'steal' && light) {
        // a leap into the spotlight
        const l = dist(e.x, e.y, light.x, light.y);
        if (l > 14 && e.stateT < 1.2) { e.x += ((light.x - e.x) / l) * Math.min(l, ai.stealSpeed * dt); e.y += ((light.y - e.y) / l) * Math.min(l, ai.stealSpeed * dt); e.moving = true; }
        else {
          wave(w, e, ai.dropSpeed, ai.dropReach * 0.6, ai.dropDamage * dmg);
          for (const p of w.players) if (dist(p.x, p.y, e.x, e.y) < light.r) shove(p, p.x - e.x || 1, p.y - e.y, 700);
          setState(e, 'stage'); e.count = 0; light.left = 0;
        }
      } else if (e.state === 'stage') {
        // performs in the light: she hits hardest here, and it is the only time she can really be hurt
        // CHOREOGRAPHY: the dance floor lights up on the beat. Step where it is dark.
        const beats = ai.beats + (two ? 2 : 0);
        while (e.n < beats && e.stateT >= ai.songWindup + e.n * ai.beatGap) { checker(w, e, ai.square, e.n % 2, ai.beatDelay, ai.songDamage * dmg, t ?? e, 'fire'); e.n++; sound(w, 'note'); }
        if (two && e.stateT >= 1.2 && e.count === 0) { e.count = 1; if (t) { aimAt(e, t); fan(w, e, 'heel', ai.heelCount, ai.heelArc, ai.heelSpeed * 0.8, ai.heelDamage * dmg); sound(w, 'knife'); } }
        if (e.stateT >= ai.stage) { e.cd2 = 3.5; after(); e.atk = 0; }
      } else if (e.state === 'heelWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.heelWindup) { fan(w, e, 'heel', ai.heelCount + (two ? 2 : 0), ai.heelArc, ai.heelSpeed, ai.heelDamage * dmg); sound(w, 'knife'); after(); }
      } else if (e.state === 'dropWind') {
        if (e.stateT >= ai.dropWindup) { text(w, e, 70, 'DEATH DROP', 0xff5ad1); wave(w, e, ai.dropSpeed, ai.dropReach, ai.dropDamage * dmg); after(); }
      } else if (e.state === 'boa') {
        while (e.n < ai.boaCount && e.stateT >= ai.boaWindup + e.n * ai.boaGap) {
          const k = e.n / (ai.boaCount - 1) - 0.5;
          shoot(w, e, 'feather', aimAngle(e) + k * ai.boaSweep * (e.atk % 2 ? 1 : -1), ai.boaSpeed, ai.boaDamage * dmg, { wave: 1.6, radius: 7, life: 3 }); e.n++;
          if (e.n % 3 === 0) sound(w, 'card');
        }
        if (e.n >= ai.boaCount) after();
      } else if (t) {
        if (e.cd <= 0) { aimAt(e, t); setState(e, d < 170 ? 'dropWind' : e.atk % 2 ? 'boa' : 'heelWind'); }
        else {
          const s = Math.floor(w.time / 2) % 2 ? 1 : -1;
          if (d > 330 || !sees(w, e, t)) chase(w, e, t, def.speed, dt); else goDir(w, e, (-(t.y - e.y) / d) * s, ((t.x - e.x) / d) * s, def.speed, dt);
        }
      }
      return;
    }

    // ---------------------------------------------------------------- THE GREAT VANISHO: find the real one
    case 'vanisho': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; text(w, e, 80, 'AND NOW, WITH KNIVES!', 0xc08cff); }
      const two = e.phase === 2;
      const mine = w.enemies.filter((o) => o.type === 'decoy' && !o.dead && o.targetId === e.id);
      const after = () => { e.atk++; e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      const clear = () => { for (const o of mine) { o.dead = true; w.events.push({ type: 'kill', x: o.x, y: o.y, enemy: 'poof' }); } };
      if (e.state === 'shell' && br) {
        // three of him, shuffled like a shell game
        const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2) * TILE;
        if (e.n === 0) {
          e.n = 1; e.count = rng.int(0, 2);
          for (let i = 0; i < 3; i++) if (i !== e.count) { const o = spawnEnemy(w, 'decoy', cx, cy, e.level); o.hp = o.maxHp = 1; o.targetId = e.id; o.count = i; o.bossRoom = true; o.state = 'under'; }
          w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
          w.events.push({ type: 'explosion', x: e.x, y: e.y, r: 60 });
        }
        const k = Math.min(1, e.stateT / 0.35), spin = Math.sin((e.stateT / ai.shellTime) * Math.PI) * (two ? 9 : 6) * dt;
        e.a += spin * (e.seed < 0.5 ? 1 : -1);
        for (const o of [e, ...w.enemies.filter((q) => q.type === 'decoy' && !q.dead && q.targetId === e.id)]) {
          const a = e.a + (o.count / 3) * Math.PI * 2;
          o.x = cx + Math.cos(a) * ai.shellRadius * k; o.y = cy + Math.sin(a) * ai.shellRadius * 0.72 * k;
        }
        if (e.stateT >= ai.shellTime) { for (const o of w.enemies) if (o.type === 'decoy' && o.targetId === e.id) setState(o, 'chase'); setState(e, 'guess'); }
      } else if (e.state === 'guess') {
        // your move. (Only the real one has a shadow.) Being hit sends him to 'found': see hurtEnemy
        if (e.stateT >= ai.guessTime) { clear(); text(w, e, 80, 'TOO SLOW!', 0xc08cff); ring(w, e, 'dove', 12, ai.doveSpeed, ai.doveDamage * dmg, 0, { homing: 0.6, life: 3, radius: 7 }); after(); }
      } else if (e.state === 'found') {
        clear(); text(w, e, 80, 'TA-DA? ...OW.', 0xffe14a); sound(w, 'crowd');
        after(); e.stunT = ai.foundStun;
      } else if (e.state === 'cardWind') {
        // PICK A CARD: a ring of them appears around YOU and closes in. One is missing.
        const cages = ai.cages + (two ? 1 : 0);
        while (e.n < cages && e.stateT >= ai.cardWindup + e.n * ai.cageGap) {
          const n = ai.cageCards, gap = rng.int(0, n - 1);
          if (t) for (let i = 0; i < n; i++) {
            if ((i - gap + n) % n < ai.cageHole) continue;
            const a = (i / n) * Math.PI * 2, x = t.x + Math.cos(a) * ai.cageRadius, y = t.y + Math.sin(a) * ai.cageRadius;
            if (blocked(f, x, y, 6, 0, false)) continue;
            spawnProjectile(w, { kind: 'card', x, y, vx: -Math.cos(a) * ai.cageSpeed, vy: -Math.sin(a) * ai.cageSpeed, damage: ai.cardDamage * dmg, radius: 7, wait: ai.cageWait, life: (ai.cageRadius * 1.25) / ai.cageSpeed });
          }
          e.n++; sound(w, 'card');
        }
        if (e.stateT >= ai.cardWindup + cages * ai.cageGap) after();
      } else if (e.state === 'swordWind') {
        // SWORDS THROUGH THE BOX: they hang in the air in a row, then all go at once
        const rows = two ? 4 : 2;
        while (e.n < rows && e.stateT >= ai.swordWindup + e.n * ai.swordGap) {
          const up = e.n % 2 === 1, dir = rng.chance(0.5) ? 1 : -1, far = 330, hole = rng.int(1, ai.swords - 2);
          if (t) for (let i = 0; i < ai.swords; i++) {
            if (i === hole) continue;
            const off = (i - (ai.swords - 1) / 2) * ai.swordSpace, x = t.x + (up ? off : -dir * far), y = t.y + (up ? -dir * far * 0.8 : off);
            if (blocked(f, x, y, 6, 0, false) || !inBossRoom(f, x, y)) continue;
            spawnProjectile(w, { kind: 'knife', x, y, vx: up ? 0 : dir * ai.knifeSpeed, vy: up ? dir * ai.knifeSpeed : 0, damage: ai.knifeDamage * dmg, radius: 6, wait: ai.swordWait, life: 1.7 });
          }
          e.n++; sound(w, 'knife');
        }
        if (e.stateT >= ai.swordWindup + rows * ai.swordGap + 0.3) after();
      } else if (e.state === 'doveWind') {
        if (e.stateT >= ai.doveWindup) { if (t) aimAt(e, t); fan(w, e, 'dove', ai.doves, ai.doveArc, ai.doveSpeed, ai.doveDamage * dmg, aimAngle(e), { homing: ai.doveHoming, life: ai.doveLife, radius: 7 }); sound(w, 'dove'); after(); }
      } else if (e.state === 'knifeWind') {
        while (e.n < ai.knives && e.stateT >= ai.knifeWindup + e.n * ai.knifeGap) { if (t) aimAt(e, t); shoot(w, e, 'knife', aimAngle(e) + rng.range(-0.12, 0.12), ai.knifeSpeed, ai.knifeDamage * dmg); e.n++; sound(w, 'knife'); }
        if (e.n >= ai.knives) after();
      } else if (e.state === 'hatWind') {
        if (e.stateT >= ai.hatWindup) {
          for (let i = 0; i < ai.hats + (two ? 2 : 0) && t; i++) { const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(60, 200); zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.hatRadius, ai.hatDelay + i * 0.12, ai.hatDamage * dmg, { look: 'hat' }); }
          sound(w, 'lob'); after();
        }
      } else if (t) {
        if (e.cd <= 0) {
          if (e.atk % ai.shellEvery === ai.shellEvery - 1) { setState(e, 'shell'); text(w, e, 80, 'KEEP YOUR EYE ON THE MAGICIAN!', 0xc08cff); sound(w, 'morph'); }
          else { aimAt(e, t); setState(e, (two ? ['knifeWind', 'cardWind', 'swordWind', 'hatWind', 'doveWind'] : ['cardWind', 'swordWind', 'doveWind', 'hatWind'])[(e.atk + (e.seed < 0.5 ? 0 : 1)) % (two ? 5 : 4)]); }
        } else if (d < 200) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
        else if (d > 360) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ---------------------------------------------------------------- BIG CASINO
    case 'bigcasino': {
      if (!br) return;
      const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2) * TILE;
      if (e.phase === 1 && e.hp < e.maxHp * 0.67) {
        e.phase = 2; e.cd = 2;
        for (const o of w.enemies) if (o.type === 'riot' && o.bossRoom) o.dead = true;
        text(w, e, 110, 'PLACE YOUR BETS!', 0xffe14a);
        f.roulette = { tx: br.tx, ty: br.ty, tw: br.tw, th: br.th, t: ai.callTime + 1.5, period: ai.callTime, call: rng.chance(0.5) ? 1 : 0, damage: ai.wrongDamage * dmg, flash: 0, patch: 3 };
      }
      if (e.phase === 2 && e.hp < e.maxHp * 0.34 && e.state !== 'morph') {
        f.roulette = null; w.projectiles = w.projectiles.filter((q) => q.fromPlayer); w.zones.length = 0;
        setState(e, 'morph'); e.stunT = 0; text(w, e, 120, 'YOU WANT A JACKPOT? I *AM* THE JACKPOT!', 0xff3b3b);
        sound(w, 'morph'); w.events.push({ type: 'morph', x: e.x, y: e.y });
        return;
      }
      e.t2 -= dt;
      const after = () => { e.atk++; e.cd = e.phase === 3 ? ai.phase3Cooldown : e.phase === 2 ? ai.phase2Cooldown : ai.attackCooldown; setState(e, e.phase === 3 ? 'reels' : 'chase'); };
      if (e.state === 'morph') {
        const l = dist(e.x, e.y, cx, cy);
        if (l > 4) { e.x += ((cx - e.x) / l) * Math.min(l, 260 * dt); e.y += ((cy - e.y) / l) * Math.min(l, 260 * dt); }
        if (e.stateT >= ai.morphTime) { e.phase = 3; e.list = [0, 0, 0]; e.count = w.stats.parries; setState(e, 'reels'); e.cd = 1.4; w.events.push({ type: 'shockwave', x: e.x, y: e.y }); }
        return;
      }
      if (e.phase === 3) {
        // he IS the machine. Parry something, or feed him a chip: each one stops a reel on 7
        if (w.stats.parries > e.count) { e.count = w.stats.parries; const s = e.state; e.state = 'reels'; lockReel(w, e); if (e.stunT <= 0) e.state = s; }
        if (e.list.every((r) => r === 7) && e.open <= 0) { e.list = [0, 0, 0]; text(w, e, 120, 'NO. NO NO NO. RESPIN!', 0xff8a8a); }
        for (let i = 0; i < 3; i++) if (e.list[i] !== 7) e.list[i] = Math.floor(w.time * 9 + i * 2.3) % 6;
        if (e.state === 'coins') {
          // COIN WATERFALL: sheets of money, first from the top, then from the sides
          while (e.n < ai.fallRows && e.stateT >= e.n * ai.fallGap) { curtain(w, e, (['top', 'left', 'top', 'right', 'bottom'] as const)[e.n % 5], 'coin', ai.coinSpeed, ai.coinDamage * dmg, t ?? e, ai.fallHole); e.n++; sound(w, 'coin'); }
          if (e.stateT >= ai.fallRows * ai.fallGap) after();
        } else if (e.state === 'lasers') {
          if (e.stateT >= 1 + ai.laserTime) after();
        } else if (e.state === 'bigRings') {
          // PAYLINES: his reels and his lines light up across the whole floor
          while (e.n < ai.lineBeats && e.stateT >= 0.3 + e.n * ai.lineGap) {
            if (e.n % 3 === 0) columns(w, e, 7, 2, ai.lineDelay, ai.ringDamage * dmg, t ?? e, 'bomb'); else lanes(w, e, e.n % 3 === 1, 92, 230, ai.lineDelay, ai.ringDamage * dmg, t ?? e, 'fire');
            e.n++; sound(w, 'reelStop');
          }
          if (e.stateT >= 0.3 + ai.lineBeats * ai.lineGap + 0.2) after();
        } else if (e.state === 'plinko') {
          // THE BIG DROP: giant plinko balls bounce down the whole room, left or right at every row. Each one has a bulb under its next landing
          if (br && e.n < ai.plinkoWaves && e.stateT >= e.n * ai.plinkoGap) { plinko(w, e, t ?? e, dmg); e.n++; sound(w, 'ballDrop'); }
          if (e.stateT >= ai.plinkoWaves * ai.plinkoGap + 0.8) after();
        } else if (e.state === 'bombs') {
          if (e.stateT >= 0.4 && e.n === 0 && t) { e.n = 1; for (let i = 0; i < ai.bombs; i++) { const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(70, 260); zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.bombRadius, ai.bombDelay + i * 0.08, ai.bombDamage * dmg, { look: 'bomb' }); } sound(w, 'fuse'); }
          if (e.stateT >= 1.1) after();
        } else if (e.cd <= 0) {
          setState(e, ['coins', 'bombs', 'plinko', 'lasers', 'bigRings'][e.atk % 5]); if (e.state === 'plinko') text(w, e, 120, 'DROP THE BALLS!', 0xffe14a); e.a = rng.range(0, 6);
          if (e.state === 'lasers') { const a = rng.range(0, 6), s = rng.chance(0.5) ? 1 : -1; for (let k = 0; k < 3; k++) beam(w, e, a + (k / 3) * 6.283, ai.laserTurn * 0.6 * s, 1, ai.laserTime, ai.laserWidth, ai.laserLength, ai.laserDamage * dmg); sound(w, 'laserCharge'); }
        }
        return;
      }
      // phases 1 and 2: the man
      if (e.phase === 1 && e.cd2 <= 0 && !w.enemies.some((o) => o.type === 'riot' && !o.dead && o.bossRoom)) {
        if (e.pot === 0) e.cd2 = ai.guardEvery; else guests(w, e, 'riot', 1);
        e.pot = e.pot ? 0 : 1;
        if (e.pot === 0) text(w, e, 100, 'BOYS!', 0xffe14a);
      }
      if (e.state === 'cigarWind') {
        if (e.stateT >= ai.cigarWindup) { for (let i = 0; i < ai.cigars && t; i++) { const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(80, 220); zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.cigarRadius, ai.cigarDelay + i * 0.12, ai.cigarDamage * dmg, { life: ai.cigarTime, tick: ai.cigarTick * dmg, look: 'fire' }); } sound(w, 'lob'); after(); }
      } else if (e.state === 'bagWind') {
        if (e.stateT >= ai.bagWindup) { if (t) aimAt(e, t); fan(w, e, 'bag', ai.bags, ai.bagArc, ai.bagSpeed, ai.bagDamage * dmg, aimAngle(e), { bounces: ai.bagBounces, life: 3.4, radius: 9 }); sound(w, 'dice'); after(); }
      } else if (e.state === 'dealWind') {
        // the house deals from both sides
        while (e.n < ai.dealRows + (e.phase === 2 ? 1 : 0) && e.stateT >= ai.bagWindup + e.n * ai.dealGap) { curtain(w, e, (['left', 'right', 'top'] as const)[e.n % 3], 'chip', ai.dealSpeed, ai.bagDamage * dmg, t ?? e, ai.dealHole, { chipIdx: 4 }); e.n++; sound(w, 'dice'); }
        if (e.stateT >= ai.bagWindup + (ai.dealRows + (e.phase === 2 ? 1 : 0)) * ai.dealGap) after();
      } else if (e.state === 'caneWind') {
        if (t && e.stateT < ai.caneWindup * 0.8) aimAt(e, t);
        if (e.stateT >= ai.caneWindup) setState(e, 'cane');
      } else if (e.state === 'cane') {
        goDir(w, e, e.dirX, e.dirY, ai.caneSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 12, ai.caneDamage * dmg)) e.n = 1;
        if (e.state === 'cane' && e.stateT >= ai.caneTime) after();
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup) { wave(w, e, ai.stompSpeed, ai.stompReach, ai.stompDamage * dmg); after(); }
      } else if (t) {
        if (e.cd <= 0) { aimAt(e, t); const r = rng.next(); setState(e, d < 200 && r < 0.4 ? 'stompWind' : e.atk % 4 === 3 ? 'dealWind' : r < 0.42 ? 'bagWind' : r < 0.7 ? 'cigarWind' : 'caneWind'); }
        else if (d > 110) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ---------------------------------------------------------------- THE ONE-ARMED BANDIT (super boss)
    case 'bandit': {
      if (!t) return;
      const mad = e.hp < e.maxHp * 0.5;
      const after = () => { e.atk++; e.cd = ai.attackCooldown * (mad ? 0.7 : 1); setState(e, 'chase'); };
      if (e.state === 'pull') {
        // pulling his own arm: hurt him enough while he does it and the machine jams
        if (e.pot >= e.maxHp * ai.jamShare) { e.pot = 0; after(); e.stunT = ai.jamStun; text(w, e, 110, 'JAMMED!!', 0xffe14a); sound(w, 'deny'); w.events.push({ type: 'explosion', x: e.x, y: e.y, r: 90 }); }
        else if (e.stateT >= ai.pullTime) { e.pot = 0; setState(e, 'pays'); text(w, e, 110, 'JACKPOT!', 0xff3b3b); sound(w, 'jackpot'); }
      } else if (e.state === 'pays') {
        // his reels come down on the room: three of the five columns pay out, over and over
        const spins = ai.payouts + (mad ? 2 : 0);
        while (e.n < spins && e.stateT >= e.n * ai.payGap) { columns(w, e, 5, mad ? 1 : 2, ai.payDelay, ai.jackpotDamage * dmg, t, 'bomb'); if (e.n % 2) { aimAt(e, t); fan(w, e, 'seven', 3, 0.9, ai.jackpotSpeed, ai.jackpotDamage * dmg, aimAngle(e), { radius: 9, life: 3 }); } e.n++; sound(w, 'reelStop'); }
        if (e.stateT >= spins * ai.payGap + 0.2) after();
      } else if (e.state === 'spray') {
        while (e.stateT >= ai.sprayWindup + e.n * ai.sprayGap && e.n * ai.sprayGap < ai.sprayTime) {
          shoot(w, e, 'coin', aimAngle(e) + Math.sin(e.n * 0.35) * ai.spraySweep * 0.5, ai.spraySpeed, ai.sprayDamage * dmg, { life: 2.6 }); e.n++; if (e.n % 4 === 0) sound(w, 'coin');
        }
        if (e.stateT >= ai.sprayWindup + ai.sprayTime) after();
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup) { wave(w, e, ai.stompSpeed, ai.stompReach, ai.stompDamage * dmg); after(); }
      } else if (e.state === 'reelWind') {
        if (e.stateT >= ai.reelWindup) { aimAt(e, t); fan(w, e, 'seven', ai.reels + (mad ? 2 : 0), 0.7, ai.reelSpeed, ai.reelDamage * dmg, aimAngle(e), { bounces: ai.reelBounces, life: 5, radius: 11 }); sound(w, 'reelStop'); after(); }
      } else if (e.cd <= 0) {
        aimAt(e, t);
        if (e.atk % ai.pullEvery === ai.pullEvery - 1) { e.pot = 0; setState(e, 'pull'); text(w, e, 110, 'BIG MONEY... BIG MONEY...', 0xffe14a); sound(w, 'lever'); }
        else setState(e, d < 180 ? 'stompWind' : e.atk % 2 ? 'reelWind' : 'spray');
      } else if (d > 120) chase(w, e, t, def.speed * (mad ? 1.3 : 1), dt);
      return;
    }
  }
}

/** Called when the roulette ball lands and Big Casino is standing on the wrong colour. */
export function houseLoses(w: World, e: Enemy): void {
  const ai = ENEMIES.bigcasino.ai;
  if (e.phase !== 2 || e.state === 'morph') return;
  setState(e, 'chase'); e.stunT = ai.wrongStun; e.open = ai.wrongStun;
  text(w, e, 110, 'THE HOUSE LOSES!', 0xffe14a); sound(w, 'crowd');
}
