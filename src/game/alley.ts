// The alley behind the casino. Every run starts here, and most of them end here.

import Phaser from 'phaser';
import { playSound } from '../assets/loader';
import { LOUD } from './ui';

const PX = 4; // the alley is painted at 320 x 180
export const GROUND = 560;
export const TRASH = { x: 330, y: 540 };
export const DOOR = { x: 970, y: 552 };

function paint(): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = 320; el.height = 180;
  const c = el.getContext('2d')!, r = (x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // sky between the buildings, lit pink by the strip
  const sky = c.createLinearGradient(0, 0, 0, 130); sky.addColorStop(0, '#0c0620'); sky.addColorStop(0.6, '#3a0f48'); sky.addColorStop(1, '#a02a5a'); c.fillStyle = sky; c.fillRect(0, 0, 320, 140);
  for (let i = 0; i < 40; i++) r(Math.floor(110 + rnd() * 60), Math.floor(rnd() * 60), 1, 1, '#ffe8ff');
  // far away towers
  for (const [x, w, h] of [[108, 14, 70], [124, 10, 90], [136, 16, 60], [153, 12, 82]]) { r(x, 135 - h, w, h, '#1c0a2e'); for (let y = 138 - h; y < 132; y += 4) for (let k = x + 2; k < x + w - 2; k += 3) if (rnd() < 0.5) r(k, y, 1, 2, rnd() < 0.5 ? '#ffd23e' : '#ff5ad1'); }
  // brick walls either side
  const wall = (x0: number, x1: number, a: string, b: string, d: string) => { r(x0, 0, x1 - x0, 142, d); for (let y = 0; y < 142; y += 5) for (let x = x0 - ((y / 5) % 2 ? 5 : 0); x < x1; x += 10) { const xx = Math.max(x0, x), ww = Math.min(x1, x + 9) - xx; if (ww > 0) { r(xx, y, ww, 4, rnd() < 0.16 ? b : a); r(xx, y, ww, 1, 'rgba(255,255,255,.05)'); } } };
  wall(0, 108, '#4a1e34', '#5c2840', '#28101e'); wall(166, 320, '#54203a', '#6a2c48', '#2c1220');
  r(106, 0, 2, 142, '#1a0a14'); r(166, 0, 2, 142, '#7a3a54');
  // windows and a fire escape on the left
  for (const y of [18, 58]) { r(18, y, 22, 24, '#1a0c18'); r(20, y + 2, 18, 20, y === 58 ? '#ffb84a' : '#2a1a3a'); r(28, y + 2, 2, 20, '#1a0c18'); r(20, y + 11, 18, 2, '#1a0c18'); r(10, y + 26, 60, 2, '#101018'); for (let x = 10; x < 70; x += 5) r(x, y + 16, 1, 10, '#101018'); r(10, y + 16, 60, 1, '#101018'); }
  for (let i = 0; i < 16; i++) r(50 + i, 44 + i, 3, 1, '#101018');
  // drain pipe, posters
  r(96, 0, 5, 142, '#2e2a3a'); r(97, 0, 1, 142, '#5a566a'); for (const y of [20, 60, 100]) r(94, y, 9, 3, '#1e1a28');
  r(48, 104, 18, 22, '#d8c8a0'); r(50, 106, 14, 9, '#a02a3a'); r(50, 117, 14, 1, '#5a4a3a'); r(50, 120, 10, 1, '#5a4a3a'); r(182, 96, 16, 20, '#c8b890'); r(184, 98, 12, 10, '#2a6a8a'); r(184, 110, 12, 1, '#5a4a3a');
  // the ground
  const gr = c.createLinearGradient(0, 138, 0, 180); gr.addColorStop(0, '#2c2438'); gr.addColorStop(1, '#0e0a16'); c.fillStyle = gr; c.fillRect(0, 138, 320, 42);
  for (let i = 0; i < 160; i++) r(Math.floor(rnd() * 320), Math.floor(140 + rnd() * 40), 2, 1, rnd() < 0.5 ? '#3a3048' : '#181222');
  // a puddle with the strip in it
  c.fillStyle = '#4a1a4e'; c.beginPath(); c.ellipse(168, 158, 34, 6, 0, 0, 7); c.fill(); c.fillStyle = '#c83a7a'; c.beginPath(); c.ellipse(164, 157, 20, 2.4, 0, 0, 7); c.fill(); r(150, 156, 26, 1, '#ff9ad0');
  // the back door
  r(222, 78, 42, 62, '#141018'); r(225, 81, 36, 59, '#5a5a6a'); r(225, 81, 36, 2, '#8a8a9c'); r(225, 81, 2, 59, '#7a7a8c'); r(253, 108, 4, 7, '#ffd23e'); r(232, 90, 22, 9, '#2a2a38'); r(218, 138, 50, 4, '#3a3444'); r(218, 138, 50, 1, '#6a6478');
  r(236, 70, 14, 5, '#3a3444'); r(238, 74, 10, 2, '#ffe8a0');
  // dumpster behind the trash
  r(8, 104, 62, 34, '#1e5a4a'); r(8, 104, 62, 3, '#3a8a6e'); r(4, 98, 70, 7, '#2a6e5a'); r(4, 98, 70, 2, '#4aa886'); for (let x = 16; x < 66; x += 12) r(x, 110, 3, 24, '#154236'); r(14, 137, 7, 5, '#101014'); r(58, 137, 7, 5, '#101014');
  // the trash itself
  const bag = (x: number, y: number, s: number, col: string) => { c.fillStyle = '#08060c'; c.beginPath(); c.ellipse(x, y, s + 1.5, s * 0.8 + 1.5, 0, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(x, y, s, s * 0.8, 0, 0, 7); c.fill(); r(Math.floor(x - s * 0.5), Math.floor(y - s * 0.45), Math.floor(s * 0.4), 1, '#6a6a84'); r(x - 1, Math.floor(y - s * 0.8 - 3), 3, 3, col); };
  bag(58, 137, 10, '#26263a'); bag(104, 138, 10, '#20202e'); bag(72, 131, 12, '#2e2e42'); bag(91, 132, 12, '#262638'); bag(81, 139, 13, '#34344a');
  r(110, 141, 10, 6, '#b08a5a'); r(110, 141, 10, 2, '#d8b07a'); r(50, 144, 4, 7, '#3a8a44'); r(51, 142, 2, 2, '#3a8a44'); r(97, 146, 8, 4, '#e8e0c8'); r(99, 147, 4, 1, '#c8202e');
  return el;
}

export class Alley {
  private light: Phaser.GameObjects.Graphics;
  private sign: Phaser.GameObjects.Text;
  private signGlow: Phaser.GameObjects.Image;
  hero: Phaser.GameObjects.Image;
  private doorOpen = 0;

  constructor(private scene: Phaser.Scene, sign = 'BIG CASINO') {
    if (!scene.textures.exists('alley')) scene.textures.addCanvas('alley', paint());
    scene.add.image(0, 0, 'alley').setOrigin(0).setScale(PX).setDepth(0);
    this.signGlow = scene.add.image(DOOR.x, 226, 'fx_glow').setTint(0xff3b8a).setBlendMode(Phaser.BlendModes.ADD).setScale(12, 5).setDepth(1);
    this.sign = scene.add.text(DOOR.x, 226, sign, { fontFamily: LOUD, fontSize: '58px', color: '#ffb0dc', stroke: '#ff2a8a', strokeThickness: 5 }).setOrigin(0.5).setDepth(2);
    this.light = scene.add.graphics().setDepth(1.5);
    this.hero = scene.add.image(DOOR.x, DOOR.y, 'char_kenny_0').setOrigin(0.5, 1).setScale(5).setDepth(5).setVisible(false);
    // steam
    scene.time.addEvent({ delay: 420, loop: true, callback: () => { const s = scene.add.image(690 + Math.random() * 30, 610, 'fx_glow').setTint(0xc8b8e0).setAlpha(0.16).setScale(1.2).setDepth(3); scene.tweens.add({ targets: s, y: 380, scale: 4, alpha: 0, duration: 2600, onComplete: () => s.destroy() }); } });
  }

  update(time: number, dt: number): void {
    const buzz = Math.sin(time / 90) > 0.96 || Math.sin(time / 1300) > 0.985 ? 0.35 : 1;
    this.sign.setAlpha(buzz); this.signGlow.setAlpha(0.5 * buzz + Math.sin(time / 300) * 0.05);
    this.doorOpen = Math.max(0, this.doorOpen - dt);
    const g = this.light.clear();
    if (this.doorOpen > 0) {
      const k = Math.min(1, this.doorOpen * 4);
      g.fillStyle(0xfff0b0, k).fillRect(900, 324, 144, 236);
      g.fillStyle(0xffe08a, 0.22 * k).fillTriangle(900, 324, 1044, 560, 200, 720).fillTriangle(1044, 560, 200, 720, 1100, 720);
    }
  }
  openDoor(seconds: number): void { this.doorOpen = seconds; playSound(this.scene, 'gate'); }

  /** Out of the door, through the air, into the trash. */
  throwOut(texture: string, onLand: () => void, fast = false, scale = 5): void {
    const h = this.hero, scene = this.scene;
    scene.tweens.killTweensOf(h);
    this.openDoor(0.9);
    h.setTexture(texture).setVisible(true).setScale(scale).setPosition(DOOR.x, DOOR.y - 60).setRotation(0).setAlpha(1).setFlipX(true).setOrigin(0.5, 0.5);
    playSound(scene, 'woo');
    const o = { k: 0 }, x0 = DOOR.x, y0 = DOOR.y - 90, x1 = TRASH.x, y1 = TRASH.y - 70;
    scene.tweens.add({
      targets: o, k: 1, duration: fast ? 480 : 850,
      onUpdate: () => { const k = o.k; h.setPosition(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 230).setRotation(-k * 9.4 - 0.2); },
      onComplete: () => {
        h.setRotation(-1.35).setPosition(TRASH.x, TRASH.y - 46);
        scene.cameras.main.shake(220, 0.012); playSound(scene, 'explosion'); this.puff();
        onLand();
      },
    });
  }
  private puff(): void {
    const c = [0x6a6a84, 0x3a8a44, 0xd8b07a, 0xe8e0c8, 0xff9a2e];
    for (let i = 0; i < 34; i++) {
      const a = -Math.PI * Math.random(), d = 60 + Math.random() * 190, p = this.scene.add.image(TRASH.x, TRASH.y - 30, 'fx_pixel').setTint(c[i % 5]).setScale(4 + Math.random() * 5).setDepth(6);
      this.scene.tweens.add({ targets: p, x: p.x + Math.cos(a) * d, duration: 700, ease: 'Cubic.out' }); this.scene.tweens.add({ targets: p, y: p.y + Math.sin(a) * d, duration: 330, ease: 'Cubic.out', yoyo: true, onComplete: () => p.destroy() });
    }
  }
  standUp(texture: string): void { this.hero.setTexture(texture).setOrigin(0.5, 1).setRotation(0).setFlipX(false).setPosition(TRASH.x + 60, GROUND + 34); }
  /** Back inside. */
  storm(texture: string, done: () => void): void {
    this.standUp(texture + '_1'); this.openDoor(2);
    const h = this.hero;
    this.scene.tweens.add({ targets: h, x: DOOR.x, y: DOOR.y + 4, duration: 460, ease: 'Quad.in', onUpdate: (tw) => { h.setTexture(`${texture}_${1 + (Math.floor(tw.progress * 7) % 2)}`); }, onComplete: done });
    this.scene.cameras.main.fadeOut(520, 255, 240, 200);
  }
}
