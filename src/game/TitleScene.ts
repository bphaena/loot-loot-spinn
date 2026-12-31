import Phaser from 'phaser';
import { createAssets, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { CLASSES } from '../data/classes';
import { INK } from '../assets/paint';
import { addBackdrop } from './backdrop';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT, TITLE_FONT } from './ui';

export const CONTROLS = [
  'WASD move', 'MOUSE aim', 'CLICK shoot', 'R reload', 'SHIFT dash', 'SPACE parry', 'Q switch gun', 'E use', 'RIGHT CLICK throw chip', 'TAB pause + controls',
];

// the intro: when each word drops, where it lands, and when the characters slide in (seconds)
const WORD_AT = [0.35, 0.8, 1.25], WORD_Y = [70, 176, 282], MENU_AT = 2.5;

export class TitleScene extends Phaser.Scene {
  private words: Phaser.GameObjects.Text[] = [];
  private menu!: Phaser.GameObjects.Container; // everything but the name: it slides in once the intro is over
  private introT = 0; // seconds since the screen opened
  private landed = 0;
  private heroes: { im: Phaser.GameObjects.Image; id: string; hot: boolean }[] = [];
  constructor() { super('Title'); }
  preload() { preloadAssets(this); }

  create() {
    createAssets(this);
    fitCamera(this, RES);
    const cx = 640;
    setFeedbackInfo(() => 'title screen');
    addFeedbackButton(this, 16, 14);
    // the beta link says so, so nobody mistakes it for the main game
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
    if (env.VITE_CHANNEL === 'beta') this.add.text(1264, 14, `BETA  test build\n${env.VITE_BUILT ?? ''}`, { fontFamily: FONT, fontSize: '15px', color: '#ffffff', stroke: INK, strokeThickness: 5, align: 'right' }).setOrigin(1, 0).setDepth(1000);
    addBackdrop(this, 0x2ab4ff, 0x58c8ff);
    this.introT = 0; this.landed = 0;
    // LOOT / LOOT / SPINN, stacked. They drop in one at a time (see update).
    const colors = ['#ffd21a', '#ff3cb4', '#3dff6a'];
    this.words = ['LOOT', 'LOOT', 'SPINN'].map((wd, i) => this.add.text(cx, WORD_Y[i], wd, { fontFamily: TITLE_FONT, fontSize: '104px', color: colors[i], stroke: INK, strokeThickness: 22 })
      .setShadow(0, 9, INK, 0, true, false).setPadding(10, 0, 10, 14).setOrigin(0.5).setDepth(10 + i).setVisible(false));
    this.menu = this.add.container(0, 400).setDepth(20);
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.menu.add(o); return o; };
    // a click or a key hurries the intro along
    const skip = () => { if (this.introT < MENU_AT) this.introT = MENU_AT; };
    this.input.on('pointerdown', skip); this.input.keyboard?.on('keydown', skip);
    // pick who to play: click a card, or press 1 / 2 / 3
    put(this.add.text(cx, 382, 'WHO ARE YOU PLAYING?', { fontFamily: TITLE_FONT, fontSize: '20px', color: '#ffffff', stroke: INK, strokeThickness: 8 }).setOrigin(0.5));
    const ids = Object.keys(CLASSES).filter((id) => CLASSES[id].playable);
    const cardW = 372, gap = 18, x0 = cx - (ids.length * cardW + (ids.length - 1) * gap) / 2;
    const tints = [0xffc21a, 0xff5ac0, 0x3fd85a];
    this.heroes = [];
    let started = false;
    const go = (id: string) => { if (started) return; started = true; unlockAudio(); playSound(this, 'buy'); this.scene.start('Game', { classId: id }); };
    ids.forEach((id, i) => {
      const k = CLASSES[id], x = x0 + i * (cardW + gap), y = 408, col = tints[i % tints.length];
      const frame = put(this.add.graphics()), hero = { im: put(this.add.image(x + 58, y + 122, `char_${id}_0`).setOrigin(0.5, 1).setScale(2)), id, hot: false };
      const paint = (hot: boolean) => {
        hero.hot = hot; frame.clear();
        const up = hot ? 5 : 2;
        frame.fillStyle(0x1e0a5a, 1).fillRoundedRect(x - up - 3, y - up - 3, cardW + up * 2 + 6, 196 + up * 2 + 11, 22);
        frame.fillStyle(0xffffff, 1).fillRoundedRect(x - up, y - up, cardW + up * 2, 196 + up * 2, 19);
        frame.fillStyle(col, 1).fillRoundedRect(x + 4, y + 4, cardW - 8, 188, 14);
        frame.fillStyle(0xffffff, hot ? 0.95 : 0.75).fillRoundedRect(x + 12, y + 12, 94, 114, 10);
        frame.fillStyle(0x1e0a5a, 0.25).fillEllipse(x + 58, y + 119, 58, 12);
      };
      paint(false);
      this.heroes.push(hero);
      const box = put(this.add.zone(x, y, cardW, 196).setOrigin(0).setInteractive({ useHandCursor: true }));
      box.on('pointerover', () => paint(true));
      box.on('pointerout', () => paint(false));
      box.on('pointerdown', () => go(id));
      put(this.add.text(x + 120, y + 10, k.name.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '28px', color: '#ffffff', stroke: INK, strokeThickness: 7 }));
      put(this.add.text(x + cardW - 16, y + 14, `${i + 1}`, { fontFamily: TITLE_FONT, fontSize: '22px', color: INK }).setOrigin(1, 0).setAlpha(0.8));
      put(this.add.text(x + 120, y + 44, k.className, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: INK }));
      put(this.add.text(x + 120, y + 68, k.blurb, { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: INK, wordWrap: { width: cardW - 134 } }));
      put(this.add.text(x + 16, y + 131, k.how.join(' '), { fontFamily: FONT, fontSize: '12.5px', fontStyle: 'bold', color: INK, lineSpacing: 1, wordWrap: { width: cardW - 30 } }));
      this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => go(id));
    });
    put(this.add.graphics()).fillStyle(0xffffff, 0.92).fillRoundedRect(cx - 586, 622, 1172, 36, 12);
    put(this.add.text(cx, 640, CONTROLS.join('     '), { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: INK, align: 'center', wordWrap: { width: 1240 } }).setOrigin(0.5));
    const start = put(this.add.text(cx, 688, 'CLICK a character, or press 1 / 2 / 3', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: INK, strokeThickness: 7 }).setOrigin(0.5));
    this.tweens.add({ targets: start, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    this.input.keyboard?.once('keydown-ENTER', () => go(ids[0]));
  }

  update(time: number, deltaMs: number) {
    // the intro runs on its own clock, and a slow first frame cannot swallow it
    const t = (this.introT += Math.min(120, deltaMs) / 1000);
    this.words.forEach((word, i) => {
      const k = (t - WORD_AT[i]) / 0.24;
      if (k < 0) return;
      word.setVisible(true);
      if (k < 1) { word.setY(WORD_Y[i] - (1 - k * k) * 420).setScale(1.5 - 0.5 * k); return; }
      if (this.landed === i) { this.landed++; this.land(i); }
      const since = t - WORD_AT[i] - 0.24, squash = Math.exp(-since * 7) * Math.cos(since * 26) * 0.32;
      const pulse = 1 + Math.max(0, Math.sin(t * 4.2 - i * 0.9)) * 0.05 * Math.min(1, since);
      // SPINN does what it says
      const spin = i === 2 ? Phaser.Math.Clamp((since - 0.15) / 0.6, 0, 1) : 0;
      word.setY(WORD_Y[i] + squash * 30).setScale((1 + squash) * pulse, (1 - squash) * pulse).setAngle(360 * (1 - Math.pow(1 - spin, 3)));
    });
    const m = Phaser.Math.Clamp((t - MENU_AT) / 0.45, 0, 1), back = 1 + 2.2 * Math.pow(m - 1, 3) + 1.2 * Math.pow(m - 1, 2);
    this.menu.setY(400 * (1 - back));
    // everyone breathes; the one you point at walks on the spot
    this.heroes.forEach((h, i) => h.im.setTexture(`char_${h.id}_${h.hot ? 1 + (Math.floor(time / 110) % 4) : 0}`).setScale(2, 2 * (1 + Math.sin(time / 280 + i) * 0.012)));
  }

  /** A word hits the ground: chips fly out from under it. */
  private land(i: number) {
    for (let k = 0; k < 14; k++) {
      const side = k % 2 ? 1 : -1, im = this.add.image(640 + side * (120 + Math.random() * 80), WORD_Y[i] + 30, `chip_${(k + i) % 6}`).setScale(2).setDepth(9);
      const ms = 500 + Math.random() * 350;
      this.tweens.add({ targets: im, x: im.x + side * (90 + Math.random() * 300), angle: side * 500, duration: ms });
      this.tweens.add({ targets: im, y: im.y - 40 - Math.random() * 130, duration: ms * 0.4, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: im, y: im.y + 260, alpha: 0, duration: ms * 0.6, ease: 'Quad.in', onComplete: () => im.destroy() }) });
    }
  }
}
