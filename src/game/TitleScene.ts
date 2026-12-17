import Phaser from 'phaser';
import { createAssets, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { CHIP_DENOMS } from '../data/balance';
import { CLASSES } from '../data/classes';
import { FONT } from './ui';

export const CONTROLS = [
  'WASD  move          MOUSE  aim',
  'LEFT CLICK  shoot   R  reload',
  'SHIFT  dash         SPACE  parry',
  'Q  switch gun       E  use / pick up',
  'RIGHT CLICK  throw a chip (hold to wind up)',
  'ESC / TAB  pause and see your guns',
];

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  preload() { preloadAssets(this); }

  create() {
    createAssets(this);
    const cx = 640;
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
      const t = this.add.text(cx, 110 + i * 92, wd, { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '104px', color: colors[i], stroke: '#0b0710', strokeThickness: 12 }).setOrigin(0.5);
      t.setShadow(6, 6, '#7a1030', 0, true, true);
      this.tweens.add({ targets: t, scale: 1.05, duration: 700, yoyo: true, repeat: -1, delay: i * 150, ease: 'Sine.inOut' });
    });
    const k = CLASSES.kenny;
    this.add.image(cx - 250, 438, 'char_kenny_0').setScale(5);
    this.add.text(cx - 200, 410, `You are ${k.name} — Class: ${k.className}`, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff' });
    this.add.text(cx - 200, 442, k.blurb, { fontFamily: FONT, fontSize: '20px', color: '#ffd23e' });
    this.add.text(cx, 560, CONTROLS.join('\n'), { fontFamily: FONT, fontSize: '17px', color: '#c8b8e0', align: 'left', lineSpacing: 4 }).setOrigin(0.5);
    const start = this.add.text(cx, 660, 'CLICK or press ENTER to start', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0710', strokeThickness: 6 }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });

    const go = () => { unlockAudio(); playSound(this, 'buy'); this.scene.start('Game'); };
    this.input.once('pointerdown', go);
    this.input.keyboard?.once('keydown-ENTER', go);
    this.input.keyboard?.once('keydown-SPACE', go);
  }
}
