// The title screen is the opening of the story: you get thrown out of the casino, into the trash, onto a gun.
// The long version plays once. After that you are one key press from the front door.

import Phaser from 'phaser';
import { createAssets, cycleSound, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { musicOn, setMusic } from '../assets/music';
import { CLASSES } from '../data/classes';
import { GUN_FOUND, INTRO, SPEAKERS, type Line } from '../data/story';
import { Alley, TRASH } from './alley';
import { addFeedbackButton, feedbackOpen, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { firstTime, save, store } from './save';
import { css, fitCamera, FONT, Ui, wrapText } from './ui';

let lastClass = 'kenny';

export class TitleScene extends Phaser.Scene {
  private ui!: Ui; private alley!: Alley;
  private lines: Line[] = []; private lineT = 0;
  private phase: 'story' | 'thrown' | 'ready' | 'leaving' = 'story';
  private menuT = 0; private gunT = -1; private wasDown = false; private pick = 'kenny';

  constructor() { super('Title'); }
  preload() { preloadAssets(this); }

  create() {
    createAssets(this); fitCamera(this, RES);
    this.alley = new Alley(this); this.ui = new Ui(this, 100, 0);
    this.pick = lastClass; this.menuT = 0; this.gunT = -1; this.lineT = 0; this.lines = [];
    setFeedbackInfo(() => 'title screen'); addFeedbackButton(this, 16, 14);
    // the beta link says so, so nobody mistakes it for the main game
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
    if (env.VITE_CHANNEL) this.add.text(1264, 14, `${env.VITE_CHANNEL === 'beta' ? 'BETA  test build' : env.VITE_CHANNEL}\n${env.VITE_BUILT ?? ''}`, { fontFamily: FONT, fontSize: '15px', color: '#ff5ad1', align: 'right' }).setOrigin(1, 0).setDepth(1000);
    this.input.keyboard!.addCapture('SPACE');
    const on = (keys: string, fn: () => void) => { for (const k of keys.split(',')) this.input.keyboard!.on(`keydown-${k}`, (ev: KeyboardEvent) => { if (!ev.repeat) { unlockAudio(); fn(); } }); };
    on('SPACE,ENTER', () => (this.phase === 'ready' ? this.go() : this.skip()));
    on('ESC', () => this.skip());
    on('A,LEFT', () => this.choose(-1)); on('D,RIGHT', () => this.choose(1));
    ['kenny', 'slick', 'jimmy'].forEach((id, i) => on(['ONE', 'TWO', 'THREE'][i], () => { if (this.phase === 'ready') this.select(id); else this.skip(); }));
    on('M', () => musicOn(cycleSound() === 0));
    if (save.intro) this.toss(true); else { this.phase = 'story'; this.lines = INTRO[this.pick].slice(); this.alley.hero.setVisible(false); }
  }

  private ids = Object.keys(CLASSES).filter((id) => CLASSES[id].playable);
  private choose(d: number): void { if (this.phase === 'ready') this.select(this.ids[(this.ids.indexOf(this.pick) + d + this.ids.length) % this.ids.length]); }
  private select(id: string): void {
    if (id === this.pick) return;
    this.pick = lastClass = id; this.lines = firstTime(`intro-${id}`) ? INTRO[id].slice() : []; this.lineT = 0;
    this.toss(true);
  }
  private skip(): void {
    if (this.phase === 'story') { this.lines = []; this.toss(false); } else if (this.lines.length) { this.lines.shift(); this.lineT = 0; }
  }
  private toss(fast: boolean): void {
    this.phase = 'thrown'; this.gunT = -1;
    if (!save.intro) { save.intro = true; firstTime(`intro-${this.pick}`); store(); }
    this.alley.throwOut(`char_${this.pick}_0`, () => { this.phase = 'ready'; this.gunT = 0; playSound(this, 'pickup'); }, fast);
  }
  private go(): void {
    if (this.phase !== 'ready') return;
    this.phase = 'leaving'; lastClass = this.pick; playSound(this, 'equip');
    this.alley.storm(`char_${this.pick}`, () => this.scene.start('Game', { classId: this.pick }));
  }

  update(time: number, ms: number) {
    const dt = Math.min(0.1, ms / 1000), u = this.ui, ptr = this.input.activePointer, down = ptr.leftButtonDown();
    setMusic('alley');
    u.mx = ptr.x / RES; u.my = ptr.y / RES; u.click = down && !this.wasDown && !feedbackOpen(); this.wasDown = down;
    if (u.click) unlockAudio();
    this.alley.update(time, dt);
    u.begin();
    if (this.phase === 'story') u.rect(0, 0, 1280, 720, 0x05030a, Math.min(0.72, 0.4 + this.lines.length * 0.1));
    this.menuT += this.phase === 'story' ? 0 : dt;
    // story lines
    const l = this.lines[0];
    if (l) {
      this.lineT += dt;
      const typed = Math.floor(this.lineT * 42), who = SPEAKERS[l.who], text = wrapText(l.text, 52), full = this.phase === 'story', y = full ? 300 : 392, x = full ? 250 : 480;
      if (typed < l.text.length && typed % 3 === 0) playSound(this, 'talk');
      u.rect(x, y, 780, 116, 0x0a0610, 0.94); u.frame(x, y, 780, 116, parseInt(who.color.slice(1), 16), 4);
      u.image(x + 66, y + 58, `char_${l.who}_${typed < l.text.length ? Math.floor(time / 110) % 2 : 0}`, 3.8); u.text(x + 130, y + 14, who.name, 18, who.color); u.text(x + 130, y + 42, text.join('\n').slice(0, typed), 19, '#ffffff');
      if (full) u.text(640, 690, 'SPACE or click to skip', 14, '#c8b8e0', 0.5, 0.5);
      if (this.lineT > l.text.length / 42 + 1.5 + l.text.length * 0.012) { this.lines.shift(); this.lineT = 0; if (full && !this.lines.length) this.toss(false); }
      if (full && u.click) { this.skip(); }
    }
    // the gun in the trash
    if (this.gunT >= 0 && this.phase !== 'leaving') {
      this.gunT += dt;
      const k = Math.min(1, this.gunT * 1.6), gy = TRASH.y - 70 - k * 90 + Math.sin(time / 300) * 5;
      u.glow(TRASH.x + 80, gy, 100 * k, 0xffe8a0, 0.8); u.image(TRASH.x + 80, gy, 'gun_pistol', 6 * k, 0xc8c8d0, Math.sin(time / 500) * 0.08);
      if (this.gunT < 4.5) u.text(TRASH.x + 80, gy - 48, GUN_FOUND, 15, '#ffffff', 0.5, 0.5, Math.min(1, (4.5 - this.gunT) * 2));
    }
    if (this.phase !== 'story') this.menu(u, time);
    u.end();
  }

  private menu(u: Ui, time: number): void {
    const k = Math.min(1, this.menuT * 3), out = this.phase === 'leaving';
    [['LOOT', '#ffd23e'], ['LOOT', '#ff5ad1'], ['SPINN', '#2ee6d6']].forEach(([s, c], i) => u.loud(168 + i * 236 + (i === 2 ? 26 : 0), 116 - (1 - k) * 180, s, 112, c).setRotation(-0.03 + Math.sin(time / 700 + i) * 0.015).setScale(1 + Math.sin(time / 350 + i) * 0.015));
    u.text(56, 192, 'They took your ten million and threw you out with the trash. Go back in. Climb. Get BIG CASINO.', 15, '#ffffff', 0, 0.5, k);
    if (out) return;
    const y = 604;
    this.ids.forEach((id, i) => {
      const c = CLASSES[id], x = 24 + i * 282, on = id === this.pick, hot = u.over(x, y, 272, 104), col = [0xff8a5a, 0x8ab4ff, 0x9aff6a][i];
      u.rect(x, y, 272, 104, on ? 0x2a1a40 : hot ? 0x221634 : 0x100a1a, 0.94); u.frame(x, y, 272, 104, on ? 0xffd23e : col, on ? 5 : 2, on ? 1 : 0.6);
      u.image(x + 40, y + 54, `char_${id}_${on ? 1 + (Math.floor(time / 160) % 2) : 0}`, 3); u.text(x + 78, y + 10, `[${i + 1}] ${c.name}`, 18, '#ffffff'); u.text(x + 78, y + 32, `${c.className}${save.best[id] ? `   best: floor ${save.best[id]}` : ''}`, 12, css(col)); u.wrap(x + 78, y + 50, 190, c.blurb, 12, '#e0d8f0');
      if (hot && u.click && this.phase === 'ready') this.select(id);
    });
    const c = CLASSES[this.pick];
    u.rect(876, y - 92, 380, 84, 0x100a1a, 0.88); u.wrap(888, y - 84, 360, c.how.join(' '), 13, '#ffffff');
    const hot = u.over(876, y, 380, 104), p = 0.5 + Math.sin(time / 200) * 0.5;
    u.g.fillStyle(0xffd23e, 0.2 + p * 0.3).fillRoundedRect(870, y - 6, 392, 116, 16); u.g.fillStyle(hot ? 0xff5a4a : 0xe02838, 1).fillRoundedRect(876, y, 380, 104, 12); u.g.fillStyle(0xffffff, 0.2).fillRoundedRect(884, y + 6, 364, 24, 8);
    u.loud(1066, y + 44, save.runs ? 'GO BACK IN' : 'PRESS START', 46, '#ffffff'); u.text(1066, y + 82, 'SPACE   (A / D: who are you?)', 13, '#ffe8c0', 0.5, 0.5);
    if (hot && u.click) this.go();
  }
}
