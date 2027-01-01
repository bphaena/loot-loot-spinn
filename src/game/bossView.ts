// What a boss has put on the floor that is not simply a warning circle: somewhere good to stand,
// something following you, or a room that is about to cook.

import type Phaser from 'phaser';
import { TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { T_COLD, type World } from '../sim/types';
import type { Ui } from './ui';

/** `g` is painted on the floor, `u` over everybody's heads. */
export function bossMarks(time: number, w: World, g: Phaser.GameObjects.Graphics, u: Ui): void {
  const f = w.floor, blink = Math.floor(time / 110) % 2 === 0;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const ai = ENEMIES[e.type].ai, x = e.homeX, y = e.homeY;
    /** A gold circle you WANT to be in. */
    const good = (r: number, words: string) => {
      g.fillStyle(0xffd23e, 0.2).fillCircle(x, y, r); g.lineStyle(5, blink ? 0xffffff : 0xffd23e, 0.95).strokeCircle(x, y, r);
      u.loud(x, y - r - 8, words, 24, '#ffe14a', 0.5, 1);
    };
    if (e.state === 'bouquet') {
      const k = Math.min(1, e.stateT / ai.bouquetTime), bx = e.x + (x - e.x) * k, by = e.y - 40 + (y - 10 - e.y + 40) * k - Math.sin(k * Math.PI) * 260;
      good(ai.bouquetRadius, 'CATCH IT!'); g.fillStyle(0x000000, 0.25).fillEllipse(bx, e.y + (y - e.y) * k, 34, 14);
      u.g.lineStyle(7, 0x2f9a4a, 1).lineBetween(bx, by + 6, bx + Math.sin(time / 90) * 6, by + 32);
      [[-13, 0], [13, 0], [0, -11], [-7, 9], [7, 9], [0, 0]].forEach(([dx, dy], i) => { u.g.fillStyle(0x2a0a1c, 1).fillCircle(bx + dx, by + dy, 10); u.g.fillStyle([0xff5ad1, 0xffffff, 0xff8ad8][i % 3], 1).fillCircle(bx + dx, by + dy, 8); });
    } else if (e.state === 'ante') {
      good(ai.anteRadius, `YOUR CHIPS: ${Math.ceil(e.a)}`);
      const n = Math.ceil((e.a / Math.max(1, e.count)) * 12);
      for (let i = 0; i < n; i++) u.image(x - 24 + (i % 3) * 24, y + 10 - Math.floor(i / 3) * 9, 'chip_2', 2);
      g.lineStyle(9, 0xff5a5a, 0.9).beginPath().arc(x, y, ai.anteRadius + 11, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(0, 1 - e.stateT / ai.anteTime)).strokePath();
    } else if (e.state === 'safe' || e.state === 'safeDrop') {
      // the safe itself hangs over its shadow, then comes down
      const drop = e.state === 'safeDrop' ? Math.min(1, e.stateT / ai.safeDelay) ** 3 : 0, sy = y - 26 - 300 * (1 - drop), sway = Math.sin(time / 260) * 8 * (1 - drop);
      if (e.state === 'safe') { g.fillStyle(0x000000, 0.35).fillCircle(x, y, ai.safeRadius * 0.9); g.lineStyle(4, blink ? 0xff3b3b : 0xffffff, 0.8).strokeCircle(x, y, ai.safeRadius); u.loud(x, y + ai.safeRadius + 6, 'LURE HIM UNDER IT', 20, '#ffe14a', 0.5, 0); }
      u.g.lineStyle(4, 0x8a8a9a, 1).lineBetween(x + sway, sy - 800, x + sway, sy - 34);
      u.g.fillStyle(0x14141c, 1).fillRoundedRect(x + sway - 44, sy - 40, 88, 80, 8); u.g.fillStyle(0x5a6274, 1).fillRoundedRect(x + sway - 39, sy - 35, 78, 70, 6); u.g.fillStyle(0x3c4252, 1).fillRoundedRect(x + sway - 30, sy - 26, 60, 52, 4);
      u.g.fillStyle(0xffd23e, 1).fillCircle(x + sway, sy, 14); u.g.fillStyle(0x3c4252, 1).fillCircle(x + sway, sy, 8); u.g.lineStyle(4, 0xffd23e, 1).lineBetween(x + sway - 19, sy, x + sway + 19, sy).lineBetween(x + sway, sy - 19, x + sway, sy + 19);
    } else if (e.state === 'sauna' && f.bossRoom) {
      const b = f.bossRoom, k = Math.min(1, e.stateT / Math.max(0.1, e.a)), late = k > 0.75 && blink;
      const pools: [number, number][] = [];
      // the heat comes up through the floor, everywhere but the water
      g.fillStyle(late ? 0xffb080 : 0xff5a2e, 0.18 + k * 0.3);
      for (let ty = b.ty; ty < b.ty + b.th; ty++) for (let tx = b.tx, from = tx; tx <= b.tx + b.tw; tx++) {
        const cold = tx < b.tx + b.tw && f.tiles[ty * f.w + tx] === T_COLD;
        if (cold) pools.push([tx, ty]);
        if (cold || tx === b.tx + b.tw) { if (tx > from) g.fillRect(from * TILE, ty * TILE, (tx - from) * TILE, TILE); from = tx + 1; }
      }
      for (const [tx, ty] of pools) { g.fillStyle(0x9ae8ff, 0.25 + Math.abs(Math.sin(time / 160)) * 0.25).fillRect(tx * TILE, ty * TILE, TILE, TILE); if (!pools.some(([a, c]) => (a === tx - 1 && c === ty) || (a === tx && c === ty - 1))) u.loud(tx * TILE + 2.5 * TILE, ty * TILE - 6, 'GET IN THE COLD', 22, '#9ae8ff', 0.5, 1); }
      const p = w.players[0]; u.bar(p.x - 30, p.y + 22, 60, 7, 1 - k, 0xff7a2e);
    }
  }
}
