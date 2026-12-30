// How it ended: either you are back in the trash, or HE is.

import Phaser from 'phaser';
import { playSound, unlockAudio } from '../assets/loader';
import { setMusic } from '../assets/music';
import { LAP } from '../data/balance';
import { CHARMS } from '../data/charms';
import { CLASSES } from '../data/classes';
import { rarityInk } from '../data/rarities';
import { TAUNTS_ON_DEATH } from '../data/story';
import { PARTS } from '../data/weapons';
import type { Gear, World } from '../sim/types';
import { Alley } from './alley';
import { addFeedbackButton, feedbackOpen, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { gunKey, gunTint } from './overlays';
import { css, fitCamera, Ui } from './ui';

export interface EndData {
  won: boolean; beaten: number; floor: string; floorNumber: number; classId: string; chips: number; weapon: string; gun: Gear;
  charms: Record<string, number>; time: number; stats: World['stats']; record: boolean; best: number;
}

export class EndScene extends Phaser.Scene {
  private ui!: Ui; private alley!: Alley; private data2!: EndData; private t = 0; private wasDown = true; private left = false; private taunt = '';
  constructor() { super('End'); }

  create(data: EndData) {
    fitCamera(this, RES);
    this.data2 = data; this.t = 0; this.left = false; this.wasDown = true;
    this.taunt = Phaser.Math.RND.pick(TAUNTS_ON_DEATH);
    setFeedbackInfo(() => `end screen: ${data.won ? 'won' : 'died'} as ${data.classId} on floor ${data.floorNumber} (${data.floor}) after ${Math.floor(data.time)}s`);
    this.alley = new Alley(this, data.won ? `${CLASSES[data.classId].name.toUpperCase()}'S CASINO` : 'BIG CASINO');
    this.ui = new Ui(this, 100, 0);
    addFeedbackButton(this, 16, 14);
    playSound(this, data.won ? 'winHuge' : 'lose');
    this.alley.throwOut(data.won ? 'char_bigcasino_0' : `char_${data.classId}_0`, () => { playSound(this, data.won ? 'crowd' : 'loseSad'); });
    this.input.keyboard!.addCapture('SPACE');
    for (const k of ['SPACE', 'ENTER', 'R']) this.input.keyboard!.on(`keydown-${k}`, (ev: KeyboardEvent) => { if (!ev.repeat && this.t > 0.5) this.again(); });
    this.input.keyboard!.on('keydown-C', () => this.scene.start('Title'));
  }
  private again(): void { if (this.left) return; this.left = true; unlockAudio(); this.scene.start('Game', { classId: this.data2.classId }); }

  update(time: number, ms: number) {
    const dt = Math.min(0.1, ms / 1000), u = this.ui, d = this.data2, ptr = this.input.activePointer, down = ptr.leftButtonDown(), s = d.stats;
    this.t += dt; setMusic(d.won ? 'rest' : 'alley'); this.alley.update(time, dt);
    u.mx = ptr.x / RES; u.my = ptr.y / RES; u.click = down && !this.wasDown && !feedbackOpen(); this.wasDown = down;
    u.begin();
    const k = Math.min(1, Math.max(0, this.t - 0.5) * 3), who = CLASSES[d.classId].name;
    u.loud(420, 92, d.won ? 'YOU TOOK OUT THE TRASH' : 'OUT WITH THE TRASH', 64, d.won ? '#ffd23e' : '#ff5a5a', 0.5, 0.5, k).setScale(1.3 - 0.3 * k);
    u.text(420, 146, d.won ? (d.floorNumber > LAP ? `${who} beat the house ${d.beaten} times and cashed out on floor ${d.floorNumber}.` : `${who} owns the building now. All ten million, plus tips.`)
      : d.beaten ? `${who} beat the house, kept climbing, and fell on floor ${d.floorNumber}.` : `${who} fell on floor ${d.floorNumber}: ${d.floor.replace(/^.*? — /, '')}.`, 17, '#ffffff', 0.5, 0.5, k);
    if (!d.won && this.t > 1.4) { u.rect(90, 180, 560, 66, 0x0a0610, 0.9); u.frame(90, 180, 560, 66, 0xffd23e, 3); u.image(124, 213, 'char_bigcasino_0', 2.1); u.text(160, 190, 'BIG CASINO', 13, '#ffd23e'); u.wrap(160, 208, 480, this.taunt, 15, '#ffffff'); }
    // the numbers
    if (k > 0) {
      const x = 700, y = 268;
      u.rect(x, y, 556, 340, 0x0a0610, 0.94); u.frame(x, y, 556, 340, d.won ? 0xffd23e : 0x8a7aa0, 3);
      const rows: [string, string, string][] = [['FLOOR', `${d.floorNumber}${d.record ? '   NEW BEST!' : `   (best ${d.best})`}`, d.record ? '#9aff6a' : '#ffffff'], ['TIME', `${Math.floor(d.time / 60)}:${String(Math.floor(d.time % 60)).padStart(2, '0')}`, '#ffffff'], ['KILLS', `${s.kills}`, '#ffffff'], ['SPINS', `${s.spins}   (lost ${s.losses})`, '#ffffff'], ['BIGGEST WIN', `${s.biggestWin.toLocaleString('en-US')} chips`, '#ffd23e'], ['CHIPS EARNED', s.chipsEarned.toLocaleString('en-US'), '#ffffff']];
      rows.forEach(([a, b, c], i) => { u.text(x + 18, y + 14 + i * 26, a, 15, '#c8b8e0'); u.text(x + 180, y + 14 + i * 26, b, 17, c); });
      u.text(x + 18, y + 178, d.weapon, 15, css(rarityInk(d.gun.rarity))); u.image(x + 480, y + 60, gunKey(d.gun), 6, gunTint(d.gun));
      d.gun.parts.forEach((q, i) => { if (q) { u.rect(x + 18 + i * 42, y + 200, 36, 36, rarityInk(q.rarity), 0.4); u.image(x + 36 + i * 42, y + 218, `icon_${PARTS[q.id].icon}`, 2); } });
      const ids = Object.keys(d.charms); if (!ids.length) u.text(x + 18, y + 262, 'no charms. Play more slots.', 13, '#8a7aa0');
      ids.slice(0, 28).forEach((id, i) => { const cx = x + 34 + (i % 14) * 37, cy = y + 264 + Math.floor(i / 14) * 38; u.image(cx, cy, `icon_${CHARMS[id].icon}`, 1.9); if (d.charms[id] > 1) u.text(cx + 16, cy + 16, `x${d.charms[id]}`, 11, '#ffffff', 1, 1); });
      // go again
      const hot = u.over(700, 622, 372, 78);
      u.g.fillStyle(0xffd23e, 0.25 + Math.sin(time / 200) * 0.15).fillRoundedRect(694, 616, 384, 90, 14); u.g.fillStyle(hot ? 0xff5a4a : 0xe02838, 1).fillRoundedRect(700, 622, 372, 78, 10);
      u.loud(886, 652, d.won ? 'DO IT AGAIN' : 'GO BACK IN', 38, '#ffffff'); u.text(886, 684, 'SPACE', 12, '#ffe8c0', 0.5, 0.5); if (hot && u.click) this.again();
      if (u.button(1090, 622, 166, 78, '[C] character', true, 0x5af0ff, 14)) this.scene.start('Title');
    }
    u.end();
  }
}
