import Phaser from 'phaser';
import { playSound, unlockAudio } from '../assets/loader';
import { FONT } from './ui';

export interface EndData {
  won: boolean;
  floor: string;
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
    const cx = 640;
    this.cameras.main.setBackgroundColor(data.won ? '#1a1206' : '#16060a');
    playSound(this, data.won ? 'win' : 'lose');
    const title = this.add.text(cx, 130, data.won ? 'YOU BEAT THE HOUSE!' : 'YOU BUSTED', {
      fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '96px', color: data.won ? '#ffd23e' : '#ff3b3b', stroke: '#0b0710', strokeThickness: 12,
    }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.06, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.text(cx, 215, data.won ? 'You climbed all ten floors and cashed out of the Ballers Club.' : `You fell on ${data.floor}.`, { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    const mins = Math.floor(data.time / 60), secs = Math.floor(data.time % 60);
    const lines = [
      `Kills ............ ${data.kills}`,
      `Chips in hand .... ${data.chips}`,
      `Jackpots hit ..... ${data.jackpots}`,
      `Gear spins ....... ${data.spins}  (features: ${data.features})`,
      `Blackjack hands .. ${data.hands}`,
      `Weapon ........... ${data.weapon}`,
      `Time ............. ${mins}:${String(secs).padStart(2, '0')}`,
    ];
    this.add.text(cx, 380, lines.join('\n'), { fontFamily: FONT, fontSize: '22px', color: '#c8b8e0', lineSpacing: 8 }).setOrigin(0.5);

    const btn = this.add.rectangle(cx, 580, 360, 76, 0x2b1d3a).setStrokeStyle(4, 0xffd23e).setInteractive({ useHandCursor: true });
    this.add.text(cx, 580, 'RUN AGAIN', { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(cx, 640, '(or press ENTER)', { fontFamily: FONT, fontSize: '16px', color: '#8878a0' }).setOrigin(0.5);
    btn.on('pointerover', () => btn.setFillStyle(0x4a2f66));
    btn.on('pointerout', () => btn.setFillStyle(0x2b1d3a));
    const again = () => { unlockAudio(); this.scene.start('Game'); };
    btn.on('pointerdown', again);
    this.input.keyboard?.once('keydown-ENTER', again);
  }
}
