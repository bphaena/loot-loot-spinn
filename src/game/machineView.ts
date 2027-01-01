// Full-screen slot machines. The rules (src/sim/machines.ts) decide the result the moment you pull;
// this file acts it out: spinning drums, tumbling food, a bouncing ball, a wheel, a vault... and the parties afterwards.

import Phaser from 'phaser';
import { assetImage, playSound } from '../assets/loader';
import { econ } from '../data/balance';
import { BELLS, BONUS, BUFFET, DOUBLE, GUNSMITH, MACHINES, PLINKO, POTS, SEVENS, VAULT, WHEEL, type MachineKind, type PotId } from '../data/machines';
import { RARITIES, rarityInk } from '../data/rarities';
import { CORE_PARTS, partPower, PARTS, PARTS_BY_KIND, PART_SLOTS, SLOT_NAMES, WEAPON_BASES } from '../data/weapons';
import { effectiveStats, gearName, gunPower, gunRarity } from '../sim/gear';
import { holdPrice, machinePrice } from '../sim/machines';
import type { Action, Gear, Machine, Part, Player, Prop, World } from '../sim/types';
import { DECK_Y, GLASS, paintMachine, paintWheel } from './machineArt';
import { drawDumpster, drawGetaway, drawRats, isLive, liveButton, type Stage } from './liveGamesView';
import { css, Ui } from './ui';

const W = 1280, H = 720, K = 1.5;
interface Bit { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: number; pic?: string; spin: number; rot: number; behind?: boolean }
interface Pop { x: number; y: number; text: string; size: number; color: string; t: number; max: number }

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const easeOut = (t: number, p = 3) => 1 - Math.pow(1 - clamp(t), p);
const bounce = (t: number) => { t = clamp(t); return t < 0.6 ? (t / 0.6) ** 2 : t < 0.85 ? 1 - 0.1 * (1 - ((t - 0.725) / 0.125) ** 2) : 1; };
const IDLE_GRID = ['cherry', 'seven', 'bell', 'clover', 'seven', 'bullet', 'shoe', 'seven', 'cherry'];
const LINE_INK = [0xffffff, 0x5af0ff, 0x9aff6a, 0xff8ad8, 0xffa02e];
const FOOD_INK: Record<string, number> = { shrimp: 0xff9a2e, steak: 0xff5a5a, cake: 0xff8ad8, egg: 0xffe14a, lobster: 0xff3b3b, pie: 0xe0a868, grape: 0xa35cff, dinner: 0x5af0ff };
const DELTA_INK = (d: number) => (d >= 5 ? 0xffd23e : d >= 3 ? 0xff5ad1 : d === 2 ? 0x5af0ff : d === 1 ? 0x35d455 : d === 0 ? 0x6a7a8a : 0xff3b3b);

export class MachineView {
  /** which prop is on screen, or null */
  propId: number | null = null;
  private kind: MachineKind = 'sevens';
  private back?: Phaser.GameObjects.Image;
  private front?: Phaser.GameObjects.Image;
  private wheelImg?: Phaser.GameObjects.Image;
  private under: Ui; private reel: Ui; private top: Ui; private fx: Ui; // layers, from the bottom up
  private bits: Bit[] = [];
  private pops: Pop[] = [];
  private lastStep = -1; private lastPhase = ''; private lastReels: string[] = []; private prevReels: string[] = [];
  private stops = 0; private lever = 0; private shake = 0; private openT = 0; private wheelRot = 0; private wheelTick = 0;
  private party = { t: 0, max: 1, good: 0, msg: '', won: 0 };
  private doom = 0; private roll = 0; private sad = 0; private restT = 0; private bonusT = 0; private potRoll: Record<string, number> = {};

  constructor(private scene: Phaser.Scene, depth: number) {
    this.under = new Ui(scene, depth + 1, 0); this.reel = new Ui(scene, depth + 3, 0); this.top = new Ui(scene, depth + 7, 0); this.fx = new Ui(scene, depth + 9, 0);
    this.depth = depth;
    this.stage = { under: this.under, reel: this.reel, top: this.top, fx: this.fx, snd: (n) => this.snd(n), shake: (n) => { this.shake = Math.max(this.shake, n); }, pop: (...a) => this.pop(...a), spark: (...a) => this.spark(...a), past: [] };
  }
  /** what the live games (liveGamesView.ts) may draw with */
  private stage: Stage;
  private depth: number;
  private w!: World; private p!: Player;

  get isOpen(): boolean { return this.propId !== null; }
  /** Still celebrating (prizes wait their turn). */
  get partying(): boolean { return this.party.t > 0 && this.party.good >= 1; }
  /** Holding the key down: spin again as soon as the last one has had its moment. */
  again(m: Machine, w: World, p: Player): Action | null {
    if (isLive(m.kind) || (m.phase !== 'idle' && m.phase !== 'result') || (this.partying && this.party.good >= 2) || this.bonusT > 0 || this.restT < 0.22 || p.picks.length) return null;
    if (m.free <= 0 && (p.chips < machinePrice(w, p, m) || (m.kind === 'bells' && m.wager !== 'chips'))) return null;
    return { type: 'm', op: 'spin', n: 1 };
  }
  /** The last bulb lit up. */
  bonusReady(): void { this.bonusT = 1.7; playSound(this.scene, 'winBig'); this.shake = 0.4; for (let i = 0; i < 70; i++) this.spark(640, 330, [0xffd23e, 0xfff2a0, 0xffffff][i % 3], 760); }
  hurry(): void { this.party.t = Math.min(this.party.t, 0.12); }

  open(prop: Prop): void {
    this.close();
    this.propId = prop.id; this.kind = prop.machine!.kind;
    const tex = (part: 'back' | 'front') => {
      const key = `machine_${part}`;
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
      this.scene.textures.addCanvas(key, paintMachine(this.kind, part, K))!.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return this.scene.add.image(0, 0, key).setOrigin(0).setScale(1 / K).setScrollFactor(0);
    };
    this.back = tex('back').setDepth(this.depth);
    this.front = tex('front').setDepth(this.depth + 6);
    if (this.kind === 'wheel') {
      const g = GLASS.wheel, el = document.createElement('canvas');
      el.width = el.height = g.r * 4;
      paintWheel(el.getContext('2d')!, g.r * 4, (n) => assetImage(this.scene, n));
      if (this.scene.textures.exists('machine_wheel')) this.scene.textures.remove('machine_wheel');
      this.scene.textures.addCanvas('machine_wheel', el)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.wheelImg = this.scene.add.image(g.x, g.y, 'machine_wheel').setScale(0.5).setScrollFactor(0).setDepth(this.depth + 5);
      this.wheelRot = prop.id;
    }
    this.stage.past = []; this.openT = 0; this.bits = []; this.pops = []; this.party.t = 0; this.doom = 0; this.roll = 0; this.lastPhase = prop.machine!.phase; this.lastStep = -1;
    this.prevReels = []; this.restT = 0; this.bonusT = 0; this.lastReels = prop.machine!.show?.kind === 'sevens' ? prop.machine!.show.grid : IDLE_GRID;
  }

  close(): void {
    if (this.propId === null) return;
    this.propId = null;
    this.back?.destroy(); this.front?.destroy(); this.wheelImg?.destroy(); this.wheelImg = undefined;
    for (const u of [this.under, this.reel, this.top, this.fx]) { u.begin(); u.end(); }
  }

  // ------------------------------------------------------------------ parties

  /** The rules say the spin is over. */
  finished(m: Machine): void {
    const good = m.good, quiet = m.kind === 'gunsmith' && good < 3;
    this.sad = 0;
    if (good >= 1 && !quiet) {
      const pot = /POT!/.test(m.msg), long = pot ? 3.4 : good >= 3 ? 2.6 : good === 2 ? 1.4 : 0.7;
      this.party = { t: long, max: long, good, msg: m.msg, won: m.won };
      playSound(this.scene, good >= 3 ? 'winHuge' : good === 2 ? 'winBig' : 'winSmall');
      this.shake = good >= 3 ? 0.8 : good === 2 ? 0.35 : 0.1;
      const n = good >= 3 ? 90 : good === 2 ? 40 : 14;
      for (let i = 0; i < n; i++) this.coin(640 + (Math.random() - 0.5) * 500, good >= 3 ? 420 : 380);
      if (good >= 2) for (let i = 0; i < 60; i++) this.spark(640, 340, [0xffd23e, 0xff5ad1, 0x5af0ff, 0xffffff][i % 4], 620);
    } else if (good < 0) { this.shake = 0.6; playSound(this.scene, 'doom'); }
    else if (!quiet) { this.sad = 0.8; playSound(this.scene, 'loseSad'); }
  }
  /** Something awful came out: hold the screen a moment longer. Returns how long. */
  bad(): number { this.doom = 1.25; return this.doom; }
  get dooming(): boolean { return this.doom > 0; }

  private coin(x: number, y: number): void {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5, s = 420 + Math.random() * 620;
    this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 1300, life: 2.2, max: 2.2, size: 2.4 + Math.random() * 2, color: 0xffffff, pic: Math.random() < 0.7 ? 'icon_coin' : 'chip_5', spin: (Math.random() - 0.5) * 14, rot: 0 });
  }
  private spark(x: number, y: number, color: number, speed: number, g = 300, life = 0.8): void {
    const a = Math.random() * 6.283, s = speed * (0.25 + Math.random() * 0.75);
    this.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g, life: life * (0.5 + Math.random() * 0.5), max: life, size: 3 + Math.random() * 5, color, spin: 0, rot: 0 });
  }
  private pop(x: number, y: number, text: string, size: number, color: string, max = 0.9): void { this.pops.push({ x, y, text, size, color, t: 0, max }); }
  private snd(name: string): void { playSound(this.scene, name); }

  // ------------------------------------------------------------------ every frame

  /** Draws the machine and returns what the player clicked. */
  update(time: number, dt: number, w: World, p: Player, prop: Prop, mouse: { mx: number; my: number; click: boolean }): Action[] {
    const m = prop.machine!, def = MACHINES[m.kind], out: Action[] = [];
    this.openT += dt; this.shake = Math.max(0, this.shake - dt); this.doom = Math.max(0, this.doom - dt); this.sad = Math.max(0, this.sad - dt);
    if (this.party.t > 0) this.party.t -= dt;
    this.w = w; this.p = p;
    const { under, reel, top, fx } = this;
    for (const u of [under, reel, top, fx]) { u.begin(); u.mouse(mouse); }
    // slides up from the floor when you walk up to it
    const slide = (1 - easeOut(this.openT / 0.22)) * 90, sx = this.shake > 0 ? (Math.random() - 0.5) * 18 * this.shake : 0, sy = this.shake > 0 ? (Math.random() - 0.5) * 18 * this.shake : 0;
    const zoomAlpha = easeOut(this.openT / 0.16);
    this.back!.setPosition(sx * 0.4, sy * 0.4).setAlpha(zoomAlpha); this.front!.setPosition(sx, sy + slide).setAlpha(zoomAlpha);

    const spinning = m.phase === 'spin', t = spinning ? m.busyMax - m.busy : m.busyMax;
    if (spinning && this.lastPhase !== 'spin') { this.stops = 0; this.lastStep = -1; this.lever = 1; this.prevReels = this.lastReels; this.party.t = 0; this.snd('lever'); if (m.paid > 0) this.pop(200, 640, `-${m.paid}`, 26, '#ff8a8a'); }
    if (m.show?.kind === 'sevens') this.lastReels = m.show.grid;
    this.restT = spinning || this.party.t > 0 && this.party.good >= 2 ? 0 : this.restT + dt; this.bonusT = Math.max(0, this.bonusT - dt);
    this.lastPhase = m.phase;
    this.lever = Math.max(0, this.lever - dt * 1.6);

    const act = (op: Extract<Action, { type: 'm' }>['op'], n?: number) => out.push({ type: 'm', op, n });
    switch (m.kind) {
      case 'sevens': this.sevens(time, m, t, spinning); break;
      case 'gunsmith': this.gunsmith(time, w, p, m, t, spinning, act); break;
      case 'buffet': this.buffet(time, dt, w, p, m, t, spinning); break;
      case 'bells': this.bells(time, dt, p, m, t, spinning, act); break;
      case 'plinko': this.plinko(time, p, m, t, spinning, act); break;
      case 'wheel': this.wheel(time, dt, m, t, spinning); break;
      case 'vault': this.vault(time, w, m, t, spinning); break;
      case 'dumpster': drawDumpster(this.stage, time, w, m, spinning, act); break;
      case 'getaway': drawGetaway(this.stage, time, dt, w, m, t, spinning); break;
      case 'rats': drawRats(this.stage, time, w, m, spinning, act); break;
    }
    if (m.kind === 'wheel') { top.loud(640, 40, def.name, 46, css(def.color)); top.rect(400, 72, 480, 3, def.color2); } else top.loud(640, 38, def.name, 44, css(def.color));
    if (m.golden && spinning || m.hot > 0) this.gilded(time);
    this.bonusBar(time, m); this.pots(time, dt, w, m);
    this.bulbs(time, spinning, m.kind, def.color, def.color2);
    this.deck(time, dt, w, p, m, spinning, act);
    if (m.show?.kind === 'double' && (spinning || this.party.t > 0 || m.phase === 'result')) this.card(time, m, t, spinning);
    this.particles(dt);
    this.celebrate(time);
    if (this.bonusT > 0) this.bonusBanner(time, m);
    if (this.sad > 0) this.front!.setTint(Phaser.Display.Color.GetColor(255 - this.sad * 110, 255 - this.sad * 110, 255 - this.sad * 80)); else this.front!.clearTint();
    if (this.doom > 0) {
      const k = 1 - this.doom / 1.25;
      fx.rect(0, 0, W, H, 0x8a0000, 0.35 + Math.abs(Math.sin(time / 45)) * 0.35);
      fx.loud(640 + (Math.random() - 0.5) * 20, 330 + (Math.random() - 0.5) * 20, m.msg, 110 + k * 70, '#ff2a1a'); this.shake = 0.7;
    }
    for (const u of [under, reel, top, fx]) u.end();
    return out;
  }

  private bulbs(time: number, spinning: boolean, kind: MachineKind, a: number, b: number): void {
    const g = this.top.g, hot = this.party.t > 0, n = 26, tick = Math.floor(time / (hot ? 55 : spinning ? 90 : 220));
    if (kind === 'wheel') {
      const q = GLASS.wheel;
      for (let i = 0; i < 32; i++) { const an = (i / 32) * 6.283, on = (i + tick) % 2 === 0; g.fillStyle(on ? 0xffffff : 0xb0700a, 1).fillCircle(q.x + Math.cos(an) * (q.r + 13), q.y + Math.sin(an) * (q.r + 13), on ? 6 : 4.5); }
      return;
    }
    for (let i = 0; i < n; i++) {
      const on = (i + tick) % 3 === 0, x = 346 + i * 23.5;
      for (const y of [10]) { if (on) g.fillStyle(a, 0.35).fillCircle(x, y, 9); g.fillStyle(on ? 0xffffff : b, on ? 1 : 0.55).fillCircle(x, y, on ? 5 : 3.5); }
    }
  }

  /** One bulb per spin you pay for. When they are all lit, the golden spins start. */
  private bonusBar(time: number, m: Machine): void {
    const b = BONUS[m.kind], u = this.top, x0 = 348, wide = 584, y = m.kind === 'wheel' ? 78 : 74, hot = m.hot > 0 || m.golden || m.heat >= b.need, left = b.need - m.heat;
    u.g.fillStyle(0x0a0610, 0.92).fillRoundedRect(x0 - 8, y - 12, wide + 16, 24, 12); u.g.lineStyle(2, hot || left === 1 ? 0xffd23e : 0x6a5a7a, 1).strokeRoundedRect(x0 - 8, y - 12, wide + 16, 24, 12);
    const say = hot ? `${b.name}!  ${b.what}` : left === 1 ? `NEXT SPIN LIGHTS IT UP:  ${b.name}` : `${b.name} in ${left}:  ${b.what}`;
    const bulbs = Math.min(230, b.need * 24), step = bulbs / b.need;
    for (let i = 0; i < b.need; i++) {
      const on = hot || i < m.heat, next = !hot && i === m.heat, cx = x0 + 10 + i * step, glow = on ? 0.4 + Math.sin(time / 120 + i) * 0.2 : next ? 0.15 + Math.sin(time / 160) * 0.15 : 0;
      if (glow > 0) u.g.fillStyle(0xffd23e, glow).fillCircle(cx, y, 11);
      u.g.fillStyle(on ? 0xffe88a : 0x3a2a4a, 1).fillCircle(cx, y, 7); if (on) u.g.fillStyle(0xffffff, 0.9).fillCircle(cx - 2, y - 2, 2.4);
    }
    u.text(x0 + bulbs + 8, y, say, say.length * 7.85 > wide - bulbs - 8 ? Math.floor((wide - bulbs - 8) / (say.length * 0.604)) : 13, hot ? (Math.floor(time / 160) % 2 ? '#ffffff' : '#ffd23e') : left <= 2 ? '#ffd23e' : '#d8c8f0', 0, 0.5);
  }

  /** The three pots, always climbing, always about to drop. */
  private pots(time: number, dt: number, w: World, m: Machine): void {
    const u = this.top, spot: Record<PotId, [number, number, number]> = { mini: [14, 8, 148], major: [172, 8, 160], grand: [950, 8, 316] };
    for (const id of Object.keys(POTS) as PotId[]) {
      const q = POTS[id], [x, y, bw] = spot[id], real = w.pots[id].v * econ(w.floorIndex), was = this.potRoll[id] ?? real, v = (this.potRoll[id] = Math.abs(real - was) < 1 ? real : was + (real - was) * Math.min(1, dt * 5));
      const k = clamp((w.pots[id].v - q.start) / (q.cap - q.start)), close = k > 0.6, big = id === 'grand', ink = css(q.color), dropping = m.pot === id;
      u.rect(x, y, bw, 76, 0x0a0610, 0.92); u.frame(x, y, bw, 76, q.color, close ? 3 + Math.sin(time / 110) : 2);
      if (close) u.glow(x + bw / 2, y + 38, 70 + bw * 0.2, q.color, 0.18 + Math.sin(time / 140) * 0.12);
      u.text(x + bw / 2, y + 12, q.name, big ? 16 : 13, ink, 0.5, 0.5);
      u.loud(x + bw / 2, y + 36, Math.floor(v).toLocaleString('en-US'), big ? 38 : 28, real > was + 1 || dropping ? '#ffffff' : ink);
      u.rect(x + 8, y + 55, bw - 16, 5, 0x2a1a3a); u.rect(x + 8, y + 55, (bw - 16) * k, 5, q.color);
      u.text(x + bw / 2, y + 67, `MUST DROP BY ${Math.round(q.cap * econ(w.floorIndex)).toLocaleString('en-US')}`, big ? 12 : 9, close ? '#ffffff' : '#a898c0', 0.5, 0.5);
    }
  }

  /** Golden spins: the whole machine turns to gold. */
  private gilded(time: number): void {
    const u = this.top;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + time / 1700; this.under.g.fillStyle(0xffd23e, 0.12).fillTriangle(640, 340, 640 + Math.cos(a) * 1100, 340 + Math.sin(a) * 1100, 640 + Math.cos(a + 0.2) * 1100, 340 + Math.sin(a + 0.2) * 1100); }
    u.frame(4, 4, W - 8, DECK_Y - 8, 0xffd23e, 6, 0.5 + Math.sin(time / 120) * 0.35);
    if (Math.random() < 0.3) this.spark(Math.random() * W, DECK_Y, 0xffd23e, 240, -160, 1.4);
  }
  private bonusBanner(time: number, m: Machine): void {
    const b = BONUS[m.kind], u = this.fx, k = 1 - this.bonusT / 1.7, pop = k < 0.12 ? 0.3 + (k / 0.12) * 0.9 : 1.2 - Math.min(0.2, (k - 0.12) * 2), a = Math.min(1, this.bonusT * 5);
    u.rect(0, 210, W, 236, 0x0a0610, 0.82 * a); u.rect(0, 210, W, 6, 0xffd23e, a); u.rect(0, 440, W, 6, 0xffd23e, a);
    u.loud(640, 302, b.name, 104, Math.floor(time / 90) % 2 ? '#ffffff' : '#ffd23e', 0.5, 0.5, a).setScale(pop);
    u.text(640, 398, b.what, 26, '#ffffff', 0.5, 0.5, a);
  }

  /** DOUBLE OR NOTHING: one big card, face down, then not. */
  private card(time: number, m: Machine, t: number, spinning: boolean): void {
    const s = m.show?.kind === 'double' ? m.show : null; if (!s) return;
    const u = this.fx, k = spinning ? clamp(t / (m.busyMax * 0.8)) : 1, wide = Math.abs(Math.cos(Math.min(1, k) * Math.PI * 3)), face = k > 0.84, cw = 190 * Math.max(0.05, wide), x = 640, y = 330;
    u.rect(0, 84, W, DECK_Y - 84, 0x05030a, 0.72); u.glow(x, y, 260, face ? (s.won ? 0xffd23e : 0x6a3a8a) : 0xffffff, 0.35);
    u.g.fillStyle(0x000000, 0.5).fillRoundedRect(x - cw / 2 + 8, y - 124, cw, 266, 12); u.g.fillStyle(face ? 0xfffaf0 : 0x8a1428, 1).fillRoundedRect(x - cw / 2, y - 133, cw, 266, 12); u.g.lineStyle(5, 0xffd23e, 1).strokeRoundedRect(x - cw / 2, y - 133, cw, 266, 12);
    if (wide > 0.5) { if (face) u.loud(x, y, s.card ? 'BLACK' : 'RED', 54, s.card ? '#15101c' : '#d81c34').setScale(wide, 1); else u.image(x, y, 'icon_coin', 6).setScale(6 * wide, 6); }
    u.text(x, y + 162, `you said ${s.pick ? 'BLACK' : 'RED'}, for ${(s.stake * 2).toLocaleString('en-US')}`, 20, '#ffffff', 0.5, 0.5);
    if (!spinning) u.loud(x, y - 172, s.won ? 'DOUBLED!' : 'NOTHING.', 60, s.won ? (Math.floor(time / 90) % 2 ? '#ffffff' : '#ffd23e') : '#a898c0');
  }

  /** The buttons along the bottom: money, bet, SPIN, and what this machine is all about. */
  private deck(time: number, dt: number, w: World, p: Player, m: Machine, spinning: boolean, act: (op: Extract<Action, { type: 'm' }>['op'], n?: number) => void): void {
    const u = this.top, def = MACHINES[m.kind], Y = DECK_Y;
    // chips roll up or down toward the real number
    if (!this.roll) this.roll = p.chips;
    const gap = p.chips - this.roll;
    this.roll = Math.abs(gap) < 1 ? p.chips : this.roll + gap * Math.min(1, dt * 7);
    const rising = gap > 3;
    u.rect(24, Y + 20, 236, 60, 0x0a0610, 0.9); u.frame(24, Y + 20, 236, 60, 0xffd23e, 3);
    u.image(56, Y + 50, 'chip_5', rising ? 4 + Math.sin(time / 40) * 0.5 : 4);
    u.loud(88, Y + 50, Math.round(this.roll).toLocaleString('en-US'), 36, rising ? '#9aff6a' : '#ffd23e', 0, 0.5);
    u.text(24, Y + 88, `${def.risk}`, 14, '#ffffff');

    // bet size
    const offer = m.phase === 'offer', busy = spinning || offer, free = m.free > 0, live = isLive(m.kind) ? liveButton(m, w) : null;
    if (def.bets.length > 1) {
      if (u.button(286, Y + 24, 46, 52, 'A −', !busy && m.bet > 0, def.color2, 14)) act('bet', -1);
      u.rect(336, Y + 24, 104, 52, 0x0a0610, 0.9);
      u.loud(388, Y + 42, ['SMALL', 'BIG', 'HUGE'][m.bet + (def.bets.length === 2 && m.bet ? 1 : 0)], 24, ['#ffffff', '#ffd23e', '#ff5ad1'][m.bet]);
      u.text(388, Y + 64, 'BET', 11, '#c8b8e0', 0.5, 0.5);
      if (u.button(444, Y + 24, 46, 52, 'D +', !busy && m.bet < def.bets.length - 1, def.color2, 14)) act('bet', 1);
      u.text(388, Y + 90, m.bet < def.bets.length - 1 ? 'bigger bet, better prizes' : 'top prizes', 11, '#f0e0ff', 0.5, 0.5);
    }

    // the big one
    const price = m.kind === 'bells' && m.wager === 'blood' ? Math.floor(p.hp * BELLS.bloodShare) : machinePrice(w, p, m);
    const can = !spinning && (free || (m.kind === 'bells' && m.wager !== 'chips' ? (m.wager === 'gun' ? !!p.stash : p.hp - price >= 5) : p.chips >= price));
    if (!offer) {
      const x = 512, y = Y + 14, bw = 256, bh = 76, over = u.over(x, y, bw, bh), pulse = can ? 0.5 + Math.sin(time / 170) * 0.5 : 0;
      const g = u.g;
      g.fillStyle(0x000000, 0.4).fillRoundedRect(x - 4, y + 6, bw + 8, bh + 4, 20);
      if (can) g.fillStyle(0xffffff, 0.18 + pulse * 0.25).fillRoundedRect(x - 7, y - 7, bw + 14, bh + 14, 24);
      if (live?.hot) g.fillStyle(0xffffff, 0.25 + Math.abs(Math.sin(time / 90)) * 0.5).fillRoundedRect(x - 9, y - 9, bw + 18, bh + 18, 26);
      g.fillStyle(live?.hot ? 0x1a7a34 : spinning ? 0x5a4a6a : can ? 0xc81020 : 0x4a3a44, 1).fillRoundedRect(x, y + 6, bw, bh, 18);
      g.fillStyle(live?.hot ? (over ? 0x6aff8a : 0x35d455) : spinning ? 0x7a6a8a : can ? (over ? 0xff6a5a : 0xff3b3b) : 0x6a5a64, 1).fillRoundedRect(x, y, bw, bh - 4, 18);
      g.fillStyle(0xffffff, can ? 0.28 : 0.1).fillRoundedRect(x + 10, y + 6, bw - 20, 18, 9);
      const label = live && (spinning || (!free && m.hot === 0)) ? live.label : spinning ? 'SKIP' : m.hot > 0 ? 'GOLDEN SPIN' : free ? 'FREE SPIN' : m.kind === 'plinko' ? 'DROP' : m.kind === 'vault' ? 'CRACK IT' : 'SPIN';
      u.loud(x + bw / 2, y + 27, label, 36, can || spinning ? '#ffffff' : '#b0a0aa');
      const cost = spinning && live ? live.sub : spinning ? 'press again to skip' : free ? `${m.free} on the house` : m.kind === 'bells' && m.wager === 'blood' ? `${price} of your health` : m.kind === 'bells' && m.wager === 'gun' ? 'your spare gun' : `${price} chips`;
      u.text(x + bw / 2, y + 56, spinning && live && !live.hot ? cost : `[F] ${cost}`, 14, can || spinning ? '#fff2c0' : '#ff8a8a', 0.5, 0.5);
      if (over && u.click) { if (spinning) act(live?.op ?? 'skip'); else act('spin'); }
      if (!spinning && !can && !free) u.text(640, Y + 103, m.kind === 'bells' && m.wager === 'gun' ? 'You need a second gun to bet' : `Not enough. Go and beat up some guests.`, 12, '#ffb0b0', 0.5, 0.5);
      else if (m.kind !== 'gunsmith' && !live) u.text(640, Y + 103, 'hold F to keep spinning', 12, '#f0e0ff', 0.5, 0.5, 0.8);
      // LUCKY 7s: hold the pair
      if (m.kind === 'sevens' && m.canHold && !spinning) {
        const cost = holdPrice(w, p, m), ok = p.chips >= cost;
        u.g.fillStyle(0xffd23e, 0.25 + Math.abs(Math.sin(time / 120)) * 0.4).fillRoundedRect(782, Y + 8, 216, 84, 20);
        if (u.button(788, Y + 14, 204, 72, '', ok, 0xffd23e)) act('hold');
        u.loud(890, Y + 38, 'HOLD TWO', 28, ok ? '#ffd23e' : '#8a7a8a'); u.text(890, Y + 66, `[H] respin reel ${m.holdReel + 1}: ${cost}`, 12, '#ffffff', 0.5, 0.5);
      }
      // DOUBLE OR NOTHING
      if (m.stake > 0 && !spinning) {
        u.text(890, Y + 12, `DOUBLE ${m.stake.toLocaleString('en-US')} OR NOTHING?`, 13, '#ffffff', 0.5, 0.5);
        for (let i = 0; i < 2; i++) {
          const x = 788 + i * 106, over2 = u.over(x, Y + 24, 98, 62);
          u.g.fillStyle(i ? 0x15101c : 0xb8101e, 1).fillRoundedRect(x, Y + 24, 98, 62, 12); u.g.lineStyle(over2 ? 5 : 3, 0xffd23e, 1).strokeRoundedRect(x, Y + 24, 98, 62, 12);
          u.loud(x + 49, Y + 46, i ? 'BLACK' : 'RED', 24, '#ffffff'); u.text(x + 49, Y + 72, i ? '[B]' : '[R]', 13, '#ffd23e', 0.5, 0.5);
          if (over2 && u.click) act('double', i);
        }
        u.text(890, Y + 98, m.doubled ? `doubled ${m.doubled} of ${DOUBLE.max}. Or just walk away.` : 'a fair card. Or just walk away.', 11, '#f0e0ff', 0.5, 0.5);
      }
    } else {
      const s = m.show;
      if (u.button(400, Y + 14, 156, 76, '[1] TAKE IT', true, 0x35d455, 18)) act('keep');
      if (u.button(566, Y + 14, 156, 76, '[2] LEAVE IT', true, 0xff8a5a, 18)) act('leave');
      if (u.button(732, Y + 14, 250, 76, `[3] SPIN AGAIN ${free ? 'free' : machinePrice(w, p, m)}`, free || p.chips >= machinePrice(w, p, m), 0xffd23e, 15)) act('spin');
      if (s) u.text(690, Y + 103, 'leaving it keeps the gun you walked in with', 12, '#f0e0ff', 0.5, 0.5, 0.8);
    }
    // leave + how it works
    if (u.button(1010, Y + 86, 246, 24, busy ? (live ? 'finish this round first' : 'the machine has your gun...') : '[E] walk away', !busy, 0x8a7aa0, 12) && !busy) this.leaving = true;
    let hy = Y + 12;
    for (const line of def.how) hy += u.wrap(1010, hy, 256, line, 10, '#ffffff') + 1;

    // the last thing that happened
    if (!spinning && m.msg && this.party.t <= 0 && this.doom <= 0 && m.kind !== 'gunsmith' && m.kind !== 'plinko') {
      const w2 = Math.max(260, m.msg.length * 11 + 40);
      u.rect(640 - w2 / 2, DECK_Y - 40, w2, 32, 0x0a0610, 0.85); u.frame(640 - w2 / 2, DECK_Y - 40, w2, 32, m.good > 0 ? 0x35d455 : m.good < 0 ? 0xff3b3b : 0x8a7aa0, 2);
      u.text(640, DECK_Y - 24, m.msg, 17, m.good > 0 ? '#9aff6a' : m.good < 0 ? '#ff8a8a' : '#ffffff', 0.5, 0.5);
    }
  }
  /** Set when the player clicked "walk away". */
  leaving = false;

  // ------------------------------------------------------------------ a spinning drum

  /** Draws one drum. T = when it stops, `final` = what it lands on. Returns true once stopped. */
  private drum(x: number, y: number, w: number, h: number, t: number, T: number, final: string | string[], pool: string[], seed: number, scale: number, rows = 3, before?: string[]): boolean {
    const cell = h / rows, dist = Math.round(10 + T * 13);
    const k = clamp(t / T);
    let pos = dist * (k >= 1 ? 1 : k < 0.12 ? (k * k * 3.4) : 1 - Math.pow(1 - k, 1.7) * (1 - 0.12 * 0.12 * 3.4) / Math.pow(0.88, 1.7));
    // a little bounce as it lands
    if (t >= T && t < T + 0.18) pos += Math.sin(((t - T) / 0.18) * Math.PI) * -0.12;
    const base = Math.floor(pos), frac = pos - base, blur = k < 0.75 && k > 0.05;
    for (let r = -1; r <= rows; r++) {
      const n = base + 1 - r + Math.floor(rows / 2); // which stop of the strip is in this row
      // the strip starts on what was showing before and ends on the result
      const at = Array.isArray(final) ? dist + 2 - n : 9, was = 2 - n;
      const sym = Array.isArray(final) ? (at >= 0 && at < 3 ? final[at] : before && was >= 0 && was < 3 ? before[was] : pool[Math.floor(hash(n * 3.7 + seed * 17.3) * pool.length)]) : n === dist + 1 ? final : pool[Math.floor(hash(n * 3.7 + seed * 17.3) * pool.length)];
      const cy = y + (r + 0.5 + frac) * cell;
      if (cy < y - cell * 0.6 || cy > y + h + cell * 0.6) continue;
      const near = 1 - Math.abs(cy - (y + h / 2)) / (h * 0.75);
      const im = this.reel.image(x + w / 2, cy, `icon_${sym}`, scale * (0.82 + near * 0.18)).setAlpha(blur ? 0.75 : 1);
      if (blur) im.setScale(im.scaleX * 0.96, im.scaleY * 1.16);
      // nothing shows outside the glass
      const hh = 8 * im.scaleY, a = Math.max(0, (y - 14 - (cy - hh)) / im.scaleY), b = Math.max(0, (cy + hh - (y + h + 14)) / im.scaleY);
      if (a + b > 0) im.setCrop(0, a, 16, Math.max(0, 16 - a - b));
    }
    return t >= T;
  }

  // ------------------------------------------------------------------ LUCKY 7s

  private sevens(time: number, m: Machine, t: number, spinning: boolean): void {
    const g = GLASS.sevens, u = this.top, show = m.show?.kind === 'sevens' ? m.show : null, grid = show?.grid ?? this.lastReels, cell = g.h / 3;
    const cx = (i: number) => g.x + i * (g.w + g.gap) + g.w / 2, cy = (r: number) => g.y + (r + 0.5) * cell, col = (q: string[], c: number) => q.slice(c * 3, c * 3 + 3);
    const same = (a: string, b: string) => a === b || a === 'wild' || b === 'wild';
    // lines that only need the last reel: they stay lit while it takes its time
    const held = show && show.held >= 0 ? show.held : -1, last = held >= 0 ? held : 2, others = [0, 1, 2].filter((c) => c !== last);
    const near = SEVENS.lines.map((rows, i) => ({ rows, i })).filter(({ rows }) => same(grid[others[0] * 3 + rows[others[0]]], grid[others[1] * 3 + rows[others[1]]]));
    let stopped = 0;
    for (let i = 0; i < 3; i++) {
      const stop = held >= 0 ? (i === held ? m.busyMax * 0.92 : 0.001) : m.busyMax * [0.3, 0.52, near.length ? 0.95 : 0.74][i];
      if (this.drum(g.x + i * (g.w + g.gap), g.y, g.w, g.h, show && spinning ? t : 99, stop, col(grid, i), SEVENS.symbols, i + m.spins * 5, 6.2, 3, col(this.prevReels.length ? this.prevReels : IDLE_GRID, i))) stopped++;
      if (held >= 0 && i !== held && spinning) { u.frame(g.x + i * (g.w + g.gap) + 3, g.y + 3, g.w - 6, g.h - 6, 0xffd23e, 5, 0.6 + Math.sin(time / 90) * 0.4); u.loud(cx(i), g.y + g.h - 20, 'HELD', 22, '#ffd23e'); }
      if (!spinning && m.canHold && i === m.holdReel) { u.frame(g.x + i * (g.w + g.gap) + 3, g.y + 3, g.w - 6, g.h - 6, 0xff5ad1, 5, 0.5 + Math.sin(time / 110) * 0.5); u.loud(cx(i), g.y + g.h - 20, 'AGAIN?', 22, '#ff8ad8'); }
    }
    const trace = (rows: number[], i: number, alpha: number, thick: number, only?: number[]) => {
      const pts = (only ?? [0, 1, 2]).map((c) => [cx(c), cy(rows[c])]);
      u.g.lineStyle(thick + 6, 0x12060c, alpha * 0.7); for (let k = 1; k < pts.length; k++) u.g.lineBetween(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
      u.g.lineStyle(thick, LINE_INK[i], alpha); for (let k = 1; k < pts.length; k++) u.g.lineBetween(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]);
    };
    if (spinning && show) {
      this.ticks(stopped);
      if (stopped === 2 && near.length) {
        for (const q of near) { trace(q.rows, q.i, 0.4 + Math.sin(time / 60 + q.i) * 0.3, 5, others); u.glow(cx(last), cy(q.rows[last]), 95 + Math.sin(time / 50) * 14, LINE_INK[q.i], 0.45); }
        u.frame(g.x + last * (g.w + g.gap), g.y, g.w, g.h, 0xffd23e, 6, 0.6 + Math.sin(time / 50) * 0.4);
        const best = near.some((q) => grid[others[0] * 3 + q.rows[others[0]]] === 'seven');
        u.loud(cx(last), g.y - 22, best ? 'COME ON, SEVEN!' : near.length > 1 ? `${near.length} WAYS TO WIN` : 'COME ON...', 24, best ? '#ff5a5a' : '#fff2a0');
      }
    }
    // the winning lines light up one after another
    const lines = !spinning && show ? show.lines : [];
    lines.forEach((l, k) => {
      const rows = SEVENS.lines[l.line], on = lines.length === 1 || Math.floor(time / 420) % lines.length === k;
      trace(rows, l.line, on ? 0.95 : 0.25, on ? 8 : 4);
      if (on) for (let c = 0; c < 3; c++) { const s = grid[c * 3 + rows[c]]; u.glow(cx(c), cy(rows[c]), 74 + Math.sin(time / 80 + c) * 10, LINE_INK[l.line], 0.6); u.image(cx(c), cy(rows[c]), `icon_${s}`, 6.6 + Math.sin(time / 90 + c) * 0.7, 0xffffff, Math.sin(time / 130 + c) * 0.08); }
    });
    // little numbers for the five lines
    [[1, 0], [0, 1], [2, 2]].forEach(([r, i]) => { for (const x of [g.x - 22, g.x + 3 * g.w + 2 * g.gap + 22]) { const hit = lines.some((l) => l.line === i); u.g.fillStyle(hit ? 0xffffff : LINE_INK[i], hit ? 1 : 0.85).fillCircle(x, cy(r), hit ? 12 : 9); } });
    // the paytable
    u.rect(24, 108, 268, 446, 0x1c0208, 0.88); u.frame(24, 108, 268, 446, 0xffd23e, 3);
    u.loud(158, 130, 'THREE ON A LINE', 24, '#ffd23e');
    const bet = machinePrice(this.w, this.p, { ...m, free: 0 }) * (m.hot > 0 || m.golden ? 2 : 1);
    SEVENS.wins.slice().reverse().forEach((s, i) => {
      const ry = 172 + i * 55, hit = lines.some((l) => l.sym === s.id), pays = { bell: SEVENS.bellPays, bullet: SEVENS.bulletPays, seven: SEVENS.sevenPays }[s.id as 'bell'];
      if (hit) u.rect(30, ry - 25, 256, 50, 0xffd23e, 0.35 + Math.sin(time / 70) * 0.2);
      u.image(62, ry, `icon_${s.id}`, 2.7);
      const label = s.id === 'bell' ? `${Math.round(bet * pays)} CHIPS` : s.id === 'bullet' ? `AMMO + ${Math.round(bet * pays)}` : s.id === 'seven' ? 'JACKPOT!' : s.label;
      u.text(98, ry - (s.id === 'seven' ? 8 : 0), label, 17, hit ? '#ffffff' : '#ffe8c0', 0, 0.5);
      if (s.id === 'seven') u.text(98, ry + 12, `${Math.round(bet * pays)} + charm + gun`, 12, '#ffd23e', 0, 0.5);
    });
    u.image(62, 172 + 6 * 55 - 6, 'icon_wild', 2.7, 0xffffff, Math.sin(time / 300) * 0.1); u.text(98, 172 + 6 * 55 - 6, 'IS ANYTHING', 17, '#9af0ff', 0, 0.5);
    // the lever
    const y = g.y + g.h / 2, lx = g.x + 3 * g.w + 2 * g.gap + 95, pull = this.lever > 0 ? Math.sin((1 - this.lever) * Math.PI) : 0, ly = y - 118 + pull * 176;
    u.g.lineStyle(15, 0x6a6a7c, 1).lineBetween(lx, y + 40, lx, ly); u.g.lineStyle(7, 0xf4f4ff, 1).lineBetween(lx - 2, y + 40, lx - 2, ly);
    u.g.fillStyle(0xa00a1c, 1).fillCircle(lx, ly, 25); u.g.fillStyle(0xff3b3b, 1).fillCircle(lx - 2, ly - 3, 21); u.g.fillStyle(0xffffff, 0.8).fillCircle(lx - 9, ly - 11, 6);
    const cold = m.dry >= SEVENS.maxDry;
    u.wrap(1112, 150, 150, cold ? 'THE NEXT SPIN CANNOT LOSE' : `Never more than ${SEVENS.maxDry} losses in a row.`, 14, cold ? '#9aff6a' : '#ffe8c0', 0);
    for (let i = 0; i < SEVENS.maxDry; i++) { u.g.fillStyle(i < m.dry ? 0xff3b3b : 0x3a0a14, 1).fillCircle(1122 + i * 28, 226, 10); }
  }

  private ticks(stopped: number): void {
    if (stopped > this.stops) { this.stops = stopped; this.snd('reelStop'); this.shake = Math.max(this.shake, 0.12); if (stopped === 2) this.snd('tension'); }
    else if (stopped < 3 && Math.random() < 0.35) this.snd('reelTick');
  }

  // ------------------------------------------------------------------ THE GUNSMITH

  private gunsmith(time: number, w: World, p: Player, m: Machine, t: number, spinning: boolean, act: (op: 'lock', n: number) => void): void {
    const u = this.top, g = GLASS.gunsmith, show = m.show?.kind === 'gunsmith' ? m.show : null, offer = m.phase === 'offer' && !!show;
    const gun = p.weapon, shown: (Part | null)[] = show && m.phase !== 'idle' ? show.parts : gun.parts;
    const maybe: Gear = offer ? { ...gun, parts: show!.parts, rarity: gunRarity(show!.parts) } : gun;
    // the gun on the bench
    const r = RARITIES[maybe.rarity], ink = rarityInk(maybe.rarity);
    u.glow(250, 156, 150 + Math.sin(time / 300) * 10, ink, r.glow ? 0.6 : 0.28);
    u.image(250, 158 + Math.sin(time / 500) * 4, `gun_${gun.baseId}${maybe.rarity === 8 ? '_chippy' : ''}`, 12, maybe.rarity === 8 ? 0xffffff : maybe.rarity === 7 ? 0x4a3a6a : r.color, spinning ? Math.sin(time / 30) * 0.04 : 0);
    u.loud(470, 118, gearName(maybe), 34, css(ink), 0, 0.5);
    u.wrap(470, 142, 330, WEAPON_BASES[gun.baseId].blurb, 13, '#d8e8f8');
    // one number that sums it all up
    const a = gunPower(gun), b = gunPower(maybe), up = offer ? b - a : 0;
    u.rect(838, 96, 418, 118, 0x08101a, 0.88); u.frame(838, 96, 418, 118, offer ? (up >= 0 ? 0x35d455 : 0xff5a5a) : 0x6ac8ff, 3);
    u.text(854, 106, 'GUN POWER', 13, '#a8c8e8');
    u.loud(854, 148, `${Math.round(a)}`, 44, '#ffffff', 0, 0.5);
    if (offer) { u.loud(960, 148, '►', 28, '#ffffff'); u.loud(986, 148, `${Math.round(b)}`, 52, up >= 0 ? '#9aff6a' : '#ff7a7a', 0, 0.5); u.text(1120, 150, `${up >= 0 ? '+' : ''}${Math.round((up / Math.max(1, a)) * 100)}%`, 24, up >= 0 ? '#9aff6a' : '#ff7a7a', 0, 0.5); }
    const s0 = effectiveStats(gun), s1 = effectiveStats(maybe);
    const line = [['DMG', s0.damage * s0.pellets, s1.damage * s1.pellets, 0], ['RATE', s0.fireRate, s1.fireRate, 1], ['MAG', s0.magSize, s1.magSize, 0], ['RELOAD', s0.reloadTime, s1.reloadTime, 1]] as [string, number, number, number][];
    line.forEach(([n, x, y, d], i) => { const better = n === 'RELOAD' ? y < x - 0.01 : y > x + 0.01, same = Math.abs(y - x) < 0.01; u.text(854 + i * 100, 184, `${n} ${y.toFixed(d)}`, 12, !offer || same ? '#c8d8e8' : better ? '#9aff6a' : '#ff8a8a'); });

    // one card per part
    const n = shown.length, room = CORE_PARTS + 2, x0 = 640 - (room * g.w + (room - 1) * g.gap) / 2;
    let stopped = 0;
    for (let i = 0; i < room; i++) {
      const x = x0 + i * (g.w + g.gap), y = g.y, have = i < n, locked = have && gun.locks[i];
      if (!have) {
        u.rect(x, y, g.w, g.h, 0x0a121c, 0.5); u.frame(x, y, g.w, g.h, 0x3a4a5a, 2, 0.6);
        u.image(x + g.w / 2, y + 110, 'icon_lockon', 3, 0x5a6a7a); u.text(x + g.w / 2, y + 160, 'EXTRA SLOT', 14, '#7a8a9a', 0.5, 0.5); u.wrap(x + g.w / 2, y + 178, g.w - 20, 'opened by a FEATURE', 12, '#7a8a9a', 0.5);
        continue;
      }
      const T = GUNSMITH.spinTime * (0.3 + (0.62 * (i + 1)) / n), done = !spinning || locked || t >= T || m.phase === 'idle';
      if (done) stopped++;
      const part = shown[i], old = show?.before[i] ?? null;
      const kindPool = PARTS_BY_KIND[PART_SLOTS[i]];
      const spinPart = kindPool[Math.floor(time / 55 + i * 3) % kindPool.length];
      const d = done && part ? PARTS[part.id] : spinPart, pr = done && part ? part.rarity : Math.floor(time / 80 + i) % 6, col = rarityInk(pr);
      const hot = u.over(x, y, g.w, g.h + 34) && !spinning && !offer;
      u.rect(x, y, g.w, g.h, 0x0c141e, 0.95); u.rect(x, y, g.w, 26, col, done ? 0.9 : 0.4);
      u.frame(x, y, g.w, g.h, locked ? 0xffd23e : done ? col : 0x6ac8ff, locked || hot ? 5 : 3);
      u.text(x + g.w / 2, y + 13, SLOT_NAMES[i], 14, '#ffffff', 0.5, 0.5);
      if (done && pr >= 3) u.glow(x + g.w / 2, y + 84, 62, col, 0.5 + Math.sin(time / 200 + i) * 0.15);
      u.image(x + g.w / 2, y + 84 + (done ? 0 : ((time / 2 + i * 40) % 60) - 30), `icon_${d.icon}`, done ? 5 : 4.6).setAlpha(done ? 1 : 0.65);
      if (done && part) {
        u.text(x + g.w / 2, y + 142, d.name, d.name.length > 16 ? 12 : 14, '#ffffff', 0.5, 0.5);
        u.text(x + g.w / 2, y + 160, RARITIES[pr].name.toUpperCase(), 12, css(col), 0.5, 0.5);
        u.wrap(x + g.w / 2, y + 174, g.w - 14, d.desc(partPower(pr)), 11.5, '#d8e8f8', 0.5);
        if (offer && !locked) {
          const diff = old ? part.rarity - old.rarity : 9;
          u.text(x + g.w / 2, y + g.h - 32, !old ? 'NEW SLOT!' : diff > 0 ? `▲ UP ${diff}` : diff < 0 ? `▼ DOWN ${-diff}` : '= same rarity', 14, !old || diff > 0 ? '#9aff6a' : diff < 0 ? '#ff7a7a' : '#a8b8c8', 0.5, 0.5);
          if (old) u.text(x + g.w / 2, y + g.h - 14, `was ${PARTS[old.id].name}`, 10, '#8a9aaa', 0.5, 0.5);
        }
      }
      if (!offer && !spinning) {
        if (locked) u.g.fillStyle(0xffd23e, 0.9).fillRect(x, y + g.h, g.w, 32); else u.g.fillStyle(hot ? 0x3a5a7a : 0x1c2c3c, 1).fillRect(x, y + g.h, g.w, 32);
        u.image(x + 26, y + g.h + 16, locked ? 'icon_lockon' : 'icon_lockoff', 1.4);
        u.text(x + g.w / 2 + 10, y + g.h + 16, `[${i + 1}] ${locked ? 'LOCKED' : 'lock'}`, 13, locked ? '#ffffff' : '#a8c8e8', 0.5, 0.5);
        if (hot && u.click) act('lock', i);
      }
    }
    if (spinning) {
      if (stopped > this.stops) { this.stops = stopped; this.snd('reelStop'); this.shake = Math.max(this.shake, 0.1); const i = stopped - 1; for (let k = 0; k < 12; k++) this.spark(x0 + i * (g.w + g.gap) + g.w / 2, g.y + 84, 0xffb03a, 380, 700, 0.6); }
      else if (Math.random() < 0.3) this.snd('reelTick');
      if (show?.feature && t > GUNSMITH.spinTime) {
        const k = (t - GUNSMITH.spinTime) / 1.4;
        if (this.lastStep !== 99) { this.lastStep = 99; this.snd('feature'); this.shake = 1; for (let i = 0; i < 90; i++) this.spark(640, 380, [0x5af0ff, 0xffd23e, 0xff5ad1][i % 3], 900, 200, 1.2); }
        this.fx.rect(0, 0, W, H, 0x5af0ff, Math.max(0, 0.5 - k)); this.fx.loud(640, 350, 'F E A T U R E !', 90 + Math.sin(k * 14) * 10, ['#ffffff', '#5af0ff', '#ffd23e'][Math.floor(time / 70) % 3]);
      }
    }
  }

  // ------------------------------------------------------------------ BUFFET BONANZA

  private buffet(time: number, _dt: number, w: World, p: Player, m: Machine, t: number, spinning: boolean): void {
    const G = GLASS.buffet, u = this.reel, top = this.top, show = m.show?.kind === 'buffet' ? m.show : null, rows = BUFFET.rows;
    const full = MACHINES.buffet.bets[m.bet] * econ(w.floorIndex), bet = m.paid > 0 ? Math.min(m.paid, full) : full;
    const at = (i: number): [number, number] => [G.x + (Math.floor(i / rows) + 0.5) * G.cw, G.y + ((i % rows) + 0.5) * G.ch];
    let won = 0, chain = 0, mult = 1, bells = 0, freeSpin = false, freeNo = 0;
    if (!show) for (let i = 0; i < 30; i++) { const [x, y] = at(i); u.image(x, y + Math.sin(time / 400 + i) * 3, `icon_${BUFFET.foods[Math.floor(hash(i + 3) * 7)]}`, 4.2); }
    else {
      let si = 0;
      while (si < show.spins.length - 1 && t >= show.spins[si + 1].at) si++;
      for (let k = 0; k < si; k++) for (const s of show.spins[k].steps) won += s.pay;
      const s = show.spins[si], local = t - s.at;
      freeSpin = s.free; freeNo = show.spins.slice(0, si + 1).filter((q) => q.free).length;
      const stepNo = Math.floor((local - BUFFET.firstTime) / BUFFET.stepTime), done = Math.min(s.steps.length, Math.max(0, stepNo));
      for (let k = 0; k < done; k++) won += s.steps[k].pay;
      const before = done === 0 ? s.grid.flat() : s.steps[done - 1].next;
      const cur = stepNo >= 0 && stepNo < s.steps.length ? s.steps[stepNo] : null, ph = cur ? (local - BUFFET.firstTime - stepNo * BUFFET.stepTime) / BUFFET.stepTime : 0;
      chain = done; mult = cur ? cur.mult : (s.free ? 2 : 1) + done; bells = s.bells;
      const key = si * 100 + (cur ? stepNo + 1 : 0);
      if (key !== this.lastStep && spinning) {
        this.lastStep = key;
        if (!cur && done === 0) { this.snd('ballDrop'); if (s.free && si > 0) this.pop(640, 300, si === 1 || !show.spins[si - 1].free ? 'FREE SPINS! x2' : `FREE SPIN ${freeNo}`, 60, '#5af0ff', 0.7); }
        if (cur) {
          this.snd('chomp'); this.shake = 0.08 + stepNo * 0.09;
          for (const i of cur.win) { const [x, y] = at(i); for (let k = 0; k < 3; k++) this.spark(x, y, FOOD_INK[before[i]], 330, 700, 0.6); }
          const [x, y] = at(cur.win[Math.floor(cur.win.length / 2)]);
          this.pop(clamp(x, 480, 800), y, `+${Math.round(cur.pay * bet)}`, 38 + stepNo * 7, ['#ffffff', '#ffe14a', '#ff9a2e', '#ff5ad1', '#5af0ff'][Math.min(4, stepNo)]);
          if (stepNo >= 1) this.pop(640, 176, `CHAIN ${stepNo + 1}!`, 40 + stepNo * 8, '#ffe14a', 0.8);
          if (stepNo + 1 === BUFFET.charmAt) this.pop(640, 380, 'CHARM!', 84, '#9aff6a', 1);
          if (stepNo + 1 === BUFFET.gunAt) this.pop(640, 380, 'GUN!', 96, '#5af0ff', 1);
        }
      }
      for (let i = 0; i < 30; i++) {
        const [x, y] = at(i), col = Math.floor(i / rows), row = i % rows;
        if (cur && ph >= 0.42) {
          // what is left falls, and more arrives from above
          const next = cur.next, inCol = cur.win.filter((q) => Math.floor(q / rows) === col).map((q) => q % rows), gone = inCol.length;
          let from: number;
          if (row < gone) from = row - gone - 0.6; else { const kept = [0, 1, 2, 3, 4].filter((q) => !inCol.includes(q)); from = kept[row - gone]; }
          const k = bounce((ph - 0.42) / 0.5), yy = y + (from - row) * G.ch * (1 - k);
          if (yy > G.y - 20) u.image(x, yy, `icon_${next[i]}`, 4.2);
        } else if (cur && cur.win.includes(i)) {
          const k = ph / 0.42;
          u.glow(x, y, 52, FOOD_INK[before[i]], 0.8 - k * 0.5);
          u.image(x, y, `icon_${before[i]}`, k < 0.55 ? 4.2 + Math.sin(k * 20) * 0.5 : 4.4 * (1 - (k - 0.55) / 0.45), 0xffffff, k < 0.55 ? Math.sin(k * 30) * 0.12 : k * 3);
        } else {
          let yy = y;
          if (done === 0 && !cur && spinning) { const k = bounce((local - col * 0.05) / (BUFFET.firstTime * 0.62)); yy = y - (1 - k) * (G.rows + 1 - row) * G.ch; if (yy < G.y - 20) continue; }
          const isBell = before[i] === 'dinner';
          if (isBell && s.bells >= 2) u.glow(x, yy, 46, 0x5af0ff, 0.4 + Math.sin(time / 100) * 0.3);
          u.image(x, yy, `icon_${before[i]}`, 4.2, cur ? 0x9a9a9a : 0xffffff, isBell ? Math.sin(time / 80) * 0.14 : 0);
        }
      }
    }
    // paytable
    top.rect(24, 100, 318, 470, 0x2a0e06, 0.88); top.frame(24, 100, 318, 470, 0xffd23e, 3);
    top.text(40, 110, '8+ ANYWHERE', 14, '#ffe14a'); top.text(170, 110, '8     10    12+', 13, '#ffe8c0');
    BUFFET.foods.slice().sort((a, b) => BUFFET.pays[b][2] - BUFFET.pays[a][2]).forEach((f, i) => {
      const y = 156 + i * 52, on = show && spinning && this.lastStep % 100 > 0 && show.spins[Math.floor(this.lastStep / 100)]?.steps[(this.lastStep % 100) - 1]?.foods.includes(f);
      if (on) top.rect(30, y - 24, 306, 48, FOOD_INK[f], 0.4);
      top.image(62, y, `icon_${f}`, 2.6);
      BUFFET.pays[f].forEach((q, k) => top.text(158 + k * 62, y, `${Math.round(q * full)}`, 15, k === 2 ? '#ffd23e' : '#ffffff', 0, 0.5));
    });
    top.image(62, 530, 'icon_dinner', 2.6); top.text(100, 530, `${BUFFET.bellsForFree} anywhere: ${BUFFET.freeSpins} FREE SPINS`, 12, '#5af0ff', 0, 0.5);
    // the chain ladder
    top.rect(938, 100, 318, 470, 0x2a0e06, 0.88); top.frame(938, 100, 318, 470, 0x9aff6a, 3);
    top.text(1097, 116, freeSpin ? `FREE SPIN ${freeNo} (starts at x2)` : 'CHAIN MULTIPLIER', 14, freeSpin ? '#5af0ff' : '#9aff6a', 0.5, 0.5);
    for (let i = 1; i <= 7; i++) {
      const y = 480 - (i - 1) * 49, on = chain >= i;
      top.rect(956, y - 19, 282, 40, on ? [0x5a8a2a, 0x8aa82a, 0xc8a82a, 0xd86a1e, 0xd8304a, 0xb030c8, 0x3a6ae8][i - 1] : 0x1a0a06, on ? 0.95 : 0.8);
      top.loud(990, y, `x${i}`, 26, on ? '#ffffff' : '#8a6a5a');
      if (i === BUFFET.charmAt || i === BUFFET.gunAt) { top.image(1050, y, i === BUFFET.charmAt ? 'icon_clover' : 'icon_gun', 2); top.text(1076, y, i === BUFFET.charmAt ? 'WIN A CHARM' : 'WIN A GUN', 15, on ? '#ffffff' : '#c8a08a', 0, 0.5); }
    }
    top.text(960, 526, 'THIS SPIN', 13, '#ffe8c0'); top.loud(1238, 536, `${Math.round(won * bet)}`, 38, won > 0 ? '#ffe14a' : '#8a6a5a', 1, 0.5);
    if (show && bells >= 2 && spinning) top.text(640, G.y + rows * G.ch - 2, `${bells} bells${bells >= BUFFET.bellsForFree ? ': FREE SPINS!' : ''}`, 14, '#5af0ff', 0.5, 0);
    void p; void mult;
  }

  // ------------------------------------------------------------------ HELL'S BELLS

  private bells(time: number, dt: number, p: Player, m: Machine, t: number, spinning: boolean, act: (op: 'wager', n: number) => void): void {
    const g = GLASS.bells, u = this.top, show = m.show?.kind === 'bells' ? m.show : null, reels = show?.reels ?? ['six', 'horns', 'six'], pool = ['horns', 'halo', 'soul', 'fire', 'six'];
    let stopped = 0;
    const scary = reels[0] === reels[1];
    for (let i = 0; i < 3; i++) if (this.drum(g.x + i * (g.w + g.gap), g.y, g.w, g.h, show ? t : 99, m.busyMax * [0.3, 0.52, scary ? 0.96 : 0.74][i], reels[i], pool, i * 3 + m.spins, 7, 1)) stopped++;
    if (spinning) { this.ticks(stopped); if (scary && stopped === 2) { this.shake = Math.max(this.shake, 0.25); this.top.rect(0, 0, W, DECK_Y, 0xff0000, 0.06 + Math.sin(time / 40) * 0.05); } }
    // eyes that follow the mouse, and go white-hot while it spins
    for (const s of [-1, 1]) {
      const ex = 640 + s * 122, ey = 218, a = Math.atan2(u.my - ey, u.mx - ex), hot = spinning || m.good > 1;
      u.g.fillStyle(0xff7a1a, 1).fillEllipse(ex, ey, 104, 54); u.g.fillStyle(0xffd23e, 1).fillEllipse(ex, ey, 84, 40);
      const px = ex + Math.cos(a) * 20, py = ey + Math.sin(a) * 9;
      u.g.fillStyle(hot ? 0xffffff : 0x180000, 1).fillEllipse(px, py, 13, 38); if (hot) u.glow(px, py, 60, 0xff3b1a, 0.7);
      // eyelids: he blinks
      if (Math.sin(time / 900) > 0.985) u.g.fillStyle(0x7a0610, 1).fillEllipse(ex, ey, 108, 58);
    }
    // embers
    if (Math.random() < dt * (spinning ? 90 : 26)) this.bits.push({ x: Math.random() * W, y: DECK_Y, vx: (Math.random() - 0.5) * 60, vy: -120 - Math.random() * 240, g: -40, life: 2.2, max: 2.2, size: 2 + Math.random() * 5, color: Math.random() < 0.5 ? 0xff7a1a : 0xffd23e, spin: 0, rot: 0, behind: true });
    for (let i = 0; i < 40; i++) { const x = i * 33, h = 30 + Math.sin(time / 130 + i * 2.3) * 16 + (spinning ? 40 : 0) + hash(i) * 34; u.g.fillStyle(0xff4a10, 0.5).fillTriangle(x - 24, DECK_Y, x + 24, DECK_Y, x + Math.sin(time / 200 + i) * 12, DECK_Y - h); u.g.fillStyle(0xffb02e, 0.6).fillTriangle(x - 12, DECK_Y, x + 12, DECK_Y, x + Math.sin(time / 170 + i) * 8, DECK_Y - h * 0.55); }
    // what the symbols mean
    u.rect(20, 100, 268, 440, 0x100204, 0.88); u.frame(20, 100, 268, 440, 0xff6a2e, 3); u.loud(154, 124, 'THE FINE PRINT', 24, '#ff9a5a');
    ([['halo', 'A GUN YOU SHOULD NOT HAVE YET'], ['horns', 'CURSED CHARM: huge power, huge catch'], ['soul', '+15 max health, full heal'], ['fire', 'AMBUSH (they carry fat stacks)'], ['six', '6 6 6: DO NOT']] as [string, string][]).forEach(([s, what], i) => {
      const y = 180 + i * 74, hit = !spinning && show?.outcome === s;
      if (hit) u.rect(26, y - 34, 256, 68, 0xff6a2e, 0.4);
      u.image(58, y, `icon_${s}`, 2.8); u.wrap(92, y - 18, 190, what, 13, s === 'six' ? '#ff5a4a' : '#ffe8d0');
    });
    // the wager
    u.loud(1126, 124, 'WHAT WILL YOU BET?', 24, '#ff9a5a');
    ([['chips', 'CHIPS', 'boring, safe', true], ['blood', 'BLOOD', `35% of your health (${Math.ceil(p.hp)})`, true], ['gun', 'YOUR SPARE GUN', p.stash ? `${gearName(p.stash)}. Better gun, better odds` : 'you only have one gun', !!p.stash]] as ['chips' | 'blood' | 'gun', string, string, boolean][]).forEach(([id, name, what, ok], i) => {
      const y = 152 + i * 116, on = m.wager === id, hot = u.over(996, y, 260, 104);
      u.rect(996, y, 260, 104, on ? 0x7a0a10 : hot ? 0x3a0a0c : 0x140406, 0.94); u.frame(996, y, 260, 104, on ? 0xffd23e : 0x7a2a1a, on ? 5 : 2);
      u.image(1036, y + 52, id === 'chips' ? 'icon_chip' : id === 'blood' ? 'icon_blood' : p.stash ? `gun_${p.stash.baseId}` : 'icon_gun', id === 'gun' ? 3 : 3.4, ok ? 0xffffff : 0x555555);
      u.loud(1072, y + 26, `[${i + 1}] ${name}`, id === 'gun' ? 21 : 26, ok ? '#ffffff' : '#7a6a6a', 0, 0.5); u.wrap(1072, y + 46, 176, what, 12, '#ffc8a8');
      if (hot && u.click && !spinning && ok) act('wager', i);
    });
  }

  // ------------------------------------------------------------------ CHIP DROP

  private plinko(time: number, p: Player, m: Machine, t: number, spinning: boolean, act: (op: 'sel' | 'risk', n: number) => void): void {
    const g = GLASS.plinko, u = this.top, show = m.show?.kind === 'plinko' ? m.show : null, risk = PLINKO.risks[spinning && show ? show.risk : m.risk];
    const slotY = g.top + PLINKO.rows * g.row - 12;
    const landed = show && !spinning && m.phase === 'result' ? show.slot : -1;
    risk.slots.forEach((d, i) => {
      const x = g.x + i * g.slot, hit = landed === i, c = DELTA_INK(d);
      u.rect(x + 3, slotY, g.slot - 6, 72, c, hit ? 1 : 0.55); u.frame(x + 3, slotY, g.slot - 6, 72, hit ? 0xffffff : c, hit ? 5 : 2);
      u.loud(x + g.slot / 2, slotY + 32, d > 0 ? `+${d}` : `${d}`, 30, '#ffffff'); u.text(x + g.slot / 2, slotY + 58, d > 0 ? 'UP' : d < 0 ? 'DOWN' : 'zip', 10, '#ffffff', 0.5, 0.5);
      if (hit) u.glow(x + g.slot / 2, slotY + 30, 80, c, 0.7);
    });
    // the ball
    const drop = 0.35, per = (PLINKO.dropTime - drop - 0.3) / PLINKO.rows;
    let bx = 640, by = g.top - 34 + Math.sin(time / 200) * 3;
    if (show && (spinning || m.phase === 'result')) {
      const row = Math.floor((t - drop) / per);
      if (t < drop) by = g.top - 34 + ((t / drop) ** 2) * 24;
      else {
        const k = Math.min(PLINKO.rows, row), f = row >= PLINKO.rows ? 1 : (t - drop) / per - row;
        let x = 640; for (let i = 0; i < k; i++) x += (show.path[i] ? 1 : -1) * g.slot / 2;
        const dir = k < PLINKO.rows ? (show.path[k] ? 1 : -1) : 0;
        bx = x + dir * (g.slot / 2) * f;
        by = g.top - 11 + k * g.row + (k < PLINKO.rows ? -Math.sin(f * Math.PI * 0.72) * 17 + f * f * (g.row + 11) : 0);
        if (k >= PLINKO.rows) by = slotY + 14 + bounce((t - drop - PLINKO.rows * per) / 0.28) * 24;
        if (spinning && k !== this.lastStep) { this.lastStep = k; this.snd(k >= PLINKO.rows ? 'reelStop' : 'peg'); for (let i = 0; i < 5; i++) this.spark(bx, by + 6, 0xffb0f0, 160, 200, 0.4); }
      }
    }
    u.glow(bx, by, 38, 0xffd23e, 0.6); u.image(bx, by, 'chip_5', 4, 0xffffff, spinning ? time / 90 : 0);
    // which part
    u.loud(150, 118, 'WHICH PART?', 26, '#5af0ff');
    p.weapon.parts.forEach((q, i) => {
      if (!q) return;
      const y = 138 + i * 74, on = m.sel === i, d = PARTS[q.id], hot = u.over(16, y, 268, 68), col = rarityInk(q.rarity);
      u.rect(16, y, 268, 68, on ? 0x0a4a5a : hot ? 0x1a2a4a : 0x0a0e20, 0.93); u.frame(16, y, 268, 68, on ? 0xffd23e : col, on ? 5 : 2);
      u.image(50, y + 34, `icon_${d.icon}`, 3); u.text(84, y + 10, `[${i + 1}] ${d.name}`, 14, '#ffffff'); u.text(84, y + 29, RARITIES[q.rarity].name, 13, css(col)); u.text(84, y + 47, SLOT_NAMES[i].toLowerCase(), 11, '#a8b8d8');
      if (hot && u.click && !spinning) act('sel', i);
    });
    // how brave
    u.loud(1130, 118, 'HOW BRAVE?', 26, '#ff5ad1');
    PLINKO.risks.forEach((r, i) => {
      const y = 138 + i * 100, on = m.risk === i, hot = u.over(996, y, 268, 92);
      u.rect(996, y, 268, 92, on ? 0x5a0a4a : hot ? 0x3a1a4a : 0x140a24, 0.93); u.frame(996, y, 268, 92, on ? 0xffd23e : 0x8a3a8a, on ? 5 : 2);
      u.loud(1130, y + 26, r.name, 28, ['#9aff6a', '#ffd23e', '#ff5a5a'][i]);
      u.text(1130, y + 54, ['never goes down', 'one bad slot, big edges', 'glory or tears'][i], 13, '#ffffff', 0.5, 0.5);
      const w2 = 20; r.slots.forEach((d, k) => u.rect(1130 - 11 * w2 / 2 + k * w2 + 1, y + 70, w2 - 2, 10, DELTA_INK(d)));
      if (hot && u.click && !spinning) act('risk', i);
    });
    u.text(1130, 448, '[A] / [D] to change', 12, '#c8b8e0', 0.5, 0.5);
    if (landed >= 0 && show) {
      const d = PARTS[show.after.id], col = rarityInk(show.after.rarity);
      u.rect(996, 468, 268, 104, 0x0a0e20, 0.95); u.frame(996, 468, 268, 104, col, 4); u.image(1036, 520, `icon_${d.icon}`, 3.6);
      u.text(1076, 482, d.name, 14, '#ffffff'); u.text(1076, 502, `${RARITIES[show.before.rarity].name} ►`, 13, css(rarityInk(show.before.rarity))); u.text(1076, 520, RARITIES[show.after.rarity].name.toUpperCase(), 17, css(col));
      u.wrap(1076, 542, 184, d.desc(partPower(show.after.rarity)), 10.5, '#d8e8f8');
    }
  }

  // ------------------------------------------------------------------ WHEEL OF MISFORTUNE

  private wheel(time: number, dt: number, m: Machine, t: number, spinning: boolean): void {
    const g = GLASS.wheel, u = this.top, show = m.show?.kind === 'wheel' ? m.show : null, n = WHEEL.slices.length, step = (Math.PI * 2) / n;
    if (show && (spinning || m.phase === 'result')) {
      const goal = -(show.slice + 0.5) * step + (hash(m.spins * 7.7) - 0.5) * step * 0.7, turns = 7, k = clamp(t / (WHEEL.spinTime - 0.35));
      this.wheelRot = goal + (1 - easeOut(k, 3.4)) * -turns * Math.PI * 2;
    } else this.wheelRot += dt * 0.12;
    this.wheelImg!.setRotation(this.wheelRot).setPosition(g.x, g.y);
    const edge = Math.floor(this.wheelRot / step);
    if (edge !== this.lastStep) { if (spinning) this.snd('wheelTick'); this.lastStep = edge; this.wheelTick = 1; }
    this.wheelTick = Math.max(0, this.wheelTick - dt * 9);
    // the flapper
    const fx = g.x, fy = g.y - g.r - 22, a = this.wheelTick * -0.45;
    const pt = (x: number, y: number): [number, number] => [fx + x * Math.cos(a) - y * Math.sin(a), fy + x * Math.sin(a) + y * Math.cos(a)];
    const [x1, y1] = pt(-17, -8), [x2, y2] = pt(17, -8), [x3, y3] = pt(0, 44);
    u.g.fillStyle(0x3a0408, 1).fillTriangle(x1 - 4, y1 - 4, x2 + 4, y2 - 4, x3, y3 + 7); u.g.fillStyle(0xff3b3b, 1).fillTriangle(x1, y1, x2, y2, x3, y3); u.g.fillStyle(0xffffff, 1).fillCircle(fx, fy - 3, 8);
    // what is under the pointer right now
    const under = WHEEL.slices[((Math.floor(-this.wheelRot / step) % n) + n) % n], bad = ['tax', 'mob', 'skull'].includes(under);
    if (show) {
      u.rect(960, 150, 270, 74, 0x0a0414, 0.85); u.frame(960, 150, 270, 74, bad ? 0xff3b3b : 0xffd23e, 4);
      u.loud(1095, 188, WHEEL.labels[under], 34, bad ? '#ff5a5a' : '#ffffff');
    }
    // the odds, honestly
    u.rect(54, 130, 268, 350, 0x0a0414, 0.85); u.frame(54, 130, 268, 350, 0xffd23e, 3); u.loud(188, 154, 'ON THE WHEEL', 24, '#ffd23e');
    const count: Record<string, number> = {}; for (const s of WHEEL.slices) count[s] = (count[s] ?? 0) + 1;
    Object.entries(count).sort((a, b) => b[1] - a[1]).forEach(([s, c], i) => { const evil = ['tax', 'mob', 'skull'].includes(s); u.text(72, 180 + i * 26, `${c} x ${WHEEL.labels[s as keyof typeof WHEEL.labels]}`, 15, evil ? '#ff8a8a' : '#ffffff'); });
    if (m.free > 0) u.loud(1095, 290, 'FIRST ONE IS FREE', 28, Math.floor(time / 300) % 2 ? '#9aff6a' : '#ffffff');
  }

  // ------------------------------------------------------------------ VAULT CRACKER

  private vault(time: number, w: World, m: Machine, t: number, spinning: boolean): void {
    const g = GLASS.vault, u = this.reel, top = this.top, show = m.show?.kind === 'vault' ? m.show : null;
    const full = MACHINES.vault.bets[m.bet] * econ(w.floorIndex), bet = m.paid > 0 ? Math.min(m.paid, full) : full;
    let total = 0, left = VAULT.respins, filled = 0;
    if (show) {
      const si = Math.max(0, Math.min(show.spins.length - 1, t < 0.8 ? 0 : 1 + Math.floor((t - 0.8) / VAULT.spinTime))), s = show.spins[si], ph = si === 0 ? t / 0.6 : (t - 0.8 - (si - 1) * VAULT.spinTime) / VAULT.spinTime;
      left = s.left;
      const land = ph > 0.62 || !spinning;
      if (spinning && si * 2 + (land ? 1 : 0) !== this.lastStep) {
        this.lastStep = si * 2 + (land ? 1 : 0);
        if (land) {
          if (s.fresh.length) { this.snd('vaultCoin'); this.shake = 0.12 + s.fresh.length * 0.05; if (si > 0) this.pop(640, 140, 'RESET TO 3!', 34, '#9aff6a', 0.6); for (const i of s.fresh) { const x = g.x + (i % 5 + 0.5) * g.cw, y = g.y + (Math.floor(i / 5) + 0.5) * g.ch; for (let k = 0; k < 10; k++) this.spark(x, y, 0xffd23e, 340, 600, 0.6); if (s.cells[i]!.k !== 'coin') this.pop(x, y - 40, { charm: 'CHARM!', gun: 'GUN!', double: 'x2 ALL!', coin: '' }[s.cells[i]!.k], 34, '#ffffff'); } }
          else { this.snd('reelStop'); if (s.left === 1) this.snd('tension'); }
        } else this.snd('reelTick');
      }
      let mult = 1;
      for (let i = 0; i < 15; i++) {
        const x = g.x + (i % 5 + 0.5) * g.cw, y = g.y + (Math.floor(i / 5) + 0.5) * g.ch, c = s.cells[i], fresh = s.fresh.includes(i);
        if (c && (!fresh || land)) {
          filled++;
          const k = fresh && spinning ? 1 + Math.max(0, 0.5 - (ph - 0.62) * 2) : 1;
          const col = c.k === 'charm' ? 0x35d455 : c.k === 'gun' ? 0x4a8cff : c.k === 'double' ? 0xa35cff : c.v >= 1 ? 0xff5ad1 : c.v >= 0.35 ? 0xff9a2e : 0xffd23e;
          u.g.fillStyle(col, 0.22).fillRoundedRect(x - 58, y - 66, 116, 132, 12); u.g.lineStyle(3, col, 0.9).strokeRoundedRect(x - 58, y - 66, 116, 132, 12);
          u.glow(x, y - 8, 54, col, 0.35 + Math.sin(time / 200 + i) * 0.1);
          u.image(x, y - 12, c.k === 'charm' ? 'icon_clover' : c.k === 'gun' ? 'icon_gun' : c.k === 'double' ? 'icon_double2' : 'icon_coin', (c.k === 'coin' ? 4.4 + Math.min(1.3, c.v) : 4.6) * k);
          u.loud(x, y + 46, c.k === 'coin' ? `${Math.max(1, Math.round(c.v * bet))}` : c.k === 'double' ? 'x2' : c.k === 'gun' ? 'GUN' : 'CHARM', 25, '#ffffff');
          if (c.k === 'coin') total += c.v; if (c.k === 'double') mult *= 2;
        } else if (spinning) {
          // the drums inside each empty box
          for (const o of [-1, 0, 1]) { const yy = y + ((time / 2.2 + i * 37) % 70) - 35 + o * 70; if (Math.abs(yy - y) < 48) u.image(x, yy, `icon_${['coin', 'clover', 'chip', 'skull', 'coin', 'gun'][(Math.floor(time / 90) + i * 3 + o + 9) % 6]}`, 3, 0x9ab0a8).setAlpha(land ? 0.12 : 0.4); }
        }
      }
      total *= mult;
      if (show.grand && !spinning) total = show.pay;
    } else for (let i = 0; i < 15; i++) u.image(g.x + (i % 5 + 0.5) * g.cw, g.y + (Math.floor(i / 5) + 0.5) * g.ch, 'icon_coin', 4.4, 0x3a5a4e).setAlpha(0.6 + Math.sin(time / 300 + i) * 0.3);
    // left: the prizes. right: spins left
    top.rect(18, 118, 250, 92, 0x3a2a04, 0.95); top.frame(18, 118, 250, 92, 0xffd23e, 5); top.loud(143, 146, 'GRAND', 36, Math.floor(time / 250) % 2 ? '#ffd23e' : '#ffffff'); top.text(143, 186, `fill all 15: ${Math.round(VAULT.grandPays * bet).toLocaleString('en-US')} + charm`, 11.5, '#ffe8a0', 0.5, 0.5);
    top.rect(18, 226, 250, 200, 0x08140e, 0.92); top.frame(18, 226, 250, 200, 0x35d455, 3);
    ([['coin', 'chips, right away'], ['clover', 'a CHARM'], ['gun', 'a GUN'], ['double2', 'DOUBLES everything']] as [string, string][]).forEach(([ic, what], i) => { top.image(46, 254 + i * 47, `icon_${ic}`, 2.2); top.text(76, 254 + i * 47, what, 14, '#ffffff', 0, 0.5); });
    top.rect(1012, 118, 250, 170, 0x08140e, 0.92); top.frame(1012, 118, 250, 170, 0x35d455, 3); top.text(1137, 138, 'SPINS LEFT', 16, '#9aff6a', 0.5, 0.5);
    for (let i = 0; i < 3; i++) { const on = i < left; if (on) top.g.fillStyle(0x35d455, 0.3).fillCircle(1072 + i * 65, 200, 32); top.g.fillStyle(on ? 0x35d455 : 0x1a2a22, 1).fillCircle(1072 + i * 65, 200, 23); top.loud(1072 + i * 65, 200, `${i + 1}`, 26, on ? '#ffffff' : '#4a5a52'); }
    top.text(1137, 262, 'any new coin: back to 3', 12, '#c8e8d8', 0.5, 0.5);
    top.rect(1012, 304, 250, 122, 0x08140e, 0.92); top.frame(1012, 304, 250, 122, 0xffd23e, 3); top.text(1137, 324, 'IN THE BAG', 14, '#ffe8a0', 0.5, 0.5); top.loud(1137, 366, `${Math.round(total * bet).toLocaleString('en-US')}`, 48, '#ffd23e'); top.text(1137, 408, `${filled} of 15 boxes`, 12, '#c8e8d8', 0.5, 0.5);
    top.g.fillStyle(0x0a1410, 1).fillRect(312, 572, 655, 10); top.g.fillStyle(filled >= 12 ? 0xff5ad1 : 0x35d455, 1).fillRect(312, 572, 655 * (filled / 15), 10);
  }

  // ------------------------------------------------------------------ sparkles and parties

  private particles(dt: number): void {
    const next: Bit[] = [];
    for (const b of this.bits) {
      b.life -= dt; if (b.life <= 0 || b.y > H + 40) continue;
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt;
      const a = clamp((b.life / b.max) * 2.4), u = b.behind ? this.under : this.fx;
      if (b.pic) u.image(b.x, b.y, b.pic, b.size, 0xffffff, b.rot).setScale(b.size * Math.max(0.15, Math.abs(Math.cos(b.rot * 1.3))), b.size).setAlpha(a);
      else u.g.fillStyle(b.color, a).fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
      next.push(b);
    }
    this.bits = next.slice(-260);
    this.pops = this.pops.filter((q) => (q.t += dt) < q.max);
    for (const q of this.pops) { const k = q.t / q.max, s = k < 0.18 ? k / 0.18 : 1; this.fx.loud(q.x, q.y - k * 46, q.text, q.size, q.color, 0.5, 0.5, k > 0.7 ? (1 - k) / 0.3 : 1).setScale(0.4 + s * 0.6 + Math.sin(Math.min(1, k * 4) * Math.PI) * 0.25); }
  }

  private celebrate(time: number): void {
    const q = this.party;
    if (q.t <= 0) return;
    const k = 1 - q.t / q.max, u = this.fx, big = q.good >= 3;
    if (q.good >= 2) {
      u.rect(0, 0, W, H, 0x05030a, 0.5 * Math.min(1, k * 6) * Math.min(1, q.t * 5));
      // turning rays
      for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + time / 1400; u.g.fillStyle([0xffd23e, 0xff5ad1, 0x5af0ff][i % 3], (big ? 0.3 : 0.16) * Math.min(1, q.t * 4)).fillTriangle(640, 330, 640 + Math.cos(a) * 1100, 330 + Math.sin(a) * 1100, 640 + Math.cos(a + 0.17) * 1100, 330 + Math.sin(a + 0.17) * 1100); }
      if (big && Math.random() < 0.8) { this.coin(100 + Math.random() * 1080, 760); this.coin(100 + Math.random() * 1080, 760); }
    }
    const pot = /THE (\w+) POT!/.exec(q.msg)?.[1], word = pot ? `${pot} POT` : big ? (q.won > 3000 ? 'STUPID MONEY' : 'MEGA WIN') : q.good === 2 ? 'BIG WIN' : 'WINNER', pop = k < 0.14 ? 0.3 + (k / 0.14) * 0.95 : 1.25 - Math.min(0.25, (k - 0.14) * 2);
    u.loud(640, q.good >= 2 ? 262 : 316, word, big ? 128 : q.good === 2 ? 92 : 56, big ? ['#ffd23e', '#ffffff', '#ff5ad1'][Math.floor(time / 80) % 3] : '#ffd23e', 0.5, 0.5, Math.min(1, q.t * 5)).setScale(pop).setRotation(big ? Math.sin(time / 130) * 0.04 : 0);
    const count = Math.round(q.won * Math.min(1, k / 0.6));
    u.loud(640, q.good >= 2 ? 382 : 368, q.won > 0 ? `+${count.toLocaleString('en-US')} CHIPS` : q.msg, q.good >= 2 ? 50 : 32, '#ffffff', 0.5, 0.5, Math.min(1, q.t * 5));
    if (q.won > 0 && q.good >= 2 && /CHARM|GUN/.test(q.msg)) u.loud(640, 442, q.msg.replace(/^.*?chips \+ /, 'AND '), 36, '#9aff6a', 0.5, 0.5, Math.min(1, q.t * 5));
    if (q.won > 0 && count < q.won && Math.random() < 0.6) this.snd('chip');
  }

  /** What a key does on this machine. */
  key(k: string, m: Machine): Action | null {
    const a = (op: Extract<Action, { type: 'm' }>['op'], n?: number): Action => ({ type: 'm', op, n });
    const num = '123456'.indexOf(k);
    if (m.phase === 'spin' && isLive(m.kind)) return k === 'F' || k === 'SPACE' ? a(liveButton(m, this.w).op) : null;
    if (m.phase === 'spin') return k === 'F' || k === 'SPACE' ? a('skip') : null;
    if (m.phase === 'offer') return num === 0 ? a('keep') : num === 1 ? a('leave') : num === 2 ? a('spin') : null;
    if (k === 'F' || k === 'SPACE') { if (this.partying) { this.hurry(); return null; } return a('spin'); }
    if (k === 'H' && m.canHold) return a('hold');
    if ((k === 'R' || k === 'B') && m.stake > 0) return a('double', k === 'B' ? 1 : 0);
    if (k === 'A' || k === 'D') { const d = k === 'A' ? -1 : 1; return m.kind === 'plinko' ? a('risk', clamp(m.risk + d, 0, 2)) : MACHINES[m.kind].bets.length > 1 ? a('bet', d) : null; }
    if (num >= 0) return m.kind === 'gunsmith' ? a('lock', num) : m.kind === 'plinko' || m.kind === 'rats' ? a('sel', num) : m.kind === 'dumpster' && num < 3 ? a('risk', num) : m.kind === 'bells' && num < 3 ? a('wager', num) : null;
    return null;
  }
}
