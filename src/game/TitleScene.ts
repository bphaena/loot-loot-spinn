import Phaser from 'phaser';
import { createAssets, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { CLASSES } from '../data/classes';
import { addBackdrop } from './backdrop';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT, TITLE_FONT, Ui } from './ui';

export const CONTROLS = [
  'WASD move', 'MOUSE aim', 'CLICK shoot', 'R reload', 'SHIFT dash', 'SPACE parry', 'Q switch gun', 'E use', 'RIGHT CLICK throw chip', 'TAB pause + controls',
];

export class TitleScene extends Phaser.Scene {
  private bulbUi!: Ui;
  private heroes: { im: Phaser.GameObjects.Image; id: string; hot: boolean }[] = [];
  constructor() { super('Title'); }
  preload() { preloadAssets(this); }

  create() {
    createAssets(this);
    fitCamera(this, RES);
    const cx = 640;
    setFeedbackInfo(() => 'title screen');
    addFeedbackButton(this, 16, 14);
    // the beta link says so, so nobody mistakes it for the main game
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
    if (env.VITE_CHANNEL === 'beta') this.add.text(1264, 14, `BETA  test build\n${env.VITE_BUILT ?? ''}`, { fontFamily: FONT, fontSize: '15px', color: '#ff5ad1', align: 'right' }).setOrigin(1, 0).setDepth(1000);
    addBackdrop(this, [0x0c0524, 0x4a1450], 0xff5ad1);
    this.bulbUi = new Ui(this, 40, 0);
    this.logo(cx);
    // pick who to play: click a card, or press 1 / 2 / 3
    this.add.text(cx, 382, 'WHO ARE YOU PLAYING?', { fontFamily: TITLE_FONT, fontSize: '20px', color: '#ffffff', stroke: '#1a0830', strokeThickness: 6 }).setOrigin(0.5);
    const ids = Object.keys(CLASSES).filter((id) => CLASSES[id].playable);
    const cardW = 372, gap = 18, x0 = cx - (ids.length * cardW + (ids.length - 1) * gap) / 2;
    const tints = [0xffd23e, 0xff5ad1, 0x9aff6a];
    this.heroes = [];
    let started = false;
    const go = (id: string) => { if (started) return; started = true; unlockAudio(); playSound(this, 'buy'); this.scene.start('Game', { classId: id }); };
    ids.forEach((id, i) => {
      const k = CLASSES[id], x = x0 + i * (cardW + gap), y = 408, col = tints[i % tints.length], hex = '#' + col.toString(16).padStart(6, '0');
      const frame = this.add.graphics(), hero = { im: this.add.image(x + 58, y + 122, `char_${id}_0`).setOrigin(0.5, 1).setScale(2).setDepth(3), id, hot: false };
      const paint = (hot: boolean) => {
        hero.hot = hot; frame.clear();
        if (hot) frame.fillStyle(col, 0.2).fillRoundedRect(x - 8, y - 8, cardW + 16, 212, 20);
        frame.fillStyle(0x140a26, 0.94).fillRoundedRect(x, y, cardW, 196, 14);
        // a lit alcove for the character to stand in
        frame.fillStyle(0x0a0416, 1).fillRoundedRect(x + 10, y + 10, 96, 116, 10);
        frame.fillGradientStyle(col, col, col, col, 0.05, 0.05, hot ? 0.65 : 0.35, hot ? 0.65 : 0.35).fillRect(x + 12, y + 18, 92, 100);
        frame.fillStyle(0x0a0416, 0.5).fillEllipse(x + 58, y + 118, 58, 12);
        frame.lineStyle(hot ? 4 : 2.5, col, hot ? 1 : 0.6).strokeRoundedRect(x, y, cardW, 196, 14);
      };
      paint(false);
      this.heroes.push(hero);
      const box = this.add.zone(x, y, cardW, 196).setOrigin(0).setInteractive({ useHandCursor: true });
      box.on('pointerover', () => paint(true));
      box.on('pointerout', () => paint(false));
      box.on('pointerdown', () => go(id));
      this.add.text(x + 120, y + 10, k.name.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '28px', color: '#ffffff' });
      this.add.text(x + cardW - 16, y + 14, `${i + 1}`, { fontFamily: TITLE_FONT, fontSize: '22px', color: hex }).setOrigin(1, 0).setAlpha(0.8);
      this.add.text(x + 120, y + 44, k.className, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: hex });
      this.add.text(x + 120, y + 68, k.blurb, { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff', wordWrap: { width: cardW - 134 } });
      this.add.text(x + 16, y + 131, k.how.join(' '), { fontFamily: FONT, fontSize: '12.5px', fontStyle: 'bold', color: '#c8b8e8', lineSpacing: 1, wordWrap: { width: cardW - 30 } });
      this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => go(id));
    });
    this.add.graphics().fillStyle(0x0a0416, 0.72).fillRoundedRect(cx - 586, 622, 1172, 36, 12);
    this.add.text(cx, 640, CONTROLS.join('     '), { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#e0d0f8', stroke: '#0b0612', strokeThickness: 4, align: 'center', wordWrap: { width: 1240 } }).setOrigin(0.5);
    const start = this.add.text(cx, 688, 'CLICK a character, or press 1 / 2 / 3', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0710', strokeThickness: 5 }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    this.input.keyboard?.once('keydown-ENTER', () => go(ids[0]));
  }

  /** The name of the game on three slot machine reels, which spin and then land on the words. */
  private logo(cx: number) {
    const words = ['LOOT', 'LOOT', 'SPINN'], colors = ['#ffb81e', '#ff3aa8', '#12b8b0'], rw = 286, rh = 170, gap = 14, y = 96;
    const x0 = cx - (rw * 3 + gap * 2) / 2, g = this.add.graphics();
    // the cabinet
    g.fillStyle(0x000000, 0.4).fillRoundedRect(x0 - 32, y - 34, rw * 3 + gap * 2 + 64, rh + 84, 30);
    g.fillStyle(0x6a0a24, 1).fillRoundedRect(x0 - 36, y - 44, rw * 3 + gap * 2 + 72, rh + 88, 30);
    g.fillStyle(0xd81e3e, 1).fillRoundedRect(x0 - 36, y - 48, rw * 3 + gap * 2 + 72, rh + 84, 30);
    g.fillStyle(0xffffff, 0.16).fillRoundedRect(x0 - 26, y - 42, rw * 3 + gap * 2 + 52, 20, 10);
    g.lineStyle(6, 0xffc83e, 1).strokeRoundedRect(x0 - 36, y - 48, rw * 3 + gap * 2 + 72, rh + 84, 30);
    g.fillStyle(0xffc83e, 1).fillRoundedRect(x0 - 10, y - 10, rw * 3 + gap * 2 + 20, rh + 20, 14);
    words.forEach((wd, i) => {
      const x = x0 + i * (rw + gap);
      g.fillStyle(0xfff8ea, 1).fillRoundedRect(x, y, rw, rh, 10);
      const word = this.add.text(x + rw / 2, y + rh / 2, wd, { fontFamily: TITLE_FONT, fontSize: wd.length > 4 ? '76px' : '88px', color: colors[i], stroke: '#2a0c3a', strokeThickness: 12 }).setOrigin(0.5).setDepth(2).setVisible(false);
      const strip = Array.from({ length: 2 }, (_, k) => this.add.image(x + rw / 2, y + rh / 2, `chip_${(i * 2 + k) % 6}`).setScale(5).setDepth(1));
      // spin: symbols race past, cut off at the edges of the window
      const stop = 500 + i * 380, born = this.time.now;
      const tick = () => {
        const t = this.time.now - born;
        if (t < stop) { strip.forEach((im, k) => { const off = ((t * 1.1 + k * rh) % (rh * 2)) - rh; im.setY(y + rh / 2 + off).setVisible(Math.abs(off) < rh / 2 - 36).setTexture(`chip_${(Math.floor(t / 90) + k * 3 + i) % 6}`); }); return; }
        this.events.off('update', tick);
        strip.forEach((im) => im.destroy());
        word.setVisible(true).setScale(1.5);
        this.tweens.add({ targets: word, scale: 1, duration: 260, ease: 'Back.out', onComplete: () => this.tweens.add({ targets: word, scale: 1.045, duration: 800, yoyo: true, repeat: -1, delay: i * 140, ease: 'Sine.inOut' }) });
      };
      this.events.on('update', tick);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off('update', tick));
    });
    // the drums curve away at the top and bottom
    const shade = this.add.graphics().setDepth(3);
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * (rw + gap), k = 0x2a0c3a;
      shade.fillGradientStyle(k, k, k, k, 0.6, 0.6, 0, 0).fillRect(x, y, rw, 40);
      shade.fillGradientStyle(k, k, k, k, 0, 0, 0.6, 0.6).fillRect(x, y + rh - 40, rw, 40);
      shade.lineStyle(3, 0x7a3a10, 1).strokeRoundedRect(x, y, rw, rh, 10);
    }
    this.sign = [x0 - 24, y - 36, rw * 3 + gap * 2 + 48, rh + 60];
  }
  private sign: [number, number, number, number] = [0, 0, 0, 0];

  update(time: number) {
    this.bulbUi.begin();
    this.bulbUi.bulbs(...this.sign, time, 30);
    this.bulbUi.end();
    // everyone breathes; the one you point at walks on the spot
    this.heroes.forEach((h, i) => h.im.setTexture(`char_${h.id}_${h.hot ? 1 + (Math.floor(time / 110) % 4) : 0}`).setScale(2, 2 * (1 + Math.sin(time / 280 + i) * 0.012)));
  }
}
