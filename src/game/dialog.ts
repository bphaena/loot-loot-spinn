// Talking heads and one-time tips. Neither ever stops the game.
import { playSound } from '../assets/loader';
import { HINTS, SPEAKERS, type Line } from '../data/story';
import { firstTime } from './save';
import { css, Ui, wrapText } from './ui';
import type Phaser from 'phaser';

export class Dialog {
  private queue: Line[] = [];
  private now: Line | null = null;
  private t = 0;
  private hintText = '';
  private hintT = 0;
  private waiting: string[] = [];
  constructor(private scene: Phaser.Scene) {}
  say(who: string, text: string): void { if (this.queue.length < 4) this.queue.push({ who, text }); }
  clear(): void { this.queue = []; this.now = null; this.hintT = 0; this.waiting = []; }
  /** Shown once per browser, ever. */
  hint(id: string): void { if (HINTS[id] && firstTime(id)) this.waiting.push(id); }

  draw(u: Ui, dt: number, face: string, hidden: boolean): void {
    if (hidden) return; // he waits until you are done at the machine
    if (!this.now && this.queue.length) { this.now = this.queue.shift()!; this.t = 0; }
    if (this.now) {
      const full = this.now.text, typed = Math.floor(this.t * 48), hold = full.length / 48 + 1.4 + full.length * 0.028;
      const before = typed; this.t += dt;
      if (Math.floor(this.t * 48) > before && typed < full.length && typed % 3 === 0) playSound(this.scene, 'talk');
      const k = Math.min(1, this.t * 6, Math.max(0, (hold - this.t) * 5));
      {
        const id = this.now.who === 'player' ? face : this.now.who, who = SPEAKERS[id] ?? { name: id, color: '#ffffff' }, y = 566 + (1 - k) * 40, w = 560, x = 330;
        const lines = wrapText(full, 50), h = Math.max(74, 38 + lines.length * 19);
        u.rect(x, y, w, h, 0x0a0610, 0.86 * k); u.frame(x, y, w, h, parseInt(who.color.slice(1), 16), 3, k);
        u.image(x + 40, y + h / 2 + 2, `char_${id}_${typed < full.length ? Math.floor(this.t * 9) % 2 : 0}`, ['clawdia', 'bandit'].includes(id) ? 1.2 : 2.7).setAlpha(k);
        u.text(x + 82, y + 9, who.name, 14, who.color, 0, 0, k); u.text(x + 82, y + 28, lines.join('\n').slice(0, typed), 15, '#ffffff', 0, 0, k);
      }
      if (this.t > hold) this.now = null;
    }
    if (this.hintT <= 0 && this.waiting.length) { this.hintText = HINTS[this.waiting.shift()!]; this.hintT = 3.5 + this.hintText.length * 0.045; playSound(this.scene, 'menu'); }
    if (this.hintT > 0) {
      this.hintT -= dt;
      const lines = wrapText(this.hintText, 62), h = 22 + lines.length * 19, k = Math.min(1, this.hintT * 4), y = 550 - h;
      u.rect(340, y, 600, h, 0x062a30, 0.92 * k); u.frame(340, y, 600, h, 0x5af0ff, 3, k); u.text(640, y + h / 2, lines.join('\n'), 15, css(0xffffff), 0.5, 0.5, k).setAlign('center');
    }
  }
}
