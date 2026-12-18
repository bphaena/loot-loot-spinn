// Shows the simulation on screen and feeds it the local player's input.
// All game RULES live in src/sim — this file only draws and listens.

import Phaser from 'phaser';
import { assetImage, createAssets, playSound, toggleMute } from '../assets/loader';
import { BLACKJACK, CASHIER, CHIP_DENOMS, CHIP_THROW, DASH, JIMMY, KILL_REWARD, PARRY, SLICK, TILE } from '../data/balance';
import { CLASSES } from '../data/classes';
import { ENEMIES } from '../data/enemies';
import { THEMES } from '../data/floors';
import { RARITIES, RARITY_CHIPPY } from '../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, WEAPON_BASES } from '../data/weapons';
import { currentBet, handValue } from '../sim/blackjack';
import { effectiveStats, featureChance, gearName, lockCount, spinCost } from '../sim/gear';
import { parryRadius } from '../sim/core';
import { chipIdxForValue, createWorld, enterFloor, interactTarget, repairCost, step, STEP } from '../sim/sim';
import { T_BATH, T_BOSS, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Action, type Enemy, type Gear, type InputCmd, type Player, type Prop, type SimEvent, type World } from '../sim/types';
import type { EndData } from './EndScene';
import { feedbackOpen, feedbackReady, openFeedback, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { css, fitCamera, FONT, Ui } from './ui';

const S = 3; // every art pixel is drawn 3x3 on screen
const W = 1280, H = 720;
type Img = Phaser.GameObjects.Image;
interface View { spr: Img; shadow?: Img; glow?: Img; gun?: Img; aura?: Img }

export class GameScene extends Phaser.Scene {
  world!: World;
  private localId = 0;
  private acc = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private edges = { dash: false, parry: false, switchWeapon: false, reload: false, interact: false, chipNext: false, chipPrev: false };
  private paused = false;
  private hitstop = 0;
  private floorG!: Phaser.GameObjects.Graphics;
  private actions: Action[] = [];
  private wheel = 0;
  private wasDown = false;
  private enemyV = new Map<number, View>();
  private playerV = new Map<number, View>();
  private projV = new Map<number, View>();
  private pickV = new Map<number, View>();
  private propV = new Map<number, View>();
  private floorImg?: Img;
  private hud!: Ui;
  private wui!: Ui;
  private banner = { text: '', sub: '', t: 0, color: '#ffffff' };
  private snapCamera = true;
  private tickT = 0;
  private ended = false;
  // minimap: fills in as the local player explores
  private miniTex?: Phaser.Textures.CanvasTexture;
  private miniImg?: Img;
  private miniG!: Phaser.GameObjects.Graphics;
  private explored = new Uint8Array(0);
  private bossFound = false;
  private exploreT = 0;

  constructor() { super('Game'); }

  private classId = 'kenny';
  init(data: { classId?: string }) {
    // the character picked on the title screen; "run again" keeps the same one
    if (data?.classId && CLASSES[data.classId]?.playable) this.classId = data.classId;
  }

  create() {
    createAssets(this);
    this.enemyV = new Map(); this.playerV = new Map(); this.projV = new Map(); this.pickV = new Map(); this.propV = new Map();
    this.floorImg = undefined; this.acc = 0; this.ended = false; this.actions = []; this.snapCamera = true; this.paused = false; this.hitstop = 0;
    this.floorG = this.add.graphics().setDepth(0.8);
    this.cameras.main.setBackgroundColor('#0b0710');
    fitCamera(this, RES);
    this.world = createWorld((Math.random() * 2 ** 31) | 0, [this.classId]);
    this.hud = new Ui(this, 100000, 0);
    this.wui = new Ui(this, 90000, 1);
    this.miniImg = undefined; this.miniTex = undefined;
    this.miniG = this.add.graphics().setDepth(100000.7).setScrollFactor(0);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,F,G') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.addCapture('TAB,SPACE');
    this.input.mouse?.disableContextMenu();
    // one-shot key presses (listening to the key event itself means even a very quick tap is never missed)
    const press = (key: string, fn: () => void) => this.input.keyboard!.on(`keydown-${key}`, (ev: KeyboardEvent) => { if (!ev.repeat) fn(); });
    press('SPACE', () => { this.edges.parry = true; });
    press('SHIFT', () => { this.edges.dash = true; });
    press('R', () => { this.edges.reload = true; });
    press('E', () => { this.edges.interact = true; });
    press('Q', () => { this.edges.switchWeapon = true; });
    press('C', () => { this.edges.chipNext = true; });
    // menu keys do different things depending on which menu is open
    const menuKey = (slot: Action | null, cashier: Action | null, blackjack: Action | null, elevator: Action | null = null) => () => {
      const kind = this.me.menu?.kind;
      const a = kind === 'slot' ? slot : kind === 'cashier' ? cashier : kind === 'blackjack' ? blackjack : kind === 'elevator' ? elevator : null;
      if (a) this.actions.push(a);
    };
    const lockSlot = (index: number): Action => ({ type: 'lock', what: 'slot', index });
    const lockLine = (index: number): Action => ({ type: 'lock', what: 'line', index });
    press('F', menuKey({ type: 'spin' }, null, { type: 'blackjack', move: 'deal' }));
    press('ONE', menuKey(lockSlot(0), { type: 'buy', item: 'health' }, { type: 'blackjack', move: 'hit' }, { type: 'elevator', choice: 'cashOut' }));
    press('TWO', menuKey(lockSlot(1), { type: 'buy', item: 'ammo' }, { type: 'blackjack', move: 'stand' }, { type: 'elevator', choice: 'climb' }));
    press('THREE', menuKey(lockSlot(2), { type: 'buy', item: 'repair' }, { type: 'blackjack', move: 'double' }));
    press('FOUR', menuKey(lockSlot(3), null, null));
    press('FIVE', menuKey(lockSlot(4), null, null));
    press('SIX', menuKey(lockSlot(5), null, null));
    press('SEVEN', menuKey(lockLine(0), null, null));
    press('EIGHT', menuKey(lockLine(1), null, null));
    press('NINE', menuKey(lockLine(2), null, null));
    press('ZERO', menuKey(lockLine(3), null, null));
    press('Z', menuKey(null, null, { type: 'blackjack', move: 'betDown' }));
    press('X', menuKey(null, null, { type: 'blackjack', move: 'betUp' }));
    const togglePause = () => { if (this.world.status !== 'playing') return; this.paused = !this.paused; playSound(this, 'pause'); };
    // Esc closes a menu if one is open, otherwise pauses
    press('ESC', () => { if (this.me.menu && !this.paused) this.actions.push({ type: 'closeMenu' }); else togglePause(); });
    press('P', togglePause);
    press('TAB', togglePause);
    this.game.events.on(Phaser.Core.Events.BLUR, () => { if (this.world?.status === 'playing' && !this.ended) this.paused = true; });
    press('M', () => this.say(toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.wheel += Math.sign(dy); });
    setFeedbackInfo(() => `playing ${this.me.classId} on floor ${this.world.floorIndex + 1} (${this.world.floor.def.title}), ${Math.floor(this.world.time)}s in`);
    const hook = (window as unknown as { __lls: Record<string, unknown> }).__lls;
    hook.world = () => this.world;
    hook.enterFloor = (i: number) => enterFloor(this.world, i);
    hook.paused = () => this.paused;
    hook.start = (classId: string) => { const m = this.game.scene; m.stop('End'); m.stop('Title'); m.start('Game', { classId }); };
  }

  private get me(): Player { return this.world.players[this.localId]; }

  // ------------------------------------------------------------------ frame

  update(time: number, deltaMs: number) {
    if (this.ended) return;
    const w = this.world;
    const dt = Math.min(0.1, deltaMs / 1000);
    const cmd = this.readInput();
    if (this.hitstop > 0) this.hitstop -= dt;
    else if (!this.paused) this.acc += dt;
    let stepped = false;
    while (this.acc >= STEP) {
      stepped = true;
      step(w, { [this.localId]: cmd });
      // one-shot presses are used up by the first step that sees them
      cmd.dash = cmd.parry = cmd.switchWeapon = cmd.reload = cmd.interact = cmd.chipNext = cmd.chipPrev = false;
      cmd.actions = [];
      this.acc -= STEP;
      for (const ev of w.events) this.onEvent(ev);
      w.events.length = 0;
    }
    // a key press waits for the next step that can use it (but is dropped while paused)
    if (stepped || this.paused) {
      this.edges = { dash: false, parry: false, switchWeapon: false, reload: false, interact: false, chipNext: false, chipPrev: false };
      this.actions = [];
    }

    this.wui.begin();
    this.syncPlayers(time);
    this.syncEnemies(time);
    this.syncProjectiles(time);
    this.syncPickups(time);
    this.syncProps(time);
    this.drawHazards(time);
    for (const s of w.shockwaves) {
      const a = 1 - s.r / s.maxR;
      this.wui.g.lineStyle(10, 0xff9a2e, 0.35 * a + 0.2).strokeCircle(s.x, s.y, s.r);
      this.wui.g.lineStyle(4, 0xffe14a, 0.6 * a + 0.4).strokeCircle(s.x, s.y, s.r);
    }
    this.wui.end();
    this.updateCamera(dt);
    this.drawHud(time, dt);

    if (w.status !== 'playing' && w.endT <= 0) {
      this.ended = true;
      const p = this.me;
      const data: EndData = {
        won: w.status === 'won', floor: w.floor.def.title, floorNumber: w.floorIndex + 1, classId: p.classId, kills: w.stats.kills, chips: p.chips, jackpots: w.stats.jackpots,
        spins: w.stats.spins, features: w.stats.features, hands: w.stats.hands, weapon: gearName(p.weapon), time: w.time,
      };
      this.scene.start('End', data);
    }
  }

  private readInput(): InputCmd {
    const k = this.keys, ptr = this.input.activePointer, cam = this.cameras.main;
    if (this.wheel > 0) this.edges.chipNext = true;
    if (this.wheel < 0) this.edges.chipPrev = true;
    this.wheel = 0;
    const down = ptr.leftButtonDown();
    this.hud.click = down && !this.wasDown;
    this.wasDown = down;
    this.hud.mx = ptr.x / RES; this.hud.my = ptr.y / RES;
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    return {
      moveX: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      moveY: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      aimX: wp.x, aimY: wp.y + 16,
      fire: down, throwHeld: ptr.rightButtonDown(),
      burstHeld: k.F.isDown, healHeld: k.G.isDown,
      ...this.edges, actions: this.actions,
    };
  }

  private updateCamera(dt: number) {
    const cam = this.cameras.main, p = this.me, ptr = this.input.activePointer;
    const tx = p.x + (ptr.x / RES - W / 2) * 0.18 - W / 2, ty = p.y - 20 + (ptr.y / RES - H / 2) * 0.18 - H / 2;
    const k = this.snapCamera ? 1 : 1 - Math.pow(0.0005, dt);
    this.snapCamera = false;
    cam.scrollX += (tx - cam.scrollX) * k;
    cam.scrollY += (ty - cam.scrollY) * k;
  }

  // ------------------------------------------------------------------ events from the simulation

  private onEvent(ev: SimEvent) {
    const cam = this.cameras.main;
    switch (ev.type) {
      case 'floor':
        this.buildFloor();
        this.say(this.world.floor.def.title, this.world.floor.def.objective, '#ffd23e', 4);
        cam.fadeIn(400, 11, 7, 16);
        if (ev.index > 0) playSound(this, 'elevator');
        break;
      case 'shot':
        playSound(this, ev.weapon === 'revolver' || ev.weapon === 'shotgun' || ev.weapon === 'launcher' || ev.weapon === 'rail' ? 'shot_heavy' : ev.weapon === 'cards' ? 'card' : 'shot');
        this.burst(ev.x, ev.y - 14, 0xffe14a, 3, 60);
        // no screen shake for your own shots: it was tiring on the eyes
        break;
      case 'chipThrow': playSound(this, ev.charged ? 'chipCharged' : 'chipThrow'); break;
      case 'damage':
        if (ev.toPlayer) {
          this.float(ev.x, ev.y - 40, `-${ev.amount}`, '#ff5a5a', 22);
          playSound(this, 'hurt'); cam.shake(160, 0.008); cam.flash(120, 255, 40, 40);
        } else if (ev.jackpot) {
          this.float(ev.x, ev.y, `777  ${ev.amount}!`, '#ffd23e', 26);
          playSound(this, 'jackpotHit'); this.burst(ev.x, ev.y, 0xffd23e, 6, 140);
        } else {
          this.float(ev.x, ev.y, ev.crit ? `${ev.amount}!` : `${ev.amount}`, ev.crit ? '#ffe14a' : '#ffffff', ev.crit ? 22 : 16);
          playSound(this, 'hit');
        }
        break;
      case 'kill':
        playSound(this, 'kill');
        this.burst(ev.x, ev.y - 20, 0xff3b3b, 10, 200); this.burst(ev.x, ev.y - 20, 0xffffff, 6, 140);
        if (ENEMIES[ev.enemy].boss) { cam.shake(900, 0.02); cam.flash(600, 255, 255, 255); }
        break;
      case 'pickup':
        playSound(this, ev.kind === 'chips' ? 'chip' : 'pickup');
        if (ev.kind === 'gear') this.say(gearName(this.me.weapon), 'equipped', css(RARITIES[ev.value].color === 0x1a1022 ? 0x8a4dff : RARITIES[ev.value].color), 2);
        break;
      case 'jackpot':
        playSound(this, 'jackpot');
        this.say('JACKPOT!', `+${ev.chips} chips and a loot drop`, '#ffd23e', 3);
        cam.flash(300, 255, 210, 62);
        for (let i = 0; i < 4; i++) this.burst(ev.x, ev.y - 20, [0xffd23e, 0xff5ad1, 0x2ee6d6, 0xffffff][i], 12, 320);
        break;
      case 'spinStart': playSound(this, 'menu'); break;
      case 'spinEnd':
        playSound(this, ev.feature ? 'feature' : 'spinEnd');
        if (ev.feature) { this.say('FEATURE!', '+1 trait slot, better stats, higher rarity', '#2ee6d6', 3.5); cam.flash(400, 46, 230, 214); }
        break;
      case 'counterStance': playSound(this, 'counterStance'); break;
      case 'counter':
        playSound(this, 'counter'); this.float(ev.x, ev.y - 120, 'COUNTER!', '#ffd23e', 30); cam.shake(120, 0.006);
        this.burst(ev.x, ev.y - 40, 0xffd23e, 12, 260);
        break;
      case 'text': this.float(ev.x, ev.y, ev.text, css(ev.color), 20, 1400); break;
      case 'sound': playSound(this, ev.name); break;
      case 'wrap': playSound(this, 'wrap'); this.snapCamera = true; cam.flash(200, 46, 230, 214); break;
      case 'shockwave': playSound(this, 'shockwave'); cam.shake(250, 0.012); break;
      case 'dash': playSound(this, 'dash'); this.burst(ev.x, ev.y - 10, 0x5af0ff, 6, 120); break;
      case 'parry':
        playSound(this, 'parry'); this.hitstop = 0.07;
        this.float(ev.x, ev.y - 50, ev.melee ? 'PARRY! STUNNED' : 'PARRY!', '#5af0ff', 26, 900);
        cam.shake(110, 0.006); cam.flash(90, 140, 240, 255);
        this.burst(ev.x, ev.y - 14, 0x5af0ff, 10, 260); this.burst(ev.x, ev.y - 14, 0xffffff, 6, 180);
        break;
      case 'absorb':
        playSound(this, 'pickup'); this.burst(ev.x, ev.y, 0xffd23e, 3, 120);
        break;
      case 'focus':
        if (ev.missed) { playSound(this, 'deny'); this.float(ev.x, ev.y - 50, 'NOTHING CAUGHT — long cooldown', '#ff8a8a', 14, 900); }
        break;
      case 'spend':
        if (ev.kind === 'heal') { playSound(this, 'buy'); this.float(ev.x, ev.y - 50, `+${ev.amount} HP`, '#35d455', 24, 900); this.burst(ev.x, ev.y - 14, 0x35d455, 12, 200); }
        else this.float(ev.x, ev.y - 60, `BURST ${ev.amount}`, '#ff8a3a', 22, 900);
        break;
      case 'withdrawal':
        playSound(this, 'lose'); cam.shake(260, 0.008);
        this.say('WITHDRAWAL', 'Half your buzz is gone. Get a kill!', '#ff5a5a', 2.5);
        break;
      case 'security':
        playSound(this, 'deny'); this.burst(ev.x, ev.y, 0xff5a5a, 10, 220);
        break;
      case 'explosion': {
        playSound(this, 'explosion'); cam.shake(100, 0.002);
        this.burst(ev.x, ev.y, 0xffd23e, 12, 300); this.burst(ev.x, ev.y, 0x35d455, 8, 220);
        const ring = this.add.image(ev.x, ev.y, 'fx_glow').setTint(0xffe14a).setBlendMode(Phaser.BlendModes.ADD).setDepth(94000).setScale(ev.r / 40);
        this.tweens.add({ targets: ring, alpha: 0, scale: ev.r / 22, duration: 260, onComplete: () => ring.destroy() });
        break;
      }
      case 'zone': playSound(this, ev.look === 'blast' ? 'explosion' : 'splash'); this.burst(ev.x, ev.y, ev.look === 'cloud' ? 0x9aff6a : ev.look === 'puddle' ? 0xff5ad1 : 0xffd23e, 10, 240); break;
      case 'drain': this.float(ev.x, ev.y - 60, `-${ev.amount} chips`, '#ff5a5a', 16, 800); break;
      case 'bossRoomEntered':
        playSound(this, 'bossRoom'); cam.shake(300, 0.008);
        this.say(ENEMIES[ev.boss].name.toUpperCase(), { groom: 'The doors are sealed. Clear the room!', speeddealer: 'He takes your chips the longer this lasts. Be quick!', bigpharma: 'Pillars block his spells... and his lasers.', pitboss: 'His charge cannot be parried. Make him hit a wall!' }[ev.boss] ?? 'Clear the room!', '#ff3b3b', 4);
        break;
      case 'bossRoomCleared':
        this.say('BOSS ROOM CLEARED', 'The elevator at the top is unlocked', '#35d455', 4);
        break;
    }
  }

  private say(text: string, sub: string, color: string, seconds: number) { this.banner = { text, sub, t: seconds, color }; }

  private float(x: number, y: number, text: string, color: string, size: number, ms = 700) {
    const t = this.add.text(x + Phaser.Math.Between(-8, 8), y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#0b0710', strokeThickness: 4 }).setOrigin(0.5).setDepth(95000);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, duration: ms, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  private burst(x: number, y: number, color: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = (0.3 + Math.random() * 0.7) * speed * 0.35;
      const im = this.add.image(x, y, 'fx_pixel').setTint(color).setScale(S).setDepth(94000);
      this.tweens.add({ targets: im, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 1, duration: 300 + Math.random() * 250, ease: 'Cubic.out', onComplete: () => im.destroy() });
    }
  }

  // ------------------------------------------------------------------ floor

  private buildFloor() {
    const f = this.world.floor, theme = THEMES[f.def.theme];
    for (const m of [this.enemyV, this.projV, this.pickV, this.propV]) { for (const v of m.values()) this.kill(v); m.clear(); }
    this.floorImg?.destroy();
    if (this.textures.exists('floor_bg')) this.textures.remove('floor_bg');
    const canvas = document.createElement('canvas');
    // painted at art size (16 pixels a tile) and shown at 3x, so even huge floors are one small picture
    const A = TILE / S;
    canvas.width = f.w * A; canvas.height = f.h * A;
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    const put = (key: string, tx: number, ty: number) => c.drawImage(assetImage(this, key), tx * A, ty * A, A, A);
    for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
      const t = f.tiles[ty * f.w + tx];
      if (t === T_WALL) {
        const below = ty + 1 < f.h ? f.tiles[(ty + 1) * f.w + tx] : T_WALL;
        put(below === T_WALL ? theme.wallTile : theme.wallFace, tx, ty);
      } else if (t === T_BATH) put('tile_bath', tx, ty);
      else if (t === T_WRAP) put('tile_wrap', tx, ty);
      else if (t === T_BOSS) put('tile_boss_floor', tx, ty);
      else { put(theme.floorTile, tx, ty); if (t === T_TABLE) put('tile_table', tx, ty); }
    }
    this.textures.addCanvas('floor_bg', canvas);
    this.floorImg = this.add.image(0, 0, 'floor_bg').setOrigin(0).setScale(S).setDepth(0);
    for (const p of f.props) this.propV.set(p.id, this.makeProp(p));
    this.snapCamera = true;

    // minimap (fight floors only): one pixel per tile, revealed as you explore
    this.miniImg?.destroy(); this.miniImg = undefined; this.miniTex = undefined;
    if (this.textures.exists('minimap')) this.textures.remove('minimap');
    this.explored = new Uint8Array(f.w * f.h);
    this.bossFound = false; this.exploreT = 0;
    if (f.def.kind === 'fight') {
      const mc = document.createElement('canvas');
      mc.width = f.w; mc.height = f.h;
      this.miniTex = this.textures.addCanvas('minimap', mc)!;
      this.miniImg = this.add.image(W - 24 - f.w * 2, 72, 'minimap').setOrigin(0).setScale(2).setScrollFactor(0).setDepth(100000.5).setAlpha(0.92);
    }
  }

  /** Mark the tiles around the local player as seen and paint them onto the minimap. */
  private explore() {
    const f = this.world.floor, p = this.me, tex = this.miniTex;
    if (!tex) return;
    const c = tex.getContext();
    const px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE), R = 15;
    let changed = false;
    for (let ty = Math.max(0, py - R); ty <= Math.min(f.h - 1, py + R); ty++) for (let tx = Math.max(0, px - R); tx <= Math.min(f.w - 1, px + R); tx++) {
      const i = ty * f.w + tx;
      if (this.explored[i] || (tx - px) * (tx - px) + (ty - py) * (ty - py) > R * R) continue;
      this.explored[i] = 1; changed = true;
      const t = f.tiles[i];
      if (t === T_BOSS && !this.bossFound) { this.bossFound = true; this.say('BOSS ROOM FOUND', 'It is marked in red on your map', '#ff3b3b', 3); playSound(this, 'menu'); }
      c.fillStyle = t === T_WALL ? '#9a8ab8' : t === T_BATH ? '#6ac8ff' : t === T_WRAP ? '#2ee6d6' : t === T_BOSS ? '#a8202e' : t === T_TABLE || t === T_SOLID ? '#5e3a50' : '#3a1a2c';
      c.fillRect(tx, ty, 1, 1);
    }
    if (changed) tex.refresh();
  }

  private makeProp(p: Prop): View {
    if (p.kind === 'elevator') return { spr: this.add.image(p.x, p.y, 'prop_elevator_closed').setScale(S).setDepth(0.6) };
    if (p.kind === 'arrival') return { spr: this.add.image(p.x, p.y, 'prop_arrival').setScale(S).setDepth(0.5) };
    if (p.kind === 'bathSign' || p.kind === 'bossSign' || p.kind === 'clubSign') return { spr: this.add.image(p.x, p.y, `prop_${p.kind}`).setScale(S).setDepth(2) };
    const spr = this.add.image(p.x, p.y + TILE / 2, `prop_${p.kind}`).setOrigin(0.5, 1).setScale(S).setDepth(p.y + TILE / 2 - 2);
    const v: View = { spr };
    if (p.kind === 'slot') v.glow = this.add.image(p.x, p.y - 30, 'fx_glow').setScale(2.6).setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.y + TILE / 2 - 3);
    return v;
  }

  private kill(v: View) { v.spr.destroy(); v.shadow?.destroy(); v.glow?.destroy(); v.gun?.destroy(); v.aura?.destroy(); }

  private sync<T extends { id: number }>(map: Map<number, View>, items: T[], make: (t: T) => View, update: (t: T, v: View) => void) {
    const seen = new Set<number>();
    for (const it of items) {
      seen.add(it.id);
      let v = map.get(it.id);
      if (!v) { v = make(it); map.set(it.id, v); }
      update(it, v);
    }
    for (const [id, v] of map) if (!seen.has(id)) { this.kill(v); map.delete(id); }
  }

  private flash(spr: Img, on: boolean, otherwise = 0xffffff) {
    if (on) spr.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else spr.setTint(otherwise).setTintMode(Phaser.TintModes.MULTIPLY);
  }

  private gunLook(g: Gear): { key: string; tint: number; glow: number | null; soft: number } {
    const r = RARITIES[g.rarity];
    return {
      key: `gun_${g.baseId}${g.rarity === RARITY_CHIPPY ? '_chippy' : ''}`,
      tint: g.rarity === RARITY_CHIPPY ? 0xffffff : r.color === 0x1a1022 ? 0x3a2a4a : r.color,
      glow: r.glow ? (r.color2 && g.rarity !== RARITY_CHIPPY ? r.color2 : r.color) : null,
      soft: r.glowStrength ?? 1,
    };
  }

  // ------------------------------------------------------------------ drawing the world

  private syncPlayers(time: number) {
    this.sync(this.playerV, this.world.players, () => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1),
      aura: this.add.image(0, 0, 'fx_glow').setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.5),
      spr: this.add.image(0, 0, 'char_kenny_0').setOrigin(0.5, 1).setScale(S),
      gun: this.add.image(0, 0, 'gun_pistol').setScale(S),
      glow: this.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD),
    }), (p, v) => {
      const frame = p.dashT > 0 ? 1 : p.moving ? 1 + (Math.floor(time / 120) % 2) : 0;
      const left = Math.cos(p.aim) < 0;
      const blink = p.invuln > 0 && p.dashT <= 0 && Math.floor(time / 70) % 2 === 0;
      v.spr.setTexture(`char_${p.classId}_${frame}`).setPosition(p.x, p.y + 8).setDepth(p.y).setFlipX(left).setVisible(!p.dead).setAlpha(blink ? 0.45 : 1);
      this.flash(v.spr, p.hurtT > 0.12, p.withdrawal ? 0x9a9aa8 : p.slowT > 0 ? 0x9ab4ff : p.weakT > 0 ? 0xd0a0ff : 0xffffff);
      v.spr.setRotation(p.dashT > 0 ? (p.dashX >= 0 ? 0.35 : -0.35) : 0);
      if (p.dashT > 0 && !p.dead) {
        // a fading trail behind the dash
        const ghost = this.add.image(p.x, p.y + 8, `char_${p.classId}_1`).setOrigin(0.5, 1).setScale(S).setFlipX(left).setDepth(p.y - 1).setTint(0x5af0ff).setAlpha(0.5);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
      }
      v.shadow!.setPosition(p.x, p.y + 7).setScale(S).setVisible(!p.dead);
      v.aura!.setPosition(p.x, p.y - 14).setScale(1.3 + Math.sin(time / 80) * 0.15).setVisible(!p.dead && p.jackpotT > 0).setAlpha(0.55);
      const look = this.gunLook(p.weapon);
      const gx = p.x + Math.cos(p.aim) * 17, gy = p.y - 16 + Math.sin(p.aim) * 10;
      const spin = p.reloadT > 0 && !p.scrounging ? (p.reloadT / effectiveStats(p.weapon).reloadTime) * Math.PI * 2 * (left ? 1 : -1) : 0;
      v.gun!.setTexture(look.key).setTint(look.tint).setPosition(gx, gy).setRotation(p.aim + spin).setFlipY(left).setDepth(p.y + (Math.sin(p.aim) > 0 ? 1 : -1)).setVisible(!p.dead);
      v.glow!.setPosition(gx, gy).setDepth(p.y - 2).setVisible(!p.dead && look.glow !== null).setTint(look.glow ?? 0xffffff).setScale(1 + Math.sin(time / 200) * 0.15).setAlpha(0.8 * look.soft);
      if (p.dead) return;
      const g = this.wui.g;
      const pr = parryRadius(p);
      if (p.parryT > 0 && p.classId === 'slick') {
        // Focus: a gold ring that thins out as it runs down
        const left = p.parryT / Math.max(0.01, p.focusMax);
        g.fillStyle(0xffd23e, 0.08).fillCircle(p.x, p.y - 12, pr);
        g.lineStyle(2 + left * 5, 0xffd23e, 0.9).strokeCircle(p.x, p.y - 12, pr - 2);
        g.lineStyle(2, 0xffffff, 0.5 + Math.sin(time / 60) * 0.3).strokeCircle(p.x, p.y - 12, pr - 10);
        g.lineStyle(4, 0xffffff, 0.9).beginPath().arc(p.x, p.y - 12, pr + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath();
      } else if (p.parryT > 0) {
        // the parry is "up": a bright ring
        g.lineStyle(5, 0xffffff, 0.95).strokeCircle(p.x, p.y - 12, PARRY.radius - 8);
        g.lineStyle(3, 0x5af0ff, 0.8).strokeCircle(p.x, p.y - 12, PARRY.radius - 2);
      } else if (p.parryFlash > 0 && p.classId === 'slick') g.lineStyle(4, 0xffd23e, p.parryFlash * 3).strokeCircle(p.x, p.y - 12, pr + 4);
      else if (p.parryFlash > 0) g.lineStyle(6, 0x5af0ff, p.parryFlash * 3).strokeCircle(p.x, p.y - 12, PARRY.radius + (0.3 - p.parryFlash) * 160);
      if (p.abilityT > 0) {
        // Slick charging a burst (red, grows to its real size) or a heal (green)
        const k = p.abilityT / SLICK.chargeTime, burst = p.abilityKind === 'burst', col = burst ? 0xff5a3a : 0x35d455;
        if (burst) { g.fillStyle(col, 0.1).fillCircle(p.x, p.y - 6, SLICK.burstRadius * k); g.lineStyle(3, col, 0.8).strokeCircle(p.x, p.y - 6, SLICK.burstRadius * k); g.lineStyle(1, col, 0.35).strokeCircle(p.x, p.y - 6, SLICK.burstRadius); }
        else g.lineStyle(6, col, 0.85).beginPath().arc(p.x, p.y - 12, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).strokePath();
        this.wui.text(p.x, p.y - 74, `${burst ? 'BURST' : 'HEAL'} ${Math.round(k * 100)}%`, 13, css(col), 0.5, 1);
      }
      if (p.classId === 'jimmy' && p.withdrawal) this.wui.text(p.x, p.y - 74, 'WITHDRAWAL', 13, Math.floor(time / 160) % 2 ? '#ff5a5a' : '#c8b8e0', 0.5, 1);
      if (p.slowT > 0) this.wui.text(p.x, p.y - 74, 'SLOWED', 12, '#9ab4ff', 0.5, 1);
      if (p.weakT > 0) this.wui.text(p.x, p.y - (p.slowT > 0 ? 88 : 74), 'WEAKENED', 12, '#d0a0ff', 0.5, 1);
      const charge = WEAPON_BASES[p.weapon.baseId].charge;
      if (p.gunCharge > 0 && charge) {
        const f = Math.min(1, p.gunCharge / charge.time), full = f >= 1;
        g.lineStyle(4, full ? 0xffffff : 0x2ee6d6, 0.9).beginPath();
        g.arc(p.x, p.y - 14, 26, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2).strokePath();
        g.lineStyle(full ? 3 : 1, 0x2ee6d6, full ? 0.6 + Math.sin(time / 40) * 0.3 : 0.35).lineBetween(gx, gy, gx + Math.cos(p.aim) * 700, gy + Math.sin(p.aim) * 700);
      }
      if (p.chargeT > 0) {
        // winding up a chip throw
        const f = Math.min(1, p.chargeT / CHIP_THROW.chargeTime);
        const full = f >= 1;
        g.lineStyle(4, full ? 0xffd23e : 0xffffff, 0.9).beginPath();
        g.arc(p.x, p.y - 14, 30, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2).strokePath();
        let idx = p.chipIdx; while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
        this.wui.image(p.x + Math.cos(p.aim) * 26, p.y - 16 + Math.sin(p.aim) * 16, `chip_${idx}`, full ? 3 + Math.sin(time / 40) * 0.4 : 2, 0xffffff, time / 80);
      }
    });
  }

  private syncEnemies(time: number) {
    this.sync(this.enemyV, this.world.enemies, (e: Enemy) => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1).setScale(S * ENEMIES[e.type].scale),
      spr: this.add.image(0, 0, `char_${e.type}_0`).setOrigin(0.5, 1).setScale(S * ENEMIES[e.type].scale),
    }), (e, v) => {
      const def = ENEMIES[e.type];
      const winding = e.stunT <= 0 && (e.state === 'windup' || e.state.endsWith('Wind'));
      const cantParry = e.state === 'chargeWind' || e.state === 'charge';
      const frame = e.moving ? 1 + (Math.floor(time / 140 + e.id) % 2) : 0;
      const shake = winding || e.state === 'morph' ? Math.sin(time / 18) * 2 : 0;
      const giant = e.type === 'bigpharma' ? (e.phase === 2 ? def.ai.giantScale : e.state === 'morph' ? 1 + (def.ai.giantScale - 1) * Math.min(1, e.stateT / def.ai.morphTime) : 1) : 1;
      const sc = S * def.scale * giant;
      v.spr.setTexture(`char_${e.type}_${frame}`).setPosition(e.x + shake, e.y + 8).setDepth(e.y).setFlipX(e.facing < 0).setScale(sc);
      v.spr.setRotation(e.state === 'dazed' || e.stunT > 0 ? Math.sin(time / 120) * 0.25 : e.state === 'lunge' || e.state === 'charge' || e.state === 'slash' || e.state === 'dart' ? e.facing * 0.3 : e.state === 'spin' ? time / 60 : 0);
      const counter = e.state === 'counter';
      if (counter) v.spr.setTint(0xffe14a).setTintMode(Phaser.TintModes.FILL).setAlpha(0.75 + Math.sin(time / 40) * 0.25);
      else {
        v.spr.setAlpha(e.state === 'blink' ? 0.15 + Math.abs(Math.sin(time / 30)) * 0.3 : e.bossRoom && !this.world.floor.bossAwake ? 0.85 : 1);
        this.flash(v.spr, e.hurtT > 0 || (e.state === 'morph' && Math.floor(time / 60) % 2 === 0),
          e.stunT > 0 ? 0x8ad8ff : cantParry ? 0xd08aff : winding ? 0xff8a8a : e.state === 'dazed' ? 0x9a9aff : e.buffT > 0 && e.type === 'bachelor' ? 0xffd0a0 : e.phase === 2 && (def.boss || def.miniBoss) ? 0xffb4b4 : 0xffffff);
      }
      v.shadow!.setPosition(e.x, e.y + 7).setScale(S * def.scale * giant);
      if ((e.state === 'dart' || e.state === 'slash') && Math.floor(time / 16) % 2 === 0) {
        const ghost = this.add.image(e.x, e.y + 8, `char_${e.type}_1`).setOrigin(0.5, 1).setScale(sc).setFlipX(e.facing < 0).setDepth(e.y - 1).setTint(0xff5a5a).setAlpha(0.45);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
      }
      // labels only for enemies on (or just off) the screen
      const cam = this.cameras.main;
      if (e.x < cam.scrollX - 80 || e.x > cam.scrollX + W + 80 || e.y < cam.scrollY - 80 || e.y > cam.scrollY + H + 160) return;
      const top = e.y + 8 - 26 * sc;
      if (counter) {
        this.wui.g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(time / 50) * 5);
        this.wui.text(e.x, top - 8, 'COUNTER STANCE', 18, '#ffd23e', 0.5, 1);
      } else if (e.stunT > 0) this.wui.text(e.x, top + 2, '★ STUNNED ★', 14, '#8ad8ff', 0.5, 1);
      else if (cantParry) this.wui.text(e.x, top + 4, "!! CAN'T PARRY — DASH !!", 16, '#d08aff', 0.5, 1);
      else if (winding) this.wui.text(e.x, top + 4, '!', 30, '#ff3b3b', 0.5, 1);
      else if (e.state === 'dazed') this.wui.text(e.x, top + 2, '@_@', 14, '#9a9aff', 0.5, 1);
      if (!def.boss) {
        const name = def.miniBoss ? `${def.name} Lv${e.level}` : `Lv${e.level}`;
        this.wui.text(e.x, top - (winding || e.stunT > 0 ? 24 : 2), name, def.miniBoss ? 15 : 12, def.miniBoss ? '#ffd23e' : e.type === 'security' ? '#ff8a8a' : e.type === 'highroller' ? '#ffd23e' : '#d8c8f0', 0.5, 1);
        if (e.hp < e.maxHp) this.wui.bar(e.x - 20, e.y + 14, 40, 4, e.hp / e.maxHp, def.miniBoss ? 0xffd23e : 0xff3b3b);
      }
    });
  }

  /** Warning circles, puddles, gas clouds, laser beams and the sealed boss door. */
  private drawHazards(time: number) {
    const g = this.floorG, w = this.world, f = w.floor;
    g.clear();
    for (const z of w.zones) {
      if (z.delay > 0) {
        const k = Math.max(0, 1 - z.delay / 0.9);
        const col = z.look === 'cloud' ? 0x9aff6a : z.look === 'puddle' ? 0xff5ad1 : 0xff3b3b;
        g.fillStyle(col, 0.12 + k * 0.2).fillCircle(z.x, z.y, z.r);
        g.fillStyle(col, 0.3).fillCircle(z.x, z.y, z.r * k);
        g.lineStyle(3, col, 0.6 + Math.sin(time / 50) * 0.3).strokeCircle(z.x, z.y, z.r);
      } else {
        const col = z.look === 'cloud' ? 0x7ad84a : 0xc84ab0;
        const a = Math.min(1, z.life) * (0.3 + Math.sin(time / 180 + z.id) * 0.06);
        g.fillStyle(col, a).fillCircle(z.x, z.y, z.r);
        g.fillStyle(col, a * 0.8).fillCircle(z.x + Math.sin(time / 300 + z.id) * 10, z.y + Math.cos(time / 260 + z.id) * 8, z.r * 0.7);
        g.lineStyle(2, col, a + 0.2).strokeCircle(z.x, z.y, z.r);
      }
    }
    if (f.gateClosed) for (const i of f.gate) {
      const x = (i % f.w) * TILE, y = Math.floor(i / f.w) * TILE;
      g.fillStyle(0x1a0a12, 1).fillRect(x, y, TILE, TILE);
      for (let k = 0; k < 4; k++) g.fillStyle(k % 2 ? 0xffd23e : 0xc8202e, 1).fillRect(x + 4 + k * 11, y, 7, TILE);
      g.fillStyle(0x5a4a1c, 1).fillRect(x, y + 8, TILE, 5).fillRect(x, y + TILE - 14, TILE, 5);
    }
    const wg = this.wui.g;
    for (const b of w.beams) {
      const o = w.enemies.find((e) => e.id === b.ownerId);
      if (!o) continue;
      const ox = o.x, oy = o.y, ex = ox + Math.cos(b.angle) * b.reach, ey = oy + Math.sin(b.angle) * b.reach;
      if (b.delay > 0) wg.lineStyle(2, 0xff3b3b, 0.35 + Math.abs(Math.sin(time / 60)) * 0.4).lineBetween(ox, oy, ex, ey);
      else {
        wg.lineStyle(b.width + 10, 0xff3b3b, 0.35).lineBetween(ox, oy, ex, ey);
        wg.lineStyle(b.width, 0xff6a4a, 0.85).lineBetween(ox, oy, ex, ey);
        wg.lineStyle(b.width * 0.35, 0xffffff, 0.95).lineBetween(ox, oy, ex, ey);
        wg.fillStyle(0xffffff, 0.9).fillCircle(ex, ey, b.width * 0.6 + Math.sin(time / 30) * 3);
      }
    }
  }

  private syncProjectiles(time: number) {
    const turns = (k: string) => k === 'bullet' || k === 'rail' || k === 'pill' || k === 'shell';
    this.sync(this.projV, this.world.projectiles, (p) => {
      const key = p.kind === 'chip' ? `chip_${p.chipIdx}` : `proj_${p.kind}`;
      const v: View = { spr: this.add.image(p.x, p.y, key).setScale(p.kind === 'rail' ? S * (p.charged ? 1.6 : 1) : p.charged ? S * 1.5 : S) };
      const glow = p.kind === 'reflect' ? 0xffd23e : p.kind === 'curse' ? 0xb04dff : p.kind === 'rail' ? 0x2ee6d6 : p.kind === 'shell' ? 0x35d455 : p.unblockable ? 0xd08aff : p.charged ? CHIP_DENOMS[p.chipIdx].color : null;
      if (glow !== null) v.glow = this.add.image(p.x, p.y, 'fx_glow').setTint(glow).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9);
      return v;
    }, (p, v) => {
      v.spr.setPosition(p.x, p.y - 18).setDepth(p.y + 2);
      v.spr.setRotation(turns(p.kind) ? Math.atan2(p.vy, p.vx) : time / 60);
      if (p.parried) {
        // a shot the player sent back
        v.spr.setTint(0x5af0ff);
        if (!v.glow) v.glow = this.add.image(p.x, p.y, 'fx_glow').setTint(0x5af0ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1);
      }
      v.glow?.setPosition(p.x, p.y - 18).setDepth(p.y + 1);
    });
  }

  private syncPickups(time: number) {
    const me = this.me;
    this.sync(this.pickV, this.world.pickups, (k) => {
      if (k.kind === 'gear') {
        const look = this.gunLook(k.gear!);
        return {
          glow: this.add.image(k.x, k.y, 'fx_glow').setTint(look.glow ?? look.tint).setBlendMode(Phaser.BlendModes.ADD).setScale(look.glow ? 1.6 : 1).setAlpha(look.glow ? 0.9 * look.soft : 0.5),
          spr: this.add.image(k.x, k.y, look.key).setTint(look.tint).setScale(S),
        };
      }
      const key = k.kind === 'chips' ? `chip_${chipIdxForValue(k.value)}` : `pick_${k.kind}`;
      return { shadow: this.add.image(k.x, k.y, 'fx_shadow').setDepth(1).setScale(1.5), spr: this.add.image(k.x, k.y, key).setScale(k.kind === 'chips' ? 2 : S) };
    }, (k, v) => {
      const bob = Math.abs(Math.sin(time / 260 + k.id)) * 6;
      v.spr.setPosition(k.x, k.y - 6 - bob).setDepth(k.y);
      v.shadow?.setPosition(k.x, k.y + 4);
      if (k.age > 34) v.spr.setAlpha(Math.floor(time / 100) % 2 ? 1 : 0.3);
      if (k.kind === 'gear') {
        v.glow!.setPosition(k.x, k.y - 6 - bob).setDepth(k.y - 1).setScale((RARITIES[k.gear!.rarity].glow ? 1.6 : 1) * (1 + Math.sin(time / 180) * 0.12));
        if (Math.hypot(me.x - k.x, me.y - k.y) < 160) {
          const r = RARITIES[k.gear!.rarity];
          this.wui.text(k.x, k.y - 34 - bob, gearName(k.gear!), 14, css(r.color === 0x1a1022 ? 0x8a4dff : r.color), 0.5, 1);
        }
      }
    });
  }

  private syncProps(time: number) {
    for (const wr of this.world.floor.wraps) this.wui.text(wr.tx * TILE + TILE / 2 + (wr.side === 'west' ? 44 : -44), wr.ty * TILE - 4, wr.side === 'west' ? '◄ other side' : 'other side ►', 11, '#2ee6d6', 0.5, 1, 0.7 + Math.sin(time / 200) * 0.3);
    for (const p of this.world.floor.props) {
      const v = this.propV.get(p.id);
      if (!v) continue;
      if (p.kind === 'elevator') {
        v.spr.setTexture(p.open ? 'prop_elevator_open' : 'prop_elevator_closed');
        this.wui.text(p.x, p.y + 30, !p.open ? 'LOCKED' : this.world.floor.def.kind === 'club' ? '$ CASH OUT $' : '▲ UP ▲', 14, p.open ? '#35d455' : '#ff5a5a', 0.5, 0, p.open ? 0.7 + Math.sin(time / 150) * 0.3 : 0.8);
        if (p.open && this.world.floor.def.kind === 'club') this.wui.text(p.x, p.y + 48, 'or KEEP CLIMBING ▲', 12, '#ffd23e', 0.5, 0);
      } else if (p.kind === 'slot') {
        const spinning = (p.spinT ?? 0) > 0;
        v.glow!.setAlpha(spinning ? 0.9 : 0.35 + Math.sin(time / 300 + p.id) * 0.15).setTint(spinning ? [0xffd23e, 0xff5ad1, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xffd23e);
        this.wui.text(p.x, p.y - 84, 'GEAR SLOTS', 12, '#ffd23e', 0.5, 1);
      }
    }
  }

  // ------------------------------------------------------------------ HUD + menus

  private drawHud(time: number, dt: number) {
    const u = this.hud, w = this.world, p = this.me;
    const st = effectiveStats(p.weapon);
    const rar = RARITIES[p.weapon.rarity];
    const rarCss = css(rar.color === 0x1a1022 ? 0x8a4dff : rar.color);
    u.begin();

    if (p.hp < 30 && !p.dead) u.frame(4, 4, W - 8, H - 8, 0xff3b3b, 8, 0.25 + Math.sin(time / 150) * 0.2);

    // health, chips, boost
    u.bar(24, 24, 280, 22, p.hp / p.maxHp, p.hp < 30 ? 0xff3b3b : 0x35d455);
    u.text(164, 35, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 16, '#ffffff', 0.5, 0.5);
    u.image(38, 74, 'chip_5', 3);
    u.text(58, 74, `${p.chips}`, 28, '#ffd23e', 0, 0.5);
    u.text(58 + String(p.chips).length * 17 + 10, 76, 'chips', 14, '#c8b8e0', 0, 0.5);
    let ly = 100;
    if (p.boostStacks > 0) {
      u.text(24, ly, `KILL BOOST x${p.boostStacks}  +speed +fire rate`, 14, '#5af0ff');
      u.bar(24, ly + 22, 200, 4, p.boostT / KILL_REWARD.boostTime, 0x5af0ff);
      ly += 44;
    }
    if (p.classId === 'jimmy') {
      // buzz, and the craving clock
      const cap = Math.max(p.buzz, w.floor.enemyTotal), fight = w.floor.def.kind === 'fight';
      u.text(24, ly, `BUZZ ${p.buzz}${fight ? ' / ' + cap : ''}   +${Math.round(p.buzz * JIMMY.damagePerBuzz * 100)}% damage  +${Math.round(p.buzz * JIMMY.fireRatePerBuzz * 100)}% fire rate  +${Math.round(p.buzz * JIMMY.speedPerBuzz * 100)}% speed`, 14, '#9aff6a');
      ly += 22;
      if (p.withdrawal) { u.text(24, ly, 'WITHDRAWAL — slow, weak and fragile until your next kill', 14, Math.floor(time / 160) % 2 ? '#ff5a5a' : '#ffffff'); ly += 22; }
      else if (fight) {
        const k = p.cravingT / JIMMY.cravingTime, low = p.cravingT < 6;
        u.bar(24, ly + 4, 200, 8, k, low ? (Math.floor(time / 120) % 2 ? 0xff3b3b : 0xffd23e) : 0x9aff6a);
        u.text(236, ly + 8, `next kill within ${p.cravingT.toFixed(0)}s${w.floor.bossAwake && !w.floor.objectiveDone ? '  (slowed: boss fight)' : p.menu ? '  (paused: menu)' : ''}`, 12, low ? '#ff8a8a' : '#c8b8e0', 0, 0.5);
        ly += 22;
      } else { u.text(24, ly, 'No cravings on this floor. Relax.', 12, '#c8b8e0'); ly += 20; }
    }
    if (p.inSafeRoom) { u.text(24, ly, 'SAFE ROOM — nothing can hurt you in here', 14, '#35d455'); ly += 22; }
    if (p.slowT > 0) { u.text(24, ly, `SLOWED ${p.slowT.toFixed(1)}s`, 14, '#9ab4ff'); ly += 20; }
    if (p.weakT > 0) { u.text(24, ly, `WEAKENED ${p.weakT.toFixed(1)}s — your hits do less`, 14, '#d0a0ff'); ly += 20; }
    const drainer = w.floor.bossAwake ? w.enemies.find((e) => e.type === 'speeddealer') : undefined;
    if (drainer) {
      const ai = ENEMIES.speeddealer.ai, rate = Math.round(Math.min(ai.drainMax, ai.drainStart + ai.drainGrowth * w.floor.fightT));
      u.text(24, ly, `THE HOUSE IS TAKING YOUR CHIPS: -${rate} a second`, 14, Math.floor(time / 200) % 2 ? '#ff5a5a' : '#ffd23e');
    }

    // jackpot meter
    const jf = w.jackpot.value / w.jackpot.target;
    u.bar(440, 24, 400, 18, jf, [0xff5ad1, 0xffd23e, 0x2ee6d6][Math.floor(time / 200) % 3], 0x2a0a1c);
    u.text(640, 33, `JACKPOT  ${Math.floor(w.jackpot.value)} / ${w.jackpot.target}`, 14, '#ffffff', 0.5, 0.5);
    if (p.jackpotT > 0) u.text(640, 52, `★ 7 7 7 — EVERY HIT IS A JACKPOT — ${p.jackpotT.toFixed(1)}s ★`, 18, Math.floor(time / 100) % 2 ? '#ffd23e' : '#ffffff', 0.5, 0);

    // floor + objective
    u.text(W - 24, 20, w.floor.def.title, 16, '#ffffff', 1, 0);
    const isFight = w.floor.def.kind === 'fight';
    const done = w.floor.objectiveDone && isFight;
    const roomLeft = w.enemies.filter((e) => e.bossRoom).length;
    const goal = !isFight ? w.floor.def.objective
      : done ? 'Boss room cleared! Elevator unlocked at the top ▲'
      : w.floor.bossAwake ? `Clear the BOSS ROOM — ${roomLeft} left in there`
      : this.bossFound ? 'Clear the BOSS ROOM (red on the map) to unlock the elevator'
      : 'Find the BOSS ROOM and clear it to unlock the elevator';
    u.text(W - 24, 44, goal, 14, done ? '#35d455' : '#ffd23e', 1, 0);
    this.drawMinimap(time, dt);

    // weapons: the one in your hands, and the one in your other slot
    const look = this.gunLook(p.weapon);
    const charge = WEAPON_BASES[p.weapon.baseId].charge;
    u.image(60, H - 92, look.key, 5, look.tint);
    u.text(110, H - 122, gearName(p.weapon), 18, rarCss);
    u.text(110, H - 98, p.reloadT > 0 ? (p.scrounging ? 'SCROUNGING AMMO...' : 'RELOADING...') : `${p.mag} / ${p.reserve}`, 26, p.mag === 0 ? '#ff5a5a' : '#ffffff');
    if (charge && p.reloadT <= 0) u.text(250, H - 92, p.gunCharge > 0 ? (p.gunCharge >= charge.time ? 'FULL CHARGE — RELEASE!' : 'CHARGING...') : 'hold to charge', 12, p.gunCharge >= charge.time ? '#ffffff' : '#2ee6d6');
    u.text(24, H - 62, st.broken ? 'BROKEN! half damage' : 'DURABILITY', 12, st.broken ? '#ff5a5a' : '#c8b8e0');
    u.bar(170, H - 58, 150, 6, p.weapon.durability / GEAR_TUNING.maxDurability, p.weapon.durability < 25 ? 0xff3b3b : 0xc8c8d0);
    if (p.stash) {
      const sl = this.gunLook(p.stash), sr = RARITIES[p.stash.rarity];
      u.image(42, H - 28, sl.key, 3, sl.tint);
      u.text(74, H - 36, `[Q] ${gearName(p.stash)}  ${p.stash.mag}/${p.stash.reserve}`, 13, css(sr.color === 0x1a1022 ? 0x8a4dff : sr.color));
    } else u.text(24, H - 36, '[Q] second slot: empty', 12, '#7a6a90');

    // dash and parry
    const pip = (x: number, label: string, cd: number, max: number, color: number) => {
      const readyNow = cd <= 0;
      u.bar(x, H - 30, 110, 8, readyNow ? 1 : 1 - cd / max, readyNow ? color : 0x6a6a7a);
      u.text(x + 55, H - 46, label, 12, readyNow ? css(color) : '#7a6a90', 0.5, 0.5);
    };
    pip(470, 'SHIFT  dash', p.dashCd, DASH.cooldown, 0x5af0ff);
    if (p.classId === 'slick') {
      if (p.focusOn) { u.bar(700, H - 30, 110, 8, p.parryT / Math.max(0.01, p.focusMax), 0xffd23e); u.text(755, H - 46, `FOCUS  ${p.parryT.toFixed(1)}s`, 12, '#ffd23e', 0.5, 0.5); }
      else pip(700, 'SPACE  focus', p.parryCd, p.parryCdMax, 0xffd23e);
      // the count, and how to spend it
      const has = p.count > 0;
      u.text(640, H - 96, `COUNT ${p.count} / ${SLICK.maxCount}`, 20, has ? '#ffd23e' : '#7a6a90', 0.5, 0.5);
      u.bar(540, H - 80, 200, 6, p.count / SLICK.maxCount, 0xffd23e);
      u.text(640, H - 64, 'hold F: burst      hold G: heal', 12, has ? '#ffffff' : '#7a6a90', 0.5, 0.5);
      if (w.floor.def.kind === 'fight') {
        const heat = p.focusUses % SLICK.heatLimit, hot = heat >= SLICK.heatLimit - 2;
        u.text(830, H - 46, 'HEAT', 12, hot ? '#ff5a5a' : '#c8b8e0', 0, 0.5);
        for (let i = 0; i < SLICK.heatLimit; i++) u.rect(830 + i * 9, H - 32, 7, 10, i < heat ? (hot ? 0xff3b3b : 0xffa23e) : 0x2a2030);
        u.text(830, H - 14, `next focus lasts ${Math.max(SLICK.focusMinTime, SLICK.focusTime - SLICK.focusShrink * p.focusUses).toFixed(1)}s`, 11, '#c8b8e0', 0, 0.5);
      }
    } else pip(700, 'SPACE  parry', p.parryCd, p.parryCdMax, 0xffffff);

    // chip selector
    u.text(W - 24, H - 96, 'RIGHT CLICK: throw chip   WHEEL / C: pick chip', 12, '#c8b8e0', 1, 0);
    CHIP_DENOMS.forEach((d, i) => {
      const x = W - 24 - (CHIP_DENOMS.length - 1 - i) * 52 - 20, sel = i === p.chipIdx, can = p.chips >= d.value;
      if (sel) u.frame(x - 24, H - 74, 48, 60, 0xffd23e, 2);
      u.image(x, H - 52, `chip_${i}`, sel ? 4 : 3, can ? 0xffffff : 0x555555);
      u.text(x, H - 30, `${d.value}`, 12, can ? '#ffffff' : '#666677', 0.5, 0);
    });

    // boss / mini boss health
    const boss = w.floor.bossAwake ? w.enemies.find((e) => e.bossRoom && (ENEMIES[e.type].boss || ENEMIES[e.type].miniBoss)) : undefined;
    if (boss) {
      u.bar(340, 84, 600, 14, boss.hp / boss.maxHp, ENEMIES[boss.type].boss ? 0xff3b3b : 0xffd23e);
      u.text(640, 102, ENEMIES[boss.type].name + (boss.stunT > 0 ? '  — STUNNED' : boss.phase === 2 ? '  — ENRAGED' : ''), 16, boss.stunT > 0 ? '#8ad8ff' : '#ffffff', 0.5, 0);
    }

    // pointers to things off screen
    const br = w.floor.bossRoom;
    if (br && this.bossFound && !w.floor.objectiveDone && !w.floor.bossAwake) this.edgeArrow(br.doorX, br.doorY, 'BOSS ROOM', 0xff3b3b);
    const el = w.floor.props.find((q) => q.kind === 'elevator');
    if (el?.open && w.status === 'playing') this.edgeArrow(el.x, el.y, 'ELEVATOR', 0x35d455);

    // prompt / menus
    if (p.menu?.kind === 'slot') this.drawSlotMenu(time, dt);
    else if (p.menu?.kind === 'cashier') this.drawCashierMenu();
    else if (p.menu?.kind === 'blackjack') this.drawBlackjackMenu();
    else if (p.menu?.kind === 'elevator') this.drawElevatorMenu();
    else if (!p.dead) {
      const t = interactTarget(w, p);
      if (t) u.text(640, H - 150, `[E] ${t.label}`, t.gearPickupId !== undefined ? 16 : 22, '#ffffff', 0.5, 0.5);
      // standing on a gun: show what it is, so you can compare before swapping
      const floorGun = t?.gearPickupId !== undefined ? w.pickups.find((k) => k.id === t.gearPickupId)?.gear : undefined;
      if (floorGun && !this.paused) this.gearCard(W - 364, 250, 340, floorGun, 'ON THE FLOOR');
    }

    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const a = p.menu || this.paused ? 0 : Math.min(1, this.banner.t * 2);
      u.text(640, 190, this.banner.text, 54, this.banner.color, 0.5, 0.5, a);
      if (this.banner.sub) u.text(640, 236, this.banner.sub, 20, '#ffffff', 0.5, 0.5, a);
    }
    if (p.dead) u.text(640, 320, 'BUSTED', 72, '#ff3b3b', 0.5, 0.5);
    if (this.paused) this.drawPause();
    u.end();
  }

  /** A card listing everything about one gun: how it plays, its numbers and its traits. */
  private gearCard(x: number, y: number, wd: number, g: Gear, title: string) {
    const u = this.hud, rar = RARITIES[g.rarity], st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
    const col = rar.color === 0x1a1022 ? 0x8a4dff : rar.color;
    const traits = g.slots.filter((t): t is string => t !== null);
    const empty = g.slots.length - traits.length;
    const h = 236 + (traits.length + (empty ? 1 : 0)) * 18;
    u.panel(x, y, wd, h, col);
    u.text(x + 14, y + 10, title, 12, '#c8b8e0');
    const look = this.gunLook(g);
    u.image(x + wd - 50, y + 34, look.key, 4, look.tint);
    u.text(x + 14, y + 28, gearName(g), 18, css(col));
    // the blurb, wrapped by hand
    const words = base.blurb.split(' '); let line = '', ty = y + 56;
    for (const wd2 of words) { if ((line + ' ' + wd2).length > Math.floor((wd - 28) / 7.3)) { u.text(x + 14, ty, line, 12, '#ffffff'); ty += 15; line = wd2; } else line = line ? line + ' ' + wd2 : wd2; }
    u.text(x + 14, ty, line, 12, '#ffffff');
    const rows: [string, string][] = [
      ['Damage', `${st.damage.toFixed(1)}${st.pellets > 1 ? ' x' + st.pellets : ''}${base.burst ? ' x' + base.burst.count + ' burst' : ''}`],
      ['Fire rate', `${st.fireRate.toFixed(1)} / s`],
      ['Magazine', `${st.magSize}   (spare ${g.reserve})`],
      ['Reload', `${st.reloadTime.toFixed(2)} s`],
      ['Range', `${Math.round(st.bulletSpeed * st.range)}`],
      ['Durability', `${Math.round(g.durability)}%`],
      ['Features', `${g.featureLevel}`],
    ];
    let ry = y + 106;
    for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 120, ry, val, 13, '#ffffff'); ry += 17; }
    ry += 4;
    for (const t of traits) { const d = TRAITS[t]; u.text(x + 14, ry, `${d.name}: ${d.desc}`, 12, css(d.color === 0xffffff ? 0xe8e8f0 : d.color)); ry += 18; }
    if (empty) u.text(x + 14, ry, `${empty} empty trait slot${empty > 1 ? 's' : ''}`, 12, '#7a6a90');
  }

  /** The pause screen: both guns in full, and the controls. */
  private drawPause() {
    const u = this.hud, p = this.me;
    u.rect(0, 0, W, H, 0x05030a, 0.82);
    u.text(640, 40, 'PAUSED', 44, '#ffd23e', 0.5, 0.5);
    u.text(640, 78, 'Esc, P or Tab to carry on', 14, '#c8b8e0', 0.5, 0.5);
    this.gearCard(60, 104, 360, p.weapon, 'IN YOUR HANDS');
    if (p.stash) this.gearCard(460, 104, 360, p.stash, 'SECOND SLOT — press Q to switch');
    else { u.panel(460, 104, 360, 120, 0x4a4a5a); u.text(640, 164, 'SECOND SLOT: EMPTY\nThe next gun you pick up goes here.', 14, '#7a6a90', 0.5, 0.5); }
    const cx = 860;
    u.panel(cx, 104, 360, 430, 0x5af0ff);
    u.text(cx + 14, 114, 'CONTROLS', 12, '#c8b8e0');
    const rows: [string, string][] = [
      ['W A S D', 'move'], ['Mouse', 'aim'], ['Left click', 'shoot (hold to charge the Neon Rail)'], ['R', 'reload'],
      ['Shift', 'dash — you cannot be hurt mid-dash'],
      ...(p.classId === 'slick' ? [['Space', 'FOCUS — a ring that soaks up shots'], ['Hold F / G', 'spend your count: burst / heal']] as [string, string][] : [['Space', 'parry — press just before a hit lands']] as [string, string][]),
      ['Q', 'switch gun'],
      ['Right click', 'throw a chip (hold to wind up)'], ['Wheel / C', 'pick which chip'], ['E', 'use / pick up'],
      ['Esc / P / Tab', 'pause, and see your guns'], ['M', 'sound on / off'],
    ];
    rows.forEach(([k, v], i) => { u.text(cx + 14, 140 + i * 26, k, 13, '#5af0ff'); u.text(cx + 130, 140 + i * 26, v, 12, '#ffffff'); });
    const tip = p.classId === 'slick' ? 'FOCUS lasts up to 4 seconds but gets shorter\neach use on a floor, and a miss means a long\nwait. Overuse it and security comes for you.'
      : p.classId === 'jimmy' ? 'Every kill adds BUZZ; every hit you take knocks\nsome off. Too long without a kill = WITHDRAWAL:\nhalf your buzz gone, weak until the next kill.'
      : 'PARRY sends shots back 5x harder and stuns\nanyone who swings at you. Purple attacks\ncannot be parried: dash instead.';
    u.text(cx + 14, 470, tip, 12, '#ffd23e');
    if (feedbackReady() && !feedbackOpen() && u.button(540, 596, 200, 40, 'SEND FEEDBACK', true, 0x2ee6d6)) openFeedback(this.game);
    u.text(640, 560, `${CLASSES[p.classId].name} — ${CLASSES[p.classId].className}: ${CLASSES[p.classId].blurb}`, 14, '#ffffff', 0.5, 0.5);
  }

  private edgeArrow(wx: number, wy: number, label: string, color: number) {
    const cam = this.cameras.main, u = this.hud;
    const sx = wx - cam.scrollX, sy = wy - cam.scrollY;
    if (sx > 40 && sx < W - 40 && sy > 40 && sy < H - 40) return;
    const a = Math.atan2(sy - H / 2, sx - W / 2);
    const k = Math.min((W / 2 - 70) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 130) / Math.abs(Math.sin(a) || 1e-6));
    const x = W / 2 + Math.cos(a) * k, y = H / 2 + Math.sin(a) * k;
    u.g.fillStyle(color, 0.95).fillTriangle(
      x + Math.cos(a) * 16, y + Math.sin(a) * 16,
      x + Math.cos(a + 2.5) * 12, y + Math.sin(a + 2.5) * 12,
      x + Math.cos(a - 2.5) * 12, y + Math.sin(a - 2.5) * 12);
    u.text(x - Math.cos(a) * 14, y - Math.sin(a) * 14 - 16, label, 12, css(color), 0.5, 0.5);
  }

  private drawSlotMenu(time: number, dt: number) {
    const u = this.hud, p = this.me;
    const prop = this.world.floor.props.find((q) => q.id === p.menu!.propId)!;
    const g = p.weapon, rar = RARITIES[g.rarity], st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
    const rarCol = rar.color === 0x1a1022 ? 0x8a4dff : rar.color;
    const spinning = (prop.spinT ?? 0) > 0;
    const elapsed = GEAR_TUNING.spinTime - (prop.spinT ?? 0);
    const X = 320, Y = 84, PW = 640, PH = 540;
    const toggle = (what: 'slot' | 'line', index: number) => { if (!spinning) this.actions.push({ type: 'lock', what, index }); };
    const over = (x: number, y: number, w2: number, h2: number) => u.mx >= x && u.mx <= x + w2 && u.my >= y && u.my <= y + h2;
    u.panel(X, Y, PW, PH, spinning ? [0xffd23e, 0xff5ad1, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xffd23e);
    u.text(640, Y + 26, '★  GEAR SLOT MACHINE  ★', 26, '#ffd23e', 0.5, 0.5);

    // the gear "on the screen"
    const look = this.gunLook(g);
    u.rect(X + 24, Y + 52, 150, 84, 0x05030a);
    u.frame(X + 24, Y + 52, 150, 84, rarCol, 2);
    u.image(X + 99, Y + 94, look.key, 6, look.tint);
    u.text(X + 190, Y + 54, gearName(g), 24, css(rarCol));
    u.text(X + 190, Y + 86, `Worth ${rar.chipValue} chips    Features: ${g.featureLevel}`, 14, '#c8b8e0');
    u.text(X + 190, Y + 108, `Durability ${Math.round(g.durability)}%`, 14, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');

    // reels: one per trait slot
    u.text(X + 24, Y + 150, 'TRAIT REELS', 14, '#ffffff');
    let hint = '';
    const n = g.slots.length, rw = 92, gap = 8, x0 = 640 - (n * rw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const rx = x0 + i * (rw + gap), ry = Y + 174;
      const stopped = !spinning || !!g.lockSlots[i] || elapsed > GEAR_TUNING.spinTime * (0.35 + (0.55 * (i + 1)) / n);
      const id = !stopped ? TRAIT_IDS[Math.floor(time / 55 + i * 7) % TRAIT_IDS.length] : spinning && prop.pending ? prop.pending.slots[i] : g.slots[i];
      const locked = !!g.lockSlots[i], hot = over(rx, ry, rw, 110);
      u.rect(rx, ry, rw, 86, locked ? 0xd8e8f0 : 0xf6f0e0);
      u.frame(rx, ry, rw, 86, locked ? 0x2e8ae6 : stopped ? 0xffd23e : 0x8a6a1c, locked ? 5 : 3);
      u.text(rx + rw / 2, ry + 98, locked ? `[${i + 1}] LOCKED` : `[${i + 1}] lock`, 12, locked ? '#5ab4ff' : hot ? '#ffffff' : '#9a8aa8', 0.5, 0.5);
      if (hot && u.click) toggle('slot', i);
      if (id) {
        const t = TRAITS[id];
        u.text(rx + rw / 2, ry + 30 + (stopped ? 0 : ((time / 3) % 30) - 15), t.symbol, 28, css(t.color === 0xffffff ? 0x444455 : t.color), 0.5, 0.5);
        // the name on a dark strip, so it reads clearly
        if (stopped) { u.rect(rx + 3, ry + 58, rw - 6, 22, 0x1a1024); u.text(rx + rw / 2, ry + 69, t.name, t.name.length > 9 ? 11 : 13, '#ffffff', 0.5, 0.5); }
        if (stopped && hot) hint = `${t.name}: ${t.desc}`;
      } else u.text(rx + rw / 2, ry + 43, 'empty', 14, '#9a8aa8', 0.5, 0.5);
    }

    // lines: one per stat
    u.text(X + 24, Y + 292, 'STAT LINES', 14, '#ffffff');
    const labels = { damage: 'DAMAGE', fireRate: 'FIRE RATE', magSize: 'MAGAZINE', reloadTime: 'RELOAD' };
    const values = {
      damage: `${st.damage.toFixed(1)}${base.pellets > 1 ? ' x' + base.pellets : ''}`, fireRate: `${st.fireRate.toFixed(1)}/s`,
      magSize: `${st.magSize}`, reloadTime: `${st.reloadTime.toFixed(2)}s`,
    };
    STAT_LINES.forEach((s, i) => {
      const ly = Y + 316 + i * 28;
      const locked = g.lockLines.includes(s), live = spinning && !locked;
      const frac = live ? (Math.sin(time / 40 + i * 2) + 1) / 2 : (g.rolls[s] - GEAR_TUNING.rollMin) / (GEAR_TUNING.rollMax - GEAR_TUNING.rollMin);
      u.text(X + 24, ly, labels[s], 14, locked ? '#5ab4ff' : '#c8b8e0');
      u.bar(X + 150, ly + 4, 250, 10, frac, locked ? 0x2e8ae6 : live ? 0xff5ad1 : frac > 0.66 ? 0x35d455 : frac > 0.33 ? 0xffd23e : 0xff5a5a);
      u.text(X + 416, ly, live ? '? ? ?' : values[s], 14, '#ffffff');
      const key = ['7', '8', '9', '0'][i], hot = over(X + 500, ly - 4, 120, 24);
      u.rect(X + 500, ly - 3, 116, 22, locked ? 0x16364f : hot ? 0x4a2f66 : 0x2b1d3a);
      u.frame(X + 500, ly - 3, 116, 22, locked ? 0x2e8ae6 : 0x6a5a80, 2);
      u.text(X + 558, ly + 8, locked ? `[${key}] LOCKED` : `[${key}] lock`, 12, locked ? '#5ab4ff' : '#ffffff', 0.5, 0.5);
      if (hot && u.click) toggle('line', i);
    });

    const cost = spinCost(g), locks = lockCount(g);
    u.text(640, Y + 436, hint ? hint : locks ? `${locks} locked: spin price x${Math.pow(GEAR_TUNING.lockCostMult, locks).toFixed(2)}.  Locked reels and lines stay as they are.` : `Click a reel or a line (or press its number) to LOCK it. Each lock makes the spin cost x${GEAR_TUNING.lockCostMult}.`, 12, locks ? '#5ab4ff' : '#c8b8e0', 0.5, 0.5).setColor(hint ? '#ffffff' : locks ? '#5ab4ff' : '#c8b8e0');
    if (u.button(X + 170, Y + 452, 300, 46, spinning ? 'SPINNING...' : `[F] SPIN — ${cost} chips`, !spinning && p.chips >= cost)) this.actions.push({ type: 'spin' });
    u.text(640, Y + 516, !spinning && prop.lastFeature ? '★ FEATURE HIT! +1 slot, better stats, higher rarity ★' : `You have ${p.chips} chips.   FEATURE chance ${(featureChance(g) * 100).toFixed(1)}%: +1 slot, +stats, +rarity.   [E] close`, 12, !spinning && prop.lastFeature ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);

    if (spinning) { this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 0.07; playSound(this, 'spinTick'); } }
  }

  private drawMinimap(time: number, dt: number) {
    const g = this.miniG, w = this.world, f = w.floor, p = this.me, u = this.hud;
    g.clear();
    this.miniImg?.setVisible(!this.paused);
    if (!this.miniImg || this.paused) return;
    this.exploreT -= dt;
    if (this.exploreT <= 0) { this.exploreT = 0.15; this.explore(); }
    const x0 = this.miniImg.x, y0 = this.miniImg.y, k = 2 / TILE;
    u.rect(x0 - 3, y0 - 3, f.w * 2 + 6, f.h * 2 + 6, 0x05030a, 0.7);
    u.frame(x0 - 3, y0 - 3, f.w * 2 + 6, f.h * 2 + 6, 0x4a2f66, 2);
    const seen = (x: number, y: number) => this.explored[Math.floor(y / TILE) * f.w + Math.floor(x / TILE)] === 1;
    const dot = (x: number, y: number, size: number, color: number) => g.fillStyle(color, 1).fillRect(x0 + x * k - size / 2, y0 + y * k - size / 2, size, size);
    for (const q of f.props) {
      if (q.kind === 'slot' && seen(q.x, q.y)) dot(q.x, q.y, 4, 0xffd23e);
      else if (q.kind === 'elevator') dot(q.x, q.y + 30, 6, q.open ? 0x35d455 : 0x8a8a9a);
    }
    for (const e of w.enemies) if (seen(e.x, e.y)) dot(e.x, e.y, e.bossRoom && (ENEMIES[e.type].boss || ENEMIES[e.type].miniBoss) ? 6 : 3, e.type === 'security' ? 0xff9a2e : 0xff3b3b);
    if (Math.floor(time / 250) % 2) dot(p.x, p.y, 5, 0xffffff); else dot(p.x, p.y, 5, 0x5af0ff);
    const left = w.enemies.length;
    u.text(x0 + f.w, y0 + f.h * 2 + 8, `Enemies left on this floor: ${left}`, 12, left ? '#ff8a8a' : '#35d455', 0.5, 0);
  }

  private drawBlackjackMenu() {
    const u = this.hud, p = this.me, h = p.bj;
    const X = 340, Y = 110, PW = 600, PH = 470;
    u.panel(X, Y, PW, PH, 0x35d455);
    u.text(640, Y + 26, '♠ ♥  BLACKJACK  ♦ ♣', 26, '#35d455', 0.5, 0.5);
    u.text(640, Y + 54, 'Closest to 21 wins. Dealer stands on 17. Blackjack pays 3 to 2.', 12, '#c8b8e0', 0.5, 0.5);
    const playing = !!h && h.phase === 'player';
    const cards = (list: number[], y: number, hideSecond: boolean) => {
      const x0 = 640 - (list.length * 58 - 8) / 2;
      list.forEach((card, i) => {
        const cx = x0 + i * 58;
        if (hideSecond && i === 1) { u.rect(cx, y, 50, 70, 0x7a1030); u.frame(cx, y, 50, 70, 0xffd23e, 2); u.text(cx + 25, y + 35, '?', 28, '#ffd23e', 0.5, 0.5); return; }
        const rank = card % 13, suit = Math.floor(card / 13);
        u.rect(cx, y, 50, 70, 0xf6f0e0); u.frame(cx, y, 50, 70, 0x2a1a3a, 2);
        const red = suit === 1 || suit === 2;
        u.text(cx + 25, y + 24, ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][rank], 24, red ? '#c8202e' : '#2a2a33', 0.5, 0.5);
        u.text(cx + 25, y + 52, ['♠', '♥', '♦', '♣'][suit], 22, red ? '#c8202e' : '#2a2a33', 0.5, 0.5);
      });
    };
    if (h) {
      u.text(640, Y + 80, playing ? 'DEALER' : `DEALER — ${handValue(h.dealer)}`, 14, '#ffffff', 0.5, 0.5);
      cards(h.dealer, Y + 92, playing);
      u.text(640, Y + 184, `YOU — ${handValue(h.player)}`, 14, '#ffffff', 0.5, 0.5);
      cards(h.player, Y + 196, false);
      if (!playing) {
        const msg = { blackjack: `BLACKJACK! You win ${h.payout - h.bet} chips`, win: `YOU WIN ${h.payout - h.bet} chips`, push: 'PUSH — bet returned', lose: `Dealer wins. You lose ${h.bet} chips`, bust: `BUST! You lose ${h.bet} chips`, '': '' }[h.result];
        u.text(640, Y + 292, msg, 22, h.result === 'lose' || h.result === 'bust' ? '#ff5a5a' : h.result === 'push' ? '#ffffff' : '#ffd23e', 0.5, 0.5);
      } else u.text(640, Y + 292, `Bet on the table: ${h.bet} chips`, 16, '#ffd23e', 0.5, 0.5);
    } else u.text(640, Y + 180, 'Pick your bet and deal.', 20, '#ffffff', 0.5, 0.5);

    const act = (move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown') => this.actions.push({ type: 'blackjack', move });
    const by = Y + 330;
    if (playing && h) {
      if (u.button(X + 40, by, 160, 46, '[1] HIT', true, 0x35d455)) act('hit');
      if (u.button(X + 220, by, 160, 46, '[2] STAND', true, 0x35d455)) act('stand');
      if (u.button(X + 400, by, 160, 46, '[3] DOUBLE', h.player.length === 2 && p.chips >= h.bet, 0x35d455)) act('double');
    } else {
      const bet = currentBet(p);
      if (u.button(X + 40, by, 60, 46, '[Z] −', p.bjBetIdx > 0, 0x35d455)) act('betDown');
      u.text(X + 170, by + 23, `BET ${bet}`, 22, '#ffd23e', 0.5, 0.5);
      if (u.button(X + 240, by, 60, 46, '[X] +', p.bjBetIdx < BLACKJACK.bets.length - 1, 0x35d455)) act('betUp');
      if (u.button(X + 330, by, 230, 46, '[F] DEAL', p.chips >= bet, 0x35d455)) act('deal');
    }
    u.text(640, Y + PH - 50, `You have ${p.chips} chips`, 16, '#ffd23e', 0.5, 0.5);
    u.text(640, Y + PH - 22, '[E] leave the table (walking away mid-hand counts as standing)', 12, '#c8b8e0', 0.5, 0.5);
  }

  /** The Ballers Club elevator: end the run here, or carry on into endless mode. */
  private drawElevatorMenu() {
    const u = this.hud, w = this.world;
    const X = 340, Y = 210, PW = 600, PH = 270;
    u.panel(X, Y, PW, PH, 0xffd23e);
    u.text(640, Y + 30, 'THE ELEVATOR', 24, '#ffd23e', 0.5, 0.5);
    u.text(640, Y + 62, `You are on floor ${w.floorIndex + 1}. The house always has more floors.`, 14, '#c8b8e0', 0.5, 0.5);
    if (u.button(X + 40, Y + 90, PW - 80, 48, '[1] CASH OUT — end the run a winner', true, 0x35d455)) this.actions.push({ type: 'elevator', choice: 'cashOut' });
    if (u.button(X + 40, Y + 152, PW - 80, 48, `[2] KEEP CLIMBING — floor ${w.floorIndex + 2}, everything stronger`, true, 0xff5a5a)) this.actions.push({ type: 'elevator', choice: 'climb' });
    u.text(640, Y + 222, 'Climbing keeps your guns, chips and health. Enemies get tougher every ten floors.', 12, '#c8b8e0', 0.5, 0.5);
    u.text(640, Y + PH - 16, '[E] close', 12, '#c8b8e0', 0.5, 0.5);
  }

  private drawCashierMenu() {
    const u = this.hud, p = this.me, st = effectiveStats(p.weapon);
    const X = 380, Y = 170, PW = 520, PH = 340;
    u.panel(X, Y, PW, PH, 0x35d455);
    u.text(640, Y + 28, 'CASHIER — chips for goods', 24, '#35d455', 0.5, 0.5);
    u.text(640, Y + 60, `You have ${p.chips} chips`, 16, '#ffd23e', 0.5, 0.5);
    const rep = repairCost(p.weapon);
    const rows: [string, string, 'health' | 'ammo' | 'repair', boolean][] = [
      [`[1] Health +${CASHIER.healthAmount} — ${CASHIER.healthPrice} chips`, `HP ${Math.ceil(p.hp)}/${p.maxHp}`, 'health', p.chips >= CASHIER.healthPrice && p.hp < p.maxHp],
      [`[2] Ammo +${st.magSize * CASHIER.ammoMags} — ${CASHIER.ammoPrice} chips`, `spare ammo ${p.reserve}`, 'ammo', p.chips >= CASHIER.ammoPrice],
      [`[3] Repair gun — ${rep} chips`, `durability ${Math.round(p.weapon.durability)}%`, 'repair', rep > 0 && p.chips >= rep],
    ];
    rows.forEach(([label, info, item, ok], i) => {
      const by = Y + 90 + i * 72;
      if (u.button(X + 40, by, PW - 80, 44, label, ok, 0x35d455)) this.actions.push({ type: 'buy', item });
      u.text(640, by + 56, info, 12, '#c8b8e0', 0.5, 0.5);
    });
    u.text(640, Y + PH - 18, '[E] close', 12, '#c8b8e0', 0.5, 0.5);
  }
}
