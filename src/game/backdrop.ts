// The Vegas night behind the title and end screens.

import Phaser from 'phaser';
import { CHIP_DENOMS } from '../data/balance';

export function addBackdrop(scene: Phaser.Scene, sky: [number, number], glow: number): void {
  const g = scene.add.graphics().setDepth(-20);
  g.fillGradientStyle(sky[0], sky[0], sky[1], sky[1], 1).fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 90; i++) g.fillStyle(0xffffff, 0.15 + Math.random() * 0.5).fillRect(Math.random() * 1280, Math.random() * 380, 2, 2);
  // searchlights sweeping the sky
  for (let i = 0; i < 4; i++) {
    const beam = scene.add.graphics({ x: 150 + i * 330, y: 700 }).setDepth(-19).setBlendMode(Phaser.BlendModes.ADD);
    beam.fillGradientStyle(glow, glow, glow, glow, 0, 0, 0.3, 0.3).fillTriangle(-90, -900, 90, -900, 0, 0);
    beam.setAlpha(0.5).setAngle(-24 + i * 6);
    scene.tweens.add({ targets: beam, angle: 24 - i * 7, duration: 5200 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  scene.add.image(640, 760, 'fx_glow').setDisplaySize(1900, 700).setTint(glow).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(-18);
  scene.add.image(0, 720, 'bg_skyline').setOrigin(0, 1).setScale(2).setDepth(-17);
  for (let i = 0; i < 26; i++) {
    const near = i % 3 === 0, size = near ? 2.5 : 1.5;
    const im = scene.add.image(Phaser.Math.Between(0, 1280), Phaser.Math.Between(-760, 700), `chip_${i % CHIP_DENOMS.length}`).setScale(size).setAlpha(near ? 0.75 : 0.4).setDepth(-16);
    const drop = () => scene.tweens.add({ targets: im, y: 770, angle: '+=300', duration: ((770 - im.y) / 830) * (near ? 5200 : 8600), onComplete: () => { im.setPosition(Phaser.Math.Between(0, 1280), -60); drop(); } });
    drop();
    scene.tweens.add({ targets: im, scaleX: { from: size, to: -size }, duration: Phaser.Math.Between(700, 1400), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}
