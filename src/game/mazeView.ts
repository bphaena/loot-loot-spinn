// Draws the moving parts of the maze: cracked walls (until somebody smashes them) and the trail of
// arrows on the carpet that leads to a boss room you have found, or to the open elevator.
// The rules for both are in src/sim; how the plain walls look is in floorArt.ts.

import type Phaser from 'phaser';
import { CARPET_COUNT } from '../assets/manifest';
import { TILE } from '../data/balance';
import { THEMES } from '../data/floors';
import { walkField } from '../sim/map';
import { walkRoute } from '../sim/path';
import type { CrackWall, Floor } from '../sim/types';

const TRAIL = { tiles: 18, gap: 46, every: 0.25 }; // how far ahead it reaches, pixels between arrows, seconds between updates

export class MazeView {
  private walls = new Map<CrackWall, Phaser.GameObjects.Image[]>();
  private field?: { floor: Floor; goal: number; cracks: number; d: Int16Array };
  private route: { x: number; y: number }[] = [];
  private t = 0;

  constructor(private scene: Phaser.Scene) {}

  /** Call when a new floor has been painted. `scale` is world pixels per art pixel. */
  build(f: Floor, scale: number): void {
    for (const ims of this.walls.values()) for (const im of ims) im.destroy();
    this.walls.clear(); this.field = undefined; this.route = []; this.t = 0;
    const theme = THEMES[f.def.theme], key = (k: string) => k.replace('*', String(f.index % CARPET_COUNT));
    for (const c of f.cracks) this.walls.set(c, c.tiles.map((i) => {
      // borrow one tile out of the ordinary wall picture, so a cracked wall always matches the walls round it
      const tx = i % f.w, ty = Math.floor(i / f.w), k = key(c.vertical ? theme.wallTile : theme.wallFace);
      const im = this.scene.add.image(0, 0, k), art = TILE / scale;
      const ox = (tx % Math.max(1, Math.floor(im.width / art))) * art, oy = (ty % Math.max(1, Math.floor(im.height / art))) * art;
      return im.setOrigin(0).setCrop(ox, oy, art, art).setScale(scale).setPosition(tx * TILE - ox * scale, ty * TILE - oy * scale).setDepth(0.4);
    }));
  }

  /** The cracks themselves, drawn fresh every frame on the floor layer. */
  draw(g: Phaser.GameObjects.Graphics, f: Floor, time: number): void {
    for (const [c, ims] of this.walls) if (!f.cracks.includes(c)) { for (const im of ims) im.destroy(); this.walls.delete(c); }
    for (const c of f.cracks) {
      const w = c.vertical ? TILE : TILE * 3, h = c.vertical ? TILE * 3 : TILE, x0 = c.x - w / 2, y0 = c.y - h / 2;
      const glow = 0.55 + Math.sin(time / 350 + c.x) * 0.2, worn = c.hp < 2 ? 1.6 : 1;
      // bare plaster where the paint has come off, so it stands out from every wall colour
      g.fillStyle(0xffb03a, 0.72 + glow * 0.2).fillRect(x0, y0, w, h);
      g.lineStyle(3, 0x1e1048, 1).strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
      // jagged lines running out from the middle, light showing through them
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.3, ex = Math.cos(a) * w * 0.46, ey = Math.sin(a) * h * 0.46;
        const at = (q: number, side: number) => [c.x + ex * q - ey * side * 0.12, c.y + ey * q + ex * side * 0.12 * (c.vertical ? 1 : h / w)];
        const p = [at(0, 0), at(0.35, k % 2 ? 1 : -1), at(0.65, k % 2 ? -1 : 1), at(1, 0)];
        for (let q = 0; q < 3; q++) {
          g.lineStyle(5 * worn, 0x1e1048, 1).lineBetween(p[q][0], p[q][1], p[q + 1][0], p[q + 1][1]);
          g.lineStyle(1.5 * worn, 0xfff4e0, glow).lineBetween(p[q][0], p[q][1], p[q + 1][0], p[q + 1][1]);
        }
      }
    }
  }

  /** The cracked wall this close to (x, y), if any: for the "smash it" hint. */
  near(f: Floor, x: number, y: number): CrackWall | undefined { return f.cracks.find((c) => Math.hypot(c.x - x, c.y - y) < 150); }

  /** Little arrows on the floor from (x, y) toward a goal in world pixels. */
  trail(g: Phaser.GameObjects.Graphics, f: Floor, x: number, y: number, goal: { x: number; y: number }, color: number, time: number, dt: number): void {
    const to = Math.floor(goal.y / TILE) * f.w + Math.floor(goal.x / TILE);
    this.t -= dt;
    if (!this.field || this.field.floor !== f || this.field.goal !== to || this.field.cracks !== f.cracks.length) {
      this.field = { floor: f, goal: to, cracks: f.cracks.length, d: walkField(f, to % f.w, Math.floor(to / f.w)) };
      this.t = 0;
    }
    if (this.t <= 0) { this.t = TRAIL.every; this.route = walkRoute(f, this.field.d, x, y, TRAIL.tiles); }
    // the arrows stand still on the carpet and light up one after the other, so nothing slides about
    let left = TRAIL.gap * 1.4, n = 0;
    const total = this.route.reduce((s, p, i) => s + (i ? Math.hypot(p.x - this.route[i - 1].x, p.y - this.route[i - 1].y) : 0), 0);
    for (let i = 1; i < this.route.length; i++) {
      const a = this.route[i - 1], b = this.route[i], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1);
      for (; left < len; left += TRAIL.gap, n++) {
        const px = a.x + ux * left, py = a.y + uy * left, far = 1 - (n * TRAIL.gap) / Math.max(total, 1);
        const lit = (Math.floor(time / 110) - n) % 8 === 0 ? 1 : 0;
        const alpha = (0.65 + lit * 0.35) * Math.max(0.35, far);
        const arrow = (r: number) => g.fillTriangle(px + ux * 10 * r, py + uy * 10 * r, px - (ux * 6 + uy * 9) * r, py - (uy * 6 - ux * 9) * r, px - (ux * 6 - uy * 9) * r, py - (uy * 6 + ux * 9) * r);
        g.fillStyle(0x1e1048, alpha * 0.7); arrow(1.5); // a dark edge, so it shows on any carpet
        g.fillStyle(lit ? 0xffffff : color, Math.max(0.85, alpha)); arrow(1);
      }
      left -= len;
    }
  }
}
