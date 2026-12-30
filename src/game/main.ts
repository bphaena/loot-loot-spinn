import Phaser from 'phaser';
import fontUrl from '../assets/fonts/anton.woff2?url&inline';
import { EndScene } from './EndScene';
import { feedbackOpen, feedbackReady } from './feedback';
import { GameScene } from './GameScene';
import { TitleScene } from './TitleScene';

export const GAME_W = 1280;
export const GAME_H = 720;
// The picture is drawn at this many times 1280 x 720 so text stays sharp on big screens.
// Everything in the game still thinks in 1280 x 720: each scene's camera zooms by this much.
// Adding ?fast to the address draws at 1x, for slow computers (and the browser check).
export const RES = new URLSearchParams(location.search).has('fast') ? 1 : 2;

// every piece of text is drawn at the full picture resolution, and smoothed rather than blocky
const makeText = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (this: Phaser.GameObjects.GameObjectFactory, ...args: Parameters<typeof makeText>) {
  const t = makeText.apply(this, args);
  t.setResolution(RES);
  t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return t;
};

/** The big lettering comes with the game (a free font), so it looks the same on every computer. */
async function boot(): Promise<void> {
  try {
    const face = new FontFace('Anton', `url(${fontUrl})`);
    await Promise.race([face.load(), new Promise((_, no) => setTimeout(no, 1500))]);
    document.fonts.add(face);
  } catch { /* the computer's own heavy font will do */ }
  const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * RES,
  height: GAME_H * RES,
  backgroundColor: '#0b0710',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene, EndScene],
  // the big picture is shrunk or stretched to the window smoothly (the pixel art is already drawn in whole pixels)
  callbacks: { postBoot: (g) => { g.canvas.style.imageRendering = 'auto'; } },
});

// handy for automated browser checks
(window as unknown as Record<string, unknown>).__lls = {
    game, feedbackReady, feedbackOpen,
    start: (classId: string) => { const m = game.scene; m.stop('End'); m.stop('Title'); m.start('Game', { classId }); },
  };
}
void boot();
