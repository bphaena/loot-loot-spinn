// A tiny "draw it again every frame" helper for HUD text, bars, icons and buttons.

import Phaser from 'phaser';

/** Call first thing in every scene: makes the scene draw in 1280 x 720 units on the bigger picture. */
export function fitCamera(scene: Phaser.Scene, res: number): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(res);
}

// The two lettering styles. Both are free fonts bundled with the game (see main.ts).
export const FONT = '"Chakra Petch", "Trebuchet MS", sans-serif';
export const TITLE_FONT = 'Bungee, Impact, "Arial Black", sans-serif';
export const css = (n: number) => '#' + n.toString(16).padStart(6, '0');

export class Ui {
  private texts: Phaser.GameObjects.Text[] = [];
  private images: Phaser.GameObjects.Image[] = [];
  private nt = 0;
  private ni = 0;
  readonly g: Phaser.GameObjects.Graphics;
  /** set by the scene each frame: did the left mouse button go down this frame, and where is the mouse */
  click = false;
  mx = 0;
  my = 0;

  constructor(private scene: Phaser.Scene, private depth: number, private scroll: number) {
    this.g = scene.add.graphics().setDepth(depth).setScrollFactor(scroll);
  }

  begin(): void { this.nt = 0; this.ni = 0; this.g.clear(); }

  end(): void {
    for (let i = this.nt; i < this.texts.length; i++) this.texts[i].setVisible(false);
    for (let i = this.ni; i < this.images.length; i++) this.images[i].setVisible(false);
  }

  text(x: number, y: number, s: string, size = 16, color = '#ffffff', ox = 0, oy = 0, alpha = 1, font = FONT): Phaser.GameObjects.Text {
    let t = this.texts[this.nt++];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', stroke: '#0b0710', strokeThickness: 4 }).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.texts.push(t);
    }
    const style = size + color + font;
    if (t.getData('s') !== style) { t.setFontFamily(font).setFontSize(size).setColor(color).setStroke('#0b0612', size > 30 ? 8 : 4).setData('s', style); }
    if (t.text !== s) t.setText(s);
    return t.setPosition(Math.round(x), Math.round(y)).setOrigin(ox, oy).setAlpha(alpha).setVisible(true);
  }

  image(x: number, y: number, key: string, scale = 3, tint = 0xffffff, rotation = 0): Phaser.GameObjects.Image {
    let im = this.images[this.ni++];
    if (!im) {
      im = this.scene.add.image(0, 0, key).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.images.push(im);
    }
    if (im.texture.key !== key) im.setTexture(key);
    return im.setPosition(x, y).setScale(scale).setTint(tint).setRotation(rotation).setVisible(true);
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    this.g.fillStyle(color, alpha).fillRect(x, y, w, h);
  }
  frame(x: number, y: number, w: number, h: number, color: number, thick = 2, alpha = 1): void {
    this.g.lineStyle(thick, color, alpha).strokeRect(x, y, w, h);
  }
  bar(x: number, y: number, w: number, h: number, frac: number, color: number, back = 0x1c1030): void {
    const g = this.g, k = Math.max(0, Math.min(1, frac)) * w, r = Math.min(h / 2, 5);
    g.fillStyle(0x0a0514, 0.95).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 2);
    g.fillStyle(back, 1).fillRoundedRect(x, y, w, h, r);
    if (k < 1) return;
    g.fillStyle(color, 1).fillRoundedRect(x, y, k, h, Math.min(r, k / 2));
    // a shine along the top and a shadow along the bottom
    if (h >= 6 && k > 6) { g.fillStyle(0xffffff, 0.32).fillRect(x + 3, y + 1, k - 6, Math.max(1, h * 0.28)); g.fillStyle(0x14002a, 0.22).fillRect(x + 3, y + h * 0.68, k - 6, h * 0.3); }
  }
  /** A dark see-through plate that keeps text readable over the busy floor. */
  plate(x: number, y: number, w: number, h: number, edge = 0x6a4a9a, alpha = 0.66): void {
    this.g.fillStyle(0x0c0618, alpha).fillRoundedRect(x, y, w, h, 10).lineStyle(1.5, edge, 0.55).strokeRoundedRect(x, y, w, h, 10);
  }
  panel(x: number, y: number, w: number, h: number, border = 0xffd23e): void {
    const g = this.g;
    g.fillStyle(0x000000, 0.4).fillRoundedRect(x + 5, y + 8, w, h, 14);
    g.fillStyle(0x170c2a, 0.97).fillRoundedRect(x, y, w, h, 14);
    g.fillGradientStyle(border, border, 0x170c2a, 0x170c2a, 0.16, 0.16, 0, 0).fillRect(x + 6, y + 6, w - 12, Math.min(90, h - 12));
    g.lineStyle(7, border, 0.18).strokeRoundedRect(x, y, w, h, 14);
    g.lineStyle(3, border, 1).strokeRoundedRect(x, y, w, h, 14);
    g.lineStyle(1, border, 0.35).strokeRoundedRect(x + 6, y + 6, w - 12, h - 12, 9);
  }
  /** Chasing light bulbs round the edge of a box, like a casino sign. */
  bulbs(x: number, y: number, w: number, h: number, time: number, gap = 22): void {
    const nx = Math.round(w / gap), ny = Math.round(h / gap), total = 2 * (nx + ny), step = Math.floor(time / 130);
    for (let i = 0; i < total; i++) {
      const [bx, by] = i < nx ? [x + (i * w) / nx, y] : i < nx + ny ? [x + w, y + ((i - nx) * h) / ny] : i < 2 * nx + ny ? [x + w - ((i - nx - ny) * w) / nx, y + h] : [x, y + h - ((i - 2 * nx - ny) * h) / ny];
      const on = (i + step) % 3 === 0;
      if (on) this.g.fillStyle(0xffc83e, 0.3).fillCircle(bx, by, 7);
      this.g.fillStyle(on ? 0xfffbe0 : 0xa8641e, 1).fillCircle(bx, by, 3);
    }
  }
  /** Draws a button and returns true on the frame it is clicked. */
  button(x: number, y: number, w: number, h: number, label: string, enabled = true, color = 0xffd23e): boolean {
    const over = this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h, g = this.g, r = Math.min(10, h / 3), hot = enabled && over;
    g.fillStyle(0x08040f, 1).fillRoundedRect(x, y + 4, w, h, r);
    g.fillStyle(enabled ? (hot ? 0x5a3a8a : 0x33204e) : 0x1c1428, 1).fillRoundedRect(x, y, w, h, r);
    if (enabled) g.fillStyle(0xffffff, hot ? 0.16 : 0.08).fillRoundedRect(x + 3, y + 3, w - 6, h * 0.42, r - 2);
    if (hot) g.lineStyle(7, color, 0.25).strokeRoundedRect(x, y, w, h, r);
    g.lineStyle(2.5, enabled ? color : 0x4a4a5a, 1).strokeRoundedRect(x, y, w, h, r);
    this.text(x + w / 2, y + h / 2, label, 17, enabled ? '#ffffff' : '#777788', 0.5, 0.5);
    return enabled && over && this.click;
  }
}
