import '@fontsource/bungee/latin-400.css';
import '@fontsource/chakra-petch/latin-700.css';
import Phaser from 'phaser';
import { EndScene } from './EndScene';
import { feedbackOpen, feedbackReady } from './feedback';
import { GameScene } from './GameScene';
import { TitleScene } from './TitleScene';

export const GAME_W = 1280;
export const GAME_H = 720;
// The picture is drawn at this many times 1280 x 720 so text stays sharp on big screens.
// Everything in the game still thinks in 1280 x 720: each scene's camera zooms by this much.
export const RES = 2;

// every piece of text is drawn at the full picture resolution, and smoothed rather than blocky
const makeText = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (this: Phaser.GameObjects.GameObjectFactory, ...args: Parameters<typeof makeText>) {
  const t = makeText.apply(this, args);
  t.setResolution(RES);
  t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return t;
};

// the lettering has to be ready before the first text is drawn (but never hold the game up for more than 3 seconds)
await Promise.race([
  Promise.all([document.fonts.load('700 16px "Chakra Petch"'), document.fonts.load('400 16px Bungee')]).catch(() => undefined),
  new Promise((done) => setTimeout(done, 3000)),
]);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * RES,
  height: GAME_H * RES,
  backgroundColor: '#2ab4ff',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene, EndScene],
  // the big picture is shrunk or stretched to the window smoothly (the pixel art is already drawn in whole pixels)
  callbacks: { postBoot: (g) => { g.canvas.style.imageRendering = 'auto'; } },
});

// handy for automated browser checks
(window as unknown as Record<string, unknown>).__lls = { game, feedbackReady, feedbackOpen };
