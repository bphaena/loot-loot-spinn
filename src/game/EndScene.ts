import Phaser from 'phaser';
import { playSound, unlockAudio } from '../assets/loader';
import { CLASSES } from '../data/classes';
import { addBackdrop } from './backdrop';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT, TITLE_FONT } from './ui';

export interface EndData {
  won: boolean;
  floor: string;
  floorNumber: number;
  classId: string;
  kills: number;
  chips: number;
  jackpots: number;
  spins: number;
  features: number;
  hands: number;
  weapon: string;
  time: number;
}

export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  create(data: EndData) {
    fitCamera(this, RES);
    const cx = 640;
    setFeedbackInfo(() => `end screen: ${data.won ? 'won' : 'died'} as ${data.classId} on floor ${data.floorNumber} (${data.floor}) after ${Math.floor(data.time)}s`);
    addFeedbackButton(this, 16, 14);
    if (data.won) addBackdrop(this, [0x140a34, 0x8a4a1a], 0xffc83e); else addBackdrop(this, [0x0c0414, 0x4a0a1c], 0xff3b4a);
    const g = this.add.graphics().setDepth(-1);
    g.fillStyle(0x140a26, 0.94).fillRoundedRect(cx - 330, 246, 660, 288, 16).lineStyle(3, data.won ? 0xffd23e : 0xff4a5a, 1).strokeRoundedRect(cx - 330, 246, 660, 288, 16);
    // whoever you were playing: on their feet if they won, flat on the floor if not
    const hero = this.add.image(cx - 232, data.won ? 500 : 440, `char_${data.classId}_0`).setOrigin(0.5, data.won ? 1 : 0.6).setScale(3).setAngle(data.won ? 0 : -90);
    if (data.won) this.tweens.add({ targets: hero, y: 478, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.out' });
    playSound(this, data.won ? 'win' : 'lose');
    const title = this.add.text(cx, 130, data.won ? 'YOU BEAT THE HOUSE!' : 'YOU BUSTED', {
      fontFamily: TITLE_FONT, fontSize: data.won ? '72px' : '92px', color: data.won ? '#ffd23e' : '#ff3b3b', stroke: '#0b0710', strokeThickness: 12,
    }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.06, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const beat = data.floorNumber > 10; // got past the first Ballers Club into endless mode
    const who = CLASSES[data.classId]?.name ?? 'You';
    this.add.text(cx, 215, data.won ? (beat ? `${who} cashed out on floor ${data.floorNumber}. That is ${Math.floor(data.floorNumber / 10)} laps of the house.` : `${who} climbed all ten floors and cashed out of the Ballers Club.`)
      : beat ? `${who} beat the house, kept climbing, and fell on ${data.floor}.` : `${who} fell on ${data.floor}.`, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0612', strokeThickness: 5 }).setOrigin(0.5);
    const mins = Math.floor(data.time / 60), secs = Math.floor(data.time % 60);
    const lines: [string, string][] = [
      ['Highest floor', `${data.floorNumber}`],
      ['Kills', `${data.kills}`],
      ['Chips in hand', `${data.chips}`],
      ['Jackpots hit', `${data.jackpots}`],
      ['Gear spins', `${data.spins}  (features: ${data.features})`],
      ['Blackjack hands', `${data.hands}`],
      ['Weapon', `${data.weapon}`],
      ['Time', `${mins}:${String(secs).padStart(2, '0')}`],
    ];
    lines.forEach(([k, v], i) => {
      const y = 262 + i * 33;
      this.add.text(cx - 118, y, k, { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#b8a8d8' });
      this.add.text(cx + 306, y, v, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(1, 0);
    });

    const face = this.add.graphics(), paint = (hot: boolean) => face.clear().fillStyle(0x08040f, 1).fillRoundedRect(cx - 180, 562, 360, 66, 16).fillStyle(hot ? 0xff3a5e : 0xd81e3e, 1).fillRoundedRect(cx - 180, 556, 360, 66, 16).fillStyle(0xffffff, 0.16).fillRoundedRect(cx - 172, 561, 344, 24, 10).lineStyle(4, 0xffc83e, 1).strokeRoundedRect(cx - 180, 556, 360, 66, 16);
    paint(false);
    const btn = this.add.zone(cx, 589, 360, 66).setInteractive({ useHandCursor: true });
    this.add.text(cx, 589, 'RUN AGAIN', { fontFamily: TITLE_FONT, fontSize: '32px', color: '#ffffff', stroke: '#5a0a1e', strokeThickness: 6 }).setOrigin(0.5);
    this.add.text(cx, 642, 'or press ENTER', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#e0d0f8', stroke: '#0b0612', strokeThickness: 4 }).setOrigin(0.5);
    const pick = this.add.text(cx, 676, 'pick a different character', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#5af0ff', stroke: '#0b0612', strokeThickness: 5 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    pick.on('pointerdown', () => { unlockAudio(); this.scene.start('Title'); });
    btn.on('pointerover', () => paint(true));
    btn.on('pointerout', () => paint(false));
    const again = () => { unlockAudio(); this.scene.start('Game', { classId: data.classId }); };
    btn.on('pointerdown', again);
    this.input.keyboard?.once('keydown-ENTER', again);
  }
}
