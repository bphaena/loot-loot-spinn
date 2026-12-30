// The bosses. Every one of them has a trick: something to work out besides dodging and shooting.
// While the trick is unsolved they are armoured (see armour() in core.ts), never fully immune.

import { CHIP_THROW, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { aimAngle, aimAt, chase, fan, go, goDir, ring, roomSpot, sees, setState, shoot, shove, sound, spawnEnemy, strike, text, wave, zone } from './ai';
import { blocked, dist, newId, rngOf } from './core';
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
      } else if (e.state === 'spinWind') {
        if (e.stateT >= ai.spinWindup) { setState(e, 'spin'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'spin') {
        // spins on the spot spraying champagne in a spiral
        while (e.stateT >= e.n * ai.spinGap && e.n * ai.spinGap < ai.spinTime) {
          for (let k = 0; k < ai.spinArms; k++) shoot(w, e, 'champagne', e.a + (k / ai.spinArms) * Math.PI * 2, ai.spinSpeed, ai.spinDamage * dmg, { life: 3 });
          e.a += ai.spinTurn; e.n++;
          if (e.n % 4 === 0) w.events.push({ type: 'sound', name: 'spray' });
        }
        if (e.stateT >= ai.spinTime) after();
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
          setState(e, e.phase === 2 && e.atk % 3 === 0 ? 'spinWind' : r < 0.45 ? 'corkWind' : 'windup');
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
      } else if (e.state === 'shuffleWind') {
        if (e.stateT >= ai.shuffleWindup) { setState(e, 'shuffle'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'shuffle') {
        // deals the whole deck out in a spiral
        const arms = two ? 3 : 2;
        while (e.stateT >= e.n * ai.shuffleGap && e.n * ai.shuffleGap < ai.shuffleTime) {
          for (let k = 0; k < arms; k++) shoot(w, e, 'card', e.a + (k / arms) * Math.PI * 2, ai.shuffleSpeed, ai.shuffleDamage * dmg, { life: 3.2 });
          e.a += ai.shuffleTurn * (e.atk % 2 ? 1 : -1); e.n++;
          if (e.n % 3 === 0) w.events.push({ type: 'sound', name: 'card' });
        }
        if (e.stateT >= ai.shuffleTime) {
          // the comedown: this is your window
          e.atk++; e.cd = 0.6; setState(e, 'chase'); e.stunT = ai.crash;
          text(w, e, 70, 'crashing...', 0xffe14a); sound(w, 'deny');
        }
      } else if (t && e.cd <= 0) {
        if (e.atk % ai.shuffleEvery === ai.shuffleEvery - 1) setState(e, 'shuffleWind');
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
        // one beam turning all the way round, with rings of pills on top
        while (e.stateT >= ai.laserWindup + e.n * ai.ringEvery && e.stateT < ai.laserWindup + ai.sweepTime) {
          ring(w, e, 'pill', ai.ringCount, ai.ringSpeed, ai.pillDamage * dmg, e.n * 0.26, { life: 4 });
          w.events.push({ type: 'sound', name: 'pill' });
          e.n++;
        }
        if (e.stateT >= ai.laserWindup + ai.sweepTime + 0.2) after();
      } else if (t) {
        if (e.phase === 1) {
          if (e.buffT <= 0) { e.buffT = ai.blinkEvery; setState(e, 'blink'); }
          else if (e.cd <= 0) setState(e, ['pills', 'clouds', 'curse'][e.atk % 3]);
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
          } else if (pick === 1) setState(e, 'pills');
          else {
            beam(aimAngle(e) + Math.PI, ai.sweepTurn * (rng.chance(0.5) ? 1 : -1), ai.sweepTime);
            setState(e, 'sweep');
          }
          if (e.state !== 'pills') w.events.push({ type: 'sound', name: 'laserCharge' });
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
          if (d < 230) setState(e, r < 0.45 ? 'stompWind' : r < 0.75 ? 'chargeWind' : 'rainWind');
          else setState(e, r < 0.35 ? 'diceWind' : r < 0.6 ? 'chargeWind' : r < 0.85 ? 'rainWind' : 'stompWind');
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
        if (e.stateT >= ai.ballWindup) { ring(w, e, 'ball', ai.ballCount + (two ? 3 : 0), ai.ballSpeed, ai.ballDamage * dmg, rng.range(0, 6), { bounces: ai.ballBounces, life: 4, radius: 9 }); sound(w, 'cork'); after(); }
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
        if (e.stateT >= ai.tiltWindup) { setState(e, 'tilt'); e.a = rng.range(0, 6); }
      } else if (e.state === 'tilt') {
        while (e.stateT >= e.n * ai.tiltGap && e.n * ai.tiltGap < ai.tiltTime) {
          for (let k = 0; k < (two ? 3 : 2); k++) shoot(w, e, 'ball', e.a + (k / (two ? 3 : 2)) * 6.283, ai.tiltSpeed, ai.ballDamage * dmg, { life: 3.2, radius: 9 });
          e.a += ai.tiltTurn; e.n++; if (e.n % 4 === 0) sound(w, 'cork');
        }
        if (e.stateT >= ai.tiltTime) after();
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
        if (e.stateT >= ai.slamWindup) { wave(w, e, ai.slamSpeed, ai.slamReach, ai.slamDamage * dmg); after(); }
      } else if (e.state === 'towelWind') {
        if (e.stateT >= ai.towelWindup) { setState(e, 'towel'); e.a = rng.range(0, 6); }
      } else if (e.state === 'towel') {
        while (e.stateT >= e.n * ai.towelGap && e.n * ai.towelGap < ai.towelTime) {
          for (let k = 0; k < 2; k++) shoot(w, e, 'towel', e.a + k * Math.PI, ai.towelSpeed, ai.towelDamage * dmg, { life: 2.8, radius: 8 });
          e.a += ai.towelTurn; e.n++; if (e.n % 4 === 0) sound(w, 'spray');
        }
        if (e.stateT >= ai.towelTime) after();
      } else if (t) {
        if (e.cd <= 0) {
          e.atk++; aimAt(e, t);
          setState(e, e.atk % 2 === 1 ? 'chargeWind' : e.atk % 6 === 0 && two ? 'towelWind' : e.atk % 4 === 0 ? 'slamWind' : 'stoneWind');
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
          setState(e, 'stage'); light.left = 0;
        }
      } else if (e.state === 'stage') {
        // performs in the light: she hits hardest here, and it is the only time she can really be hurt
        while (e.n < ai.songRings && e.stateT >= ai.songWindup + e.n * ai.songGap) {
          ring(w, e, 'note', ai.songCount + (two ? 4 : 0), ai.songSpeed, ai.songDamage * dmg, e.n * 0.2, { life: 3.4, radius: 8 }); e.n++; sound(w, 'note');
        }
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
        while (e.n < ai.cardWaves + (two ? 1 : 0) && e.stateT >= ai.cardWindup + e.n * 0.35) { ring(w, e, 'card', ai.cardCount, ai.cardSpeed, ai.cardDamage * dmg, e.n * 0.22, { life: 3 }); e.n++; sound(w, 'card'); }
        if (e.n >= ai.cardWaves + (two ? 1 : 0)) after();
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
          else { aimAt(e, t); setState(e, (two ? ['knifeWind', 'cardWind', 'hatWind', 'doveWind'] : ['cardWind', 'doveWind', 'hatWind'])[rng.int(0, two ? 3 : 2)]); }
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
        f.roulette = { tx: br.tx, ty: br.ty, tw: br.tw, th: br.th, t: ai.callTime + 1.5, period: ai.callTime, call: rng.chance(0.5) ? 1 : 0, damage: ai.wrongDamage * dmg, flash: 0 };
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
          while (e.stateT >= e.n * ai.coinGap && e.n * ai.coinGap < ai.coinTime) { for (let k = 0; k < 3; k++) shoot(w, e, 'coin', e.a + (k / 3) * 6.283, ai.coinSpeed, ai.coinDamage * dmg, { life: 3.4 }); e.a += ai.armSpin; e.n++; if (e.n % 5 === 0) sound(w, 'coin'); }
          if (e.stateT >= ai.coinTime) after();
        } else if (e.state === 'lasers') {
          if (e.stateT >= 1 + ai.laserTime) after();
        } else if (e.state === 'bigRings') {
          while (e.n < 3 && e.stateT >= 0.4 + e.n * 0.55) { ring(w, e, e.n === 1 ? 'seven' : 'chip', ai.ringCount, ai.ringSpeed, ai.ringDamage * dmg, e.n * 0.16, { life: 4, radius: 8, chipIdx: 5 }); e.n++; sound(w, 'dice'); }
          if (e.n >= 3) after();
        } else if (e.state === 'bombs') {
          if (e.stateT >= 0.4 && e.n === 0 && t) { e.n = 1; for (let i = 0; i < ai.bombs; i++) { const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(70, 260); zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.bombRadius, ai.bombDelay + i * 0.08, ai.bombDamage * dmg, { look: 'bomb' }); } sound(w, 'fuse'); }
          if (e.stateT >= 1.1) after();
        } else if (e.cd <= 0) {
          setState(e, ['coins', 'bombs', 'lasers', 'bigRings'][e.atk % 4]); e.a = rng.range(0, 6);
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
        if (e.cd <= 0) { aimAt(e, t); const r = rng.next(); setState(e, d < 200 && r < 0.4 ? 'stompWind' : r < 0.55 ? 'bagWind' : r < 0.78 ? 'cigarWind' : 'caneWind'); }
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
        while (e.n < ai.jackpotRings + (mad ? 2 : 0) && e.stateT >= e.n * ai.jackpotGap) { ring(w, e, e.n % 2 ? 'coin' : 'seven', ai.jackpotCount, ai.jackpotSpeed, ai.jackpotDamage * dmg, e.n * 0.14, { life: 3.6, radius: 8 }); e.n++; }
        if (e.n >= ai.jackpotRings + (mad ? 2 : 0)) after();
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
