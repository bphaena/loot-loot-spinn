import Phaser from 'phaser';
import { playSound, unlockAudio } from '../assets/loader';
import { CLASSES } from '../data/classes';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT } from './ui';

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
    this.cameras.main.setBackgroundColor(data.won ? '#1a1206' : '#16060a');
    playSound(this, data.won ? 'win' : 'lose');
    const title = this.add.text(cx, 130, data.won ? 'YOU BEAT THE HOUSE!' : 'YOU BUSTED', {
      fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '96px', color: data.won ? '#ffd23e' : '#ff3b3b', stroke: '#0b0710', strokeThickness: 12,
    }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.06, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const beat = data.floorNumber > 10; // got past the first Ballers Club into endless mode
    const who = CLASSES[data.classId]?.name ?? 'You';
    this.add.text(cx, 215, data.won ? (beat ? `${who} cashed out on floor ${data.floorNumber}. That is ${Math.floor(data.floorNumber / 10)} laps of the house.` : `${who} climbed all ten floors and cashed out of the Ballers Club.`)
      : beat ? `${who} beat the house, kept climbing, and fell on ${data.floor}.` : `${who} fell on ${data.floor}.`, { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    const mins = Math.floor(data.time / 60), secs = Math.floor(data.time % 60);
    const lines = [
      `Highest floor .... ${data.floorNumber}`,
      `Kills ............ ${data.kills}`,
      `Chips in hand .... ${data.chips}`,
      `Jackpots hit ..... ${data.jackpots}`,
      `Gear spins ....... ${data.spins}  (features: ${data.features})`,
      `Blackjack hands .. ${data.hands}`,
      `Weapon ........... ${data.weapon}`,
      `Time ............. ${mins}:${String(secs).padStart(2, '0')}`,
    ];
    this.add.text(cx, 392, lines.join('\n'), { fontFamily: FONT, fontSize: '22px', color: '#c8b8e0', lineSpacing: 8 }).setOrigin(0.5);

    const btn = this.add.rectangle(cx, 590, 360, 70, 0x2b1d3a).setStrokeStyle(4, 0xffd23e).setInteractive({ useHandCursor: true });
    this.add.text(cx, 590, 'RUN AGAIN', { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(cx, 640, '(or press ENTER)', { fontFamily: FONT, fontSize: '14px', color: '#8878a0' }).setOrigin(0.5);
    const pick = this.add.text(cx, 676, 'pick a different character', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#2ee6d6' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    pick.on('pointerdown', () => { unlockAudio(); this.scene.start('Title'); });
    btn.on('pointerover', () => btn.setFillStyle(0x4a2f66));
    btn.on('pointerout', () => btn.setFillStyle(0x2b1d3a));
    const again = () => { unlockAudio(); this.scene.start('Game', { classId: data.classId }); };
    btn.on('pointerdown', again);
    this.input.keyboard?.once('keydown-ENTER', again);
  }
}
