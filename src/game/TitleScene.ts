import Phaser from 'phaser';
import { createAssets, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { CHIP_DENOMS } from '../data/balance';
import { CLASSES } from '../data/classes';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT } from './ui';

export const CONTROLS = [
  'WASD move', 'MOUSE aim', 'CLICK shoot', 'R reload', 'SHIFT dash', 'SPACE parry', 'Q switch gun', 'E use', 'RIGHT CLICK throw chip', 'TAB pause + controls',
];

export class TitleScene extends Phaser.Scene {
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
    if (env.VITE_CHANNEL === 'beta') this.add.text(1264, 14, `BETA  test build\n${env.VITE_BUILT ?? ''}`, { fontFamily: FONT, fontSize: '15px', color: '#ff5ad1', align: 'right' }).setOrigin(1, 0).setDepth(1000);
    // falling chips in the background
    for (let i = 0; i < 40; i++) {
      const im = this.add.image(Phaser.Math.Between(0, 1280), Phaser.Math.Between(-720, 0), `chip_${i % CHIP_DENOMS.length}`).setScale(Phaser.Math.Between(3, 6)).setAlpha(0.35);
      this.tweens.add({ targets: im, y: 760, angle: 360, duration: Phaser.Math.Between(4000, 9000), repeat: -1, delay: Phaser.Math.Between(0, 4000) });
    }
    const words = ['LOOT', 'LOOT', 'SPINN'];
    const colors = ['#ffd23e', '#ff5ad1', '#2ee6d6'];
    words.forEach((wd, i) => {
      const t = this.add.text(cx, 76 + i * 104, wd, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '104px', color: colors[i], stroke: '#0b0710', strokeThickness: 12 }).setOrigin(0.5);
      t.setShadow(6, 6, '#7a1030', 0, true, true);
      this.tweens.add({ targets: t, scale: 1.05, duration: 700, yoyo: true, repeat: -1, delay: i * 150, ease: 'Sine.inOut' });
    });
    // pick who to play: click a card, or press 1 / 2 / 3
    this.add.text(cx, 392, 'WHO ARE YOU PLAYING?', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#c8b8e0' }).setOrigin(0.5);
    const ids = Object.keys(CLASSES).filter((id) => CLASSES[id].playable);
    const cardW = 372, gap = 18, x0 = cx - (ids.length * cardW + (ids.length - 1) * gap) / 2;
    const tints = [0xffd23e, 0xff5ad1, 0x9aff6a];
    let started = false;
    const go = (id: string) => { if (started) return; started = true; unlockAudio(); playSound(this, 'buy'); this.scene.start('Game', { classId: id }); };
    ids.forEach((id, i) => {
      const k = CLASSES[id], x = x0 + i * (cardW + gap), y = 412, col = tints[i % tints.length], hex = '#' + col.toString(16).padStart(6, '0');
      const box = this.add.rectangle(x, y, cardW, 196, 0x140e20, 0.94).setOrigin(0).setStrokeStyle(3, 0x4a3a6a).setInteractive({ useHandCursor: true });
      box.on('pointerover', () => box.setStrokeStyle(4, col).setFillStyle(0x221634, 0.96));
      box.on('pointerout', () => box.setStrokeStyle(3, 0x4a3a6a).setFillStyle(0x140e20, 0.94));
      box.on('pointerdown', () => go(id));
      this.add.image(x + 44, y + 70, `char_${id}_0`).setScale(4);
      this.add.text(x + 86, y + 12, `[${i + 1}] ${k.name}`, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff' });
      this.add.text(x + 86, y + 42, k.className, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: hex });
      this.add.text(x + 86, y + 66, k.blurb, { fontFamily: FONT, fontSize: '12px', color: hex, wordWrap: { width: cardW - 98 } });
      this.add.text(x + 16, y + 112, k.how.join('\n'), { fontFamily: FONT, fontSize: '13px', color: '#c8b8e0', lineSpacing: 3 });
      this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => go(id));
    });
    this.add.text(cx, 652, CONTROLS.join('     '), { fontFamily: FONT, fontSize: '12px', color: '#8878a0', align: 'center', wordWrap: { width: 1200 } }).setOrigin(0.5);
    const start = this.add.text(cx, 700, 'CLICK a character, or press 1 / 2 / 3', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0710', strokeThickness: 5 }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    this.input.keyboard?.once('keydown-ENTER', () => go(ids[0]));
  }
}
