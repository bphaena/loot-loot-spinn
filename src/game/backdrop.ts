// The sunny toy-town Vegas behind the title and end screens.

import Phaser from 'phaser';
import { CHIP_DENOMS } from '../data/balance';

/** Sun rays, a bright skyline and raining chips. Only the chips move. */
export function addBackdrop(scene: Phaser.Scene, sky: number, rays: number, chips = 30): void {
  const g = scene.add.graphics().setDepth(-20);
  g.fillStyle(sky, 1).fillRect(0, 0, 1280, 720).fillStyle(rays, 1);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, b = a + Math.PI / 18;
    g.fillTriangle(640, 250, 640 + Math.cos(a) * 1200, 250 + Math.sin(a) * 1200, 640 + Math.cos(b) * 1200, 250 + Math.sin(b) * 1200);
  }
  scene.add.image(0, 720, 'bg_skyline').setOrigin(0, 1).setScale(2).setDepth(-17);
  for (let i = 0; i < chips; i++) {
    const near = i % 3 === 0, size = near ? 3 : 2;
    const im = scene.add.image(Phaser.Math.Between(0, 1280), Phaser.Math.Between(-900, -60), `chip_${i % CHIP_DENOMS.length}`).setScale(size).setDepth(near ? -15 : -16);
    const drop = () => scene.tweens.add({ targets: im, y: 770, duration: ((770 - im.y) / 830) * (near ? 3600 : 5600), onComplete: () => { im.setPosition(Phaser.Math.Between(0, 1280), -60); drop(); } });
    drop();
    scene.tweens.add({ targets: im, scaleX: { from: size, to: -size }, duration: Phaser.Math.Between(700, 1400), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}
