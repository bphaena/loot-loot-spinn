import Phaser from 'phaser';
import { EndScene } from './EndScene';
import { GameScene } from './GameScene';
import { TitleScene } from './TitleScene';

export const GAME_W = 1280;
export const GAME_H = 720;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0b0710',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene, EndScene],
});

// handy for automated browser checks
(window as unknown as Record<string, unknown>).__lls = { game };
