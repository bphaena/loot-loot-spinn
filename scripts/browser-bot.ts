// Loaded into the finished game by the browser check: the playing bot takes the controls, so every screen gets
// drawn during a real run. Not part of the published game.
import { Bot } from '../tests/bot';

type Any = any; // eslint-disable-line
const lls = (window as Any).__lls;
(window as Any).__bot = {
  /** Take the controls. `god` keeps the player alive. */
  take(skill: number, god: boolean, seed = 1): void {
    const s: Any = lls.game.scene.getScene('Game'), bot = new Bot(seed, { skill });
    s.readInput = () => { const p = s.world.players[0]; if (god) p.hp = Math.max(p.hp, p.maxHp); return bot.input(s.world); };
  },
  /** Give the controls back to the keyboard and mouse. */
  release(): void { delete lls.game.scene.getScene('Game').readInput; },
  /** Run this many seconds of game right now, 1/20th of a second at a time. Returns false once the run has ended. */
  run(seconds: number): boolean {
    const s: Any = lls.game.scene.getScene('Game');
    for (let i = 0; i < seconds * 20; i++) { if (!s.sys.isActive() || s.ended) return false; s.update((s.fakeTime = (s.fakeTime ?? performance.now()) + 50), 50); }
    return true;
  },
};
