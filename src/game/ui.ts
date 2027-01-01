// A tiny "draw it again every frame" helper for HUD text, bars, icons and buttons.

import Phaser from 'phaser';

/** Call first thing in every scene: makes the scene draw in 1280 x 720 units on the bigger picture. */
export function fitCamera(scene: Phaser.Scene, res: number): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(res);
}

export const FONT = '"Courier New", Courier, monospace';
export const LOUD = 'Anton, Impact, "Arial Black", "Arial Narrow Bold", sans-serif'; // marquees and big wins
export const css = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** Break a sentence into lines of at most n letters. */
export function wrapText(s: string, n: number): string[] {
  const out: string[] = [];
  for (const para of s.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      if (line && (line + ' ' + word).length > n) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    out.push(line);
  }
  return out;
}

export class Ui {
  private texts: Phaser.GameObjects.Text[] = [];
  private images: Phaser.GameObjects.Image[] = [];
  private face = FONT;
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

  /** Copy this frame's mouse from another layer. */
  mouse(o: { mx: number; my: number; click: boolean }): this { this.mx = o.mx; this.my = o.my; this.click = o.click; return this; }
  over(x: number, y: number, w: number, h: number): boolean { return this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h; }
  /** A soft coloured glow. */
  glow(x: number, y: number, size: number, color: number, alpha = 1): void { this.image(x, y, 'fx_glow', size / 32, color).setBlendMode(Phaser.BlendModes.ADD).setAlpha(alpha); }

  begin(): void { this.nt = 0; this.ni = 0; this.g.clear(); }

  end(): void {
    for (let i = this.nt; i < this.texts.length; i++) this.texts[i].setVisible(false);
    for (let i = this.ni; i < this.images.length; i++) this.images[i].setVisible(false);
  }

  /** Big marquee lettering. */
  loud(x: number, y: number, s: string, size: number, color: string, ox = 0.5, oy = 0.5, alpha = 1): Phaser.GameObjects.Text {
    this.face = LOUD;
    const t = this.text(x, y, s, size, color, ox, oy, alpha);
    this.face = FONT;
    return t;
  }
  /** Text broken into lines that fit `w`. Returns the height used. */
  wrap(x: number, y: number, w: number, s: string, size = 13, color = '#ffffff', ox = 0): number {
    const lines = wrapText(s, Math.floor(w / (size * 0.602)));
    this.text(x, y, lines.join('\n'), size, color, ox, 0).setAlign(ox === 0.5 ? 'center' : 'left');
    return lines.length * (size * 1.13 + 2);
  }

  text(x: number, y: number, s: string, size = 16, color = '#ffffff', ox = 0, oy = 0, alpha = 1): Phaser.GameObjects.Text {
    let t = this.texts[this.nt++];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', stroke: '#0b0710', strokeThickness: 4, lineSpacing: -2 }).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.texts.push(t);
    }
    const style = size + color + this.face;
    if (t.getData('s') !== style) {
      if (t.getData('f') !== this.face) t.setFontFamily(this.face).setFontStyle(this.face === FONT ? 'bold' : '').setData('f', this.face);
      t.setFontSize(size).setColor(color).setStroke('#0b0710', size > 40 ? 8 : 4).setData('s', style);
    }
    if (t.text !== s) t.setText(s);
    return t.setPosition(Math.round(x), Math.round(y)).setOrigin(ox, oy).setAlpha(alpha).setScale(1).setRotation(0).setVisible(true);
  }

  image(x: number, y: number, key: string, scale = 3, tint = 0xffffff, rotation = 0): Phaser.GameObjects.Image {
    let im = this.images[this.ni++];
    if (!im) {
      im = this.scene.add.image(0, 0, key).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.images.push(im);
    }
    if (im.isCropped) im.setCrop();
    if (im.texture.key !== key) im.setTexture(key);
    return im.setPosition(x, y).setScale(scale).setTint(tint).setTintMode(Phaser.TintModes.MULTIPLY).setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(0.5).setAlpha(1).setFlipX(false).setRotation(rotation).setVisible(true);
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    this.g.fillStyle(color, alpha).fillRect(x, y, w, h);
  }
  frame(x: number, y: number, w: number, h: number, color: number, thick = 2, alpha = 1): void {
    this.g.lineStyle(thick, color, alpha).strokeRect(x, y, w, h);
  }
  bar(x: number, y: number, w: number, h: number, frac: number, color: number, back = 0x1a1020): void {
    this.rect(x - 2, y - 2, w + 4, h + 4, 0x0b0710);
    this.rect(x, y, w, h, back);
    this.rect(x, y, Math.max(0, Math.min(1, frac)) * w, h, color);
  }
  panel(x: number, y: number, w: number, h: number, border = 0xffd23e): void {
    this.rect(x, y, w, h, 0x120a1c, 0.94);
    this.frame(x, y, w, h, border, 3);
  }
  /** Draws a button and returns true on the frame it is clicked. */
  button(x: number, y: number, w: number, h: number, label: string, enabled = true, color = 0xffd23e, size = 16): boolean {
    const over = this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h;
    this.rect(x, y, w, h, enabled ? (over ? 0x4a2f66 : 0x2b1d3a) : 0x1c1420);
    this.frame(x, y, w, h, enabled ? color : 0x4a4a5a, 2);
    this.text(x + w / 2, y + h / 2, label, size, enabled ? '#ffffff' : '#777788', 0.5, 0.5);
    return enabled && over && this.click;
  }
}
