// A simple auto-player plays whole runs start to finish. This checks the run can actually be
// completed (groom -> elevator -> rest floor -> Pit Boss -> win) and gives a rough difficulty reading.
import { describe, expect, it } from 'vitest';
import { RUN_FLOORS } from '../src/data/floors';
import { createWorld, step } from '../src/sim/sim';
import { emptyInput, type InputCmd, type World } from '../src/sim/types';

function botInput(w: World): InputCmd {
  const p = w.players[0];
  const cmd = emptyInput();
  const d = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y);
  const foes = w.enemies.filter((e) => e.state !== 'guard' && e.state !== 'return');
  const near = foes.slice().sort((a, b) => d(a) - d(b))[0];
  const groom = w.enemies.find((e) => e.type === 'groom') ?? w.enemies.find((e) => e.type === 'pitboss');
  const el = w.floor.props.find((q) => q.kind === 'elevator')!;
  const target = near && d(near) < 420 ? near : groom;
  let gx = el.x, gy = el.y + 60;
  if (!el.open && groom) { gx = groom.x; gy = groom.y; }
  let mx = gx - p.x, my = gy - p.y;
  if (!el.open && groom && d(groom) < 300) { mx = -(groom.y - p.y); my = groom.x - p.x; } // circle the target
  if (near && d(near) < 170) { mx = p.x - near.x + (near.y - p.y) * 0.6; my = p.y - near.y - (near.x - p.x) * 0.6; } // back off
  // slide around furniture: wobble the heading a little over time
  const a = Math.atan2(my, mx) + Math.sin(w.time * 1.3) * 0.5;
  cmd.moveX = Math.cos(a); cmd.moveY = Math.sin(a);
  if (target) { cmd.aimX = target.x; cmd.aimY = target.y; cmd.fire = d(target) < 520; }
  const danger = w.projectiles.some((q) => !q.fromPlayer && d(q) < 70) || w.shockwaves.some((s) => Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - s.r) < 40);
  cmd.jump = danger;
  cmd.reload = p.mag === 0;
  cmd.interact = !!el.open && d(el) < 80 && !p.menu;
  return cmd;
}

describe('auto-player full runs', () => {
  it('can finish the whole run on at least some seeds', () => {
    const results: string[] = [];
    let wins = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const w = createWorld(seed);
      let steps = 0;
      while (w.status === 'playing' && steps < 60 * 60 * 12) { step(w, { 0: botInput(w) }); w.events.length = 0; steps++; }
      if (w.status === 'won') wins++;
      results.push(`seed ${seed}: ${w.status} on floor ${w.floorIndex + 1}/${RUN_FLOORS.length} after ${Math.round(steps / 60)}s, hp ${Math.round(w.players[0].hp)}, kills ${w.stats.kills}, chips ${w.players[0].chips}, ammo ${w.players[0].mag}+${w.players[0].reserve}`);
    }
    console.log(results.join('\n'));
    expect(wins).toBeGreaterThanOrEqual(1);
  });
});
