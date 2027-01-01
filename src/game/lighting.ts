// Light. The whole scene is dimmed a little, and every lamp, slot machine, shot and explosion brightens its own patch.
// It is one tiny picture (one dot per 8 pixels) stretched smoothly over the screen, so it costs almost nothing.

import Phaser from 'phaser';
import type { Lamp } from './floorPaint';

const CELL = 8, W = 1280 / CELL, H = 720 / CELL, DOT = 64;
/** How bright each kind of floor is with no lamps on. */
const DIM: Record<string, string> = {
  casino: '#cbb8d4', gift: '#d8ccdc', spa: '#bcd4d0', drag: '#ae90cc', highlimit: '#ccbea0', clinic: '#dce6ea', magic: '#a49ad4', vault: '#b4bece', penthouse: '#ccb4b0', rest: '#dcc8b8', club: '#b49cd0',
  casino2: '#bccae0', spa2: '#e0c8d0', magic2: '#d0acb8', vault2: '#d4bcaa',
};

export class Lighting {
  private c: CanvasRenderingContext2D; private tex: Phaser.Textures.CanvasTexture; readonly img: Phaser.GameObjects.Image;
  private dots = new Map<number, HTMLCanvasElement>();
  private camX = 0; private camY = 0; private on = true;

  constructor(scene: Phaser.Scene) {
    if (scene.textures.exists('light_map')) scene.textures.remove('light_map');
    this.tex = scene.textures.createCanvas('light_map', W + 2, H + 2)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.c = this.tex.getContext();
    this.img = scene.add.image(-CELL, -CELL, 'light_map').setOrigin(0).setScale(CELL).setScrollFactor(0).setDepth(80000).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  /** Start a new frame. */
  begin(cam: { scrollX: number; scrollY: number }, theme: string): void {
    this.on = !!DIM[theme]; this.img.setVisible(this.on);
    if (!this.on) return;
    this.camX = cam.scrollX; this.camY = cam.scrollY;
    this.c.globalCompositeOperation = 'source-over'; this.c.globalAlpha = 1; this.c.fillStyle = DIM[theme]; this.c.fillRect(0, 0, W + 2, H + 2);
    this.c.globalCompositeOperation = 'lighter';
  }
  add(x: number, y: number, r: number, color: number, power: number): void {
    if (!this.on || power <= 0) return;
    const sx = (x - this.camX) / CELL + 1, sy = (y - this.camY) / CELL + 1, s = r / CELL;
    if (sx < -s || sy < -s || sx > W + s || sy > H + s) return;
    this.c.globalAlpha = Math.min(1, power); this.c.drawImage(this.dot(color), sx - s, sy - s, s * 2, s * 2);
  }
  lamps(time: number, list: Lamp[]): void {
    for (const l of list) {
      // neon buzzes now and then; ordinary lamps just breathe
      const buzz = l.wobble < 0 && Math.sin(time / 900 + l.wobble * 7) > 0.96 ? (Math.floor(time / 50) % 2 ? 0.15 : 0.5) : 0.5 + Math.sin(time / 500 + l.wobble) * 0.04;
      this.add(l.x, l.y, l.r, l.color, buzz);
    }
  }
  end(): void { if (this.on) this.tex.refresh(); }

  private dot(color: number): HTMLCanvasElement {
    let d = this.dots.get(color);
    if (d) return d;
    d = document.createElement('canvas'); d.width = d.height = DOT;
    const c = d.getContext('2d')!, g = c.createRadialGradient(DOT / 2, DOT / 2, 0, DOT / 2, DOT / 2, DOT / 2), rgb = `${color >> 16},${(color >> 8) & 255},${color & 255}`;
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.3, `rgba(${rgb},.62)`); g.addColorStop(0.65, `rgba(${rgb},.18)`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(0, 0, DOT, DOT);
    this.dots.set(color, d);
    return d;
  }
}
