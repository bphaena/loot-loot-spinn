// Shows the simulation on screen and feeds it the local player's input.
// All game RULES live in src/sim — this file only draws and listens.

import Phaser from 'phaser';
import { assetImage, createAssets, playSound, toggleMute } from '../assets/loader';
import { BLACKJACK, CASHIER, CHIP_DENOMS, CHIP_THROW, KILL_REWARD, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { THEMES } from '../data/floors';
import { RARITIES, RARITY_CHIPPY } from '../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, WEAPON_BASES } from '../data/weapons';
import { currentBet, handValue } from '../sim/blackjack';
import { effectiveStats, gearName, spinCost } from '../sim/gear';
import { chipIdxForValue, createWorld, enterFloor, interactTarget, repairCost, step, STEP } from '../sim/sim';
import { T_BATH, T_BOSS, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Action, type Enemy, type Gear, type InputCmd, type Player, type Prop, type SimEvent, type World } from '../sim/types';
import type { EndData } from './EndScene';
import { css, FONT, Ui } from './ui';

const S = 3; // every art pixel is drawn 3x3 on screen
const W = 1280, H = 720;
type Img = Phaser.GameObjects.Image;
interface View { spr: Img; shadow?: Img; glow?: Img; gun?: Img; aura?: Img }

export class GameScene extends Phaser.Scene {
  world!: World;
  private localId = 0;
  private acc = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private edges = { jump: false, reload: false, interact: false, chipNext: false, chipPrev: false };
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

  create() {
    createAssets(this);
    this.enemyV = new Map(); this.playerV = new Map(); this.projV = new Map(); this.pickV = new Map(); this.propV = new Map();
    this.floorImg = undefined; this.acc = 0; this.ended = false; this.actions = []; this.snapCamera = true;
    this.cameras.main.setBackgroundColor('#0b0710');
    this.world = createWorld((Math.random() * 2 ** 31) | 0);
    this.hud = new Ui(this, 100000, 0);
    this.wui = new Ui(this, 90000, 1);
    this.miniImg = undefined; this.miniTex = undefined;
    this.miniG = this.add.graphics().setDepth(100000.7).setScrollFactor(0);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.mouse?.disableContextMenu();
    // one-shot key presses (listening to the key event itself means even a very quick tap is never missed)
    const press = (key: string, fn: () => void) => this.input.keyboard!.on(`keydown-${key}`, (ev: KeyboardEvent) => { if (!ev.repeat) fn(); });
    press('SPACE', () => { this.edges.jump = true; });
    press('R', () => { this.edges.reload = true; });
    press('E', () => { this.edges.interact = true; });
    press('Q', () => { this.edges.chipNext = true; });
    // menu keys do different things depending on which menu is open
    const menuKey = (slot: Action | null, cashier: Action | null, blackjack: Action | null) => () => {
      const kind = this.me.menu?.kind;
      const a = kind === 'slot' ? slot : kind === 'cashier' ? cashier : kind === 'blackjack' ? blackjack : null;
      if (a) this.actions.push(a);
    };
    press('F', menuKey({ type: 'spin' }, null, { type: 'blackjack', move: 'deal' }));
    press('ONE', menuKey(null, { type: 'buy', item: 'health' }, { type: 'blackjack', move: 'hit' }));
    press('TWO', menuKey(null, { type: 'buy', item: 'ammo' }, { type: 'blackjack', move: 'stand' }));
    press('THREE', menuKey(null, { type: 'buy', item: 'repair' }, { type: 'blackjack', move: 'double' }));
    press('Z', menuKey(null, null, { type: 'blackjack', move: 'betDown' }));
    press('X', menuKey(null, null, { type: 'blackjack', move: 'betUp' }));
    press('ESC', () => this.actions.push({ type: 'closeMenu' }));
    press('M', () => this.say(toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.wheel += Math.sign(dy); });
    const hook = (window as unknown as { __lls: Record<string, unknown> }).__lls;
    hook.world = () => this.world;
    hook.enterFloor = (i: number) => enterFloor(this.world, i);
  }

  private get me(): Player { return this.world.players[this.localId]; }

  // ------------------------------------------------------------------ frame

  update(time: number, deltaMs: number) {
    if (this.ended) return;
    const w = this.world;
    const dt = Math.min(0.1, deltaMs / 1000);
    const cmd = this.readInput();
    this.acc += dt;
    while (this.acc >= STEP) {
      step(w, { [this.localId]: cmd });
      // one-shot presses are used up by the first step that sees them
      cmd.jump = cmd.reload = cmd.interact = cmd.chipNext = cmd.chipPrev = false;
      cmd.actions = [];
      this.edges = { jump: false, reload: false, interact: false, chipNext: false, chipPrev: false };
      this.actions = [];
      this.acc -= STEP;
      for (const ev of w.events) this.onEvent(ev);
      w.events.length = 0;
    }

    this.wui.begin();
    this.syncPlayers(time);
    this.syncEnemies(time);
    this.syncProjectiles(time);
    this.syncPickups(time);
    this.syncProps(time);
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
        won: w.status === 'won', floor: w.floor.def.title, kills: w.stats.kills, chips: p.chips, jackpots: w.stats.jackpots,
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
    this.hud.mx = ptr.x; this.hud.my = ptr.y;
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    return {
      moveX: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      moveY: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      aimX: wp.x, aimY: wp.y + 16,
      fire: down, throwHeld: ptr.rightButtonDown() || k.SHIFT.isDown,
      ...this.edges, actions: this.actions,
    };
  }

  private updateCamera(dt: number) {
    const cam = this.cameras.main, p = this.me, ptr = this.input.activePointer;
    const tx = p.x + (ptr.x - W / 2) * 0.18 - W / 2, ty = p.y - 20 + (ptr.y - H / 2) * 0.18 - H / 2;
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
        playSound(this, ev.weapon === 'revolver' || ev.weapon === 'shotgun' ? 'shot_heavy' : 'shot');
        this.burst(ev.x, ev.y - 14, 0xffe14a, 3, 60);
        cam.shake(50, 0.0015);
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
      case 'land': playSound(this, 'land'); break;
      case 'bossRoomEntered':
        playSound(this, 'bossRoom'); cam.shake(300, 0.008);
        this.say(ev.boss === 'pitboss' ? 'THE PIT BOSS' : 'THE GROOM', 'Clear the boss room!', '#ff3b3b', 3);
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
      const frame = !p.onGround ? 1 : p.moving ? 1 + (Math.floor(time / 120) % 2) : 0;
      const left = Math.cos(p.aim) < 0;
      const blink = p.invuln > 0 && Math.floor(time / 70) % 2 === 0;
      v.spr.setTexture(`char_${p.classId}_${frame}`).setPosition(p.x, p.y + 8 - p.z).setDepth(p.y).setFlipX(left).setVisible(!p.dead).setAlpha(blink ? 0.45 : 1);
      this.flash(v.spr, p.hurtT > 0.12);
      v.shadow!.setPosition(p.x, p.y + 7).setScale(S * Math.max(0.5, 1 - p.z / 110)).setVisible(!p.dead);
      v.aura!.setPosition(p.x, p.y - 14 - p.z).setScale(1.3 + Math.sin(time / 80) * 0.15).setVisible(!p.dead && p.jackpotT > 0).setAlpha(0.55);
      const look = this.gunLook(p.weapon);
      const gx = p.x + Math.cos(p.aim) * 17, gy = p.y - 16 - p.z + Math.sin(p.aim) * 10;
      const spin = p.reloadT > 0 && !p.scrounging ? (p.reloadT / effectiveStats(p.weapon).reloadTime) * Math.PI * 2 * (left ? 1 : -1) : 0;
      v.gun!.setTexture(look.key).setTint(look.tint).setPosition(gx, gy).setRotation(p.aim + spin).setFlipY(left).setDepth(p.y + (Math.sin(p.aim) > 0 ? 1 : -1)).setVisible(!p.dead);
      v.glow!.setPosition(gx, gy).setDepth(p.y - 2).setVisible(!p.dead && look.glow !== null).setTint(look.glow ?? 0xffffff).setScale(1 + Math.sin(time / 200) * 0.15).setAlpha(0.8 * look.soft);
      if (p.chargeT > 0 && !p.dead) {
        // winding up a chip throw
        const f = Math.min(1, p.chargeT / CHIP_THROW.chargeTime);
        const full = f >= 1;
        this.wui.g.lineStyle(4, full ? 0xffd23e : 0xffffff, 0.9).beginPath();
        this.wui.g.arc(p.x, p.y - 14 - p.z, 30, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2).strokePath();
        let idx = p.chipIdx; while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
        this.wui.image(p.x + Math.cos(p.aim) * 26, p.y - 16 - p.z + Math.sin(p.aim) * 16, `chip_${idx}`, full ? 3 + Math.sin(time / 40) * 0.4 : 2, 0xffffff, time / 80);
      }
    });
  }

  private syncEnemies(time: number) {
    this.sync(this.enemyV, this.world.enemies, (e: Enemy) => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1).setScale(S * ENEMIES[e.type].scale),
      spr: this.add.image(0, 0, `char_${e.type}_0`).setOrigin(0.5, 1).setScale(S * ENEMIES[e.type].scale),
    }), (e, v) => {
      const def = ENEMIES[e.type];
      const winding = e.state === 'windup' || e.state.endsWith('Wind');
      const frame = e.moving ? 1 + (Math.floor(time / 140 + e.id) % 2) : 0;
      const shake = winding ? Math.sin(time / 18) * 2 : 0;
      v.spr.setTexture(`char_${e.type}_${frame}`).setPosition(e.x + shake, e.y + 8).setDepth(e.y).setFlipX(e.facing < 0);
      v.spr.setRotation(e.state === 'dazed' ? Math.sin(time / 120) * 0.25 : e.state === 'lunge' || e.state === 'charge' ? e.facing * 0.3 : 0);
      const counter = e.state === 'counter';
      if (counter) v.spr.setTint(0xffe14a).setTintMode(Phaser.TintModes.FILL).setAlpha(0.75 + Math.sin(time / 40) * 0.25);
      else { v.spr.setAlpha(1); this.flash(v.spr, e.hurtT > 0, winding ? 0xff8a8a : e.state === 'dazed' ? 0x9a9aff : e.buffT > 0 && e.type === 'bachelor' ? 0xffd0a0 : e.phase === 2 && def.boss ? 0xffb4b4 : 0xffffff); }
      v.shadow!.setPosition(e.x, e.y + 7);
      // labels only for enemies on (or just off) the screen
      const cam = this.cameras.main;
      if (e.x < cam.scrollX - 80 || e.x > cam.scrollX + W + 80 || e.y < cam.scrollY - 80 || e.y > cam.scrollY + H + 160) return;
      const top = e.y + 8 - 26 * S * def.scale;
      if (counter) {
        this.wui.g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(time / 50) * 5);
        this.wui.text(e.x, top - 8, 'COUNTER STANCE', 18, '#ffd23e', 0.5, 1);
      } else if (winding) this.wui.text(e.x, top + 4, '!', 30, '#ff3b3b', 0.5, 1);
      else if (e.state === 'dazed') this.wui.text(e.x, top + 2, '@_@', 14, '#9a9aff', 0.5, 1);
      if (!def.boss) {
        const name = def.miniBoss ? `${def.name} Lv${e.level}` : `Lv${e.level}`;
        this.wui.text(e.x, top - (winding ? 24 : 2), name, def.miniBoss ? 15 : 12, def.miniBoss ? '#ffd23e' : e.type === 'security' ? '#ff8a8a' : '#d8c8f0', 0.5, 1);
        if (e.hp < e.maxHp) this.wui.bar(e.x - 20, e.y + 14, 40, 4, e.hp / e.maxHp, def.miniBoss ? 0xffd23e : 0xff3b3b);
      }
    });
  }

  private syncProjectiles(time: number) {
    this.sync(this.projV, this.world.projectiles, (p) => {
      const key = p.kind === 'chip' ? `chip_${p.chipIdx}` : `proj_${p.kind}`;
      const v: View = { spr: this.add.image(p.x, p.y, key).setScale(p.charged ? S * 1.5 : S) };
      if (p.kind === 'bullet') v.spr.setRotation(Math.atan2(p.vy, p.vx));
      if (p.charged || p.kind === 'reflect') v.glow = this.add.image(p.x, p.y, 'fx_glow').setTint(p.kind === 'reflect' ? 0xffd23e : CHIP_DENOMS[p.chipIdx].color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9);
      return v;
    }, (p, v) => {
      v.spr.setPosition(p.x, p.y - p.z - 6).setDepth(p.y + 2);
      if (p.kind !== 'bullet') v.spr.setRotation(time / 60);
      v.glow?.setPosition(p.x, p.y - p.z - 6).setDepth(p.y + 1);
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
    if (p.inSafeRoom) u.text(24, ly, 'SAFE ROOM — nothing can hurt you in here', 14, '#35d455');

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

    // weapon
    const look = this.gunLook(p.weapon);
    u.image(60, H - 78, look.key, 5, look.tint);
    u.text(110, H - 104, gearName(p.weapon), 18, rarCss);
    u.text(110, H - 80, p.reloadT > 0 ? (p.scrounging ? 'SCROUNGING AMMO...' : 'RELOADING...') : `${p.mag} / ${p.reserve}`, 26, p.mag === 0 ? '#ff5a5a' : '#ffffff');
    u.text(24, H - 40, st.broken ? 'BROKEN! half damage' : 'DURABILITY', 12, st.broken ? '#ff5a5a' : '#c8b8e0');
    u.bar(170, H - 36, 150, 6, p.weapon.durability / GEAR_TUNING.maxDurability, p.weapon.durability < 25 ? 0xff3b3b : 0xc8c8d0);

    // chip selector
    u.text(W - 24, H - 96, 'RIGHT CLICK: throw chip   Q: switch', 12, '#c8b8e0', 1, 0);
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
      u.text(640, 102, ENEMIES[boss.type].name + (boss.phase === 2 && ENEMIES[boss.type].boss ? '  — ENRAGED' : ''), 16, '#ffffff', 0.5, 0);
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
    else if (!p.dead) {
      const t = interactTarget(w, p);
      if (t) u.text(640, H - 150, `[E] ${t.label}`, 22, '#ffffff', 0.5, 0.5);
    }

    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const a = p.menu ? 0 : Math.min(1, this.banner.t * 2);
      u.text(640, 190, this.banner.text, 54, this.banner.color, 0.5, 0.5, a);
      if (this.banner.sub) u.text(640, 236, this.banner.sub, 20, '#ffffff', 0.5, 0.5, a);
    }
    if (p.dead) u.text(640, 320, 'BUSTED', 72, '#ff3b3b', 0.5, 0.5);
    u.end();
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
    const X = 320, Y = 96, PW = 640, PH = 500;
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
    const n = g.slots.length, rw = 92, gap = 8, x0 = 640 - (n * rw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const rx = x0 + i * (rw + gap), ry = Y + 174;
      const stopped = !spinning || elapsed > GEAR_TUNING.spinTime * (0.35 + (0.55 * (i + 1)) / n);
      const id = !stopped ? TRAIT_IDS[Math.floor(time / 55 + i * 7) % TRAIT_IDS.length] : spinning && prop.pending ? prop.pending.slots[i] : g.slots[i];
      u.rect(rx, ry, rw, 86, 0xf6f0e0);
      u.frame(rx, ry, rw, 86, stopped ? 0xffd23e : 0x8a6a1c, 3);
      if (id) {
        const t = TRAITS[id];
        u.text(rx + rw / 2, ry + 30 + (stopped ? 0 : ((time / 3) % 30) - 15), t.symbol, 28, css(t.color === 0xffffff ? 0x444455 : t.color), 0.5, 0.5);
        if (stopped) { u.text(rx + rw / 2, ry + 58, t.name, 11, '#2a1a3a', 0.5, 0.5); u.text(rx + rw / 2, ry + 73, t.desc, 9, '#4a3a5a', 0.5, 0.5); }
      } else u.text(rx + rw / 2, ry + 43, 'empty', 14, '#9a8aa8', 0.5, 0.5);
    }

    // lines: one per stat
    u.text(X + 24, Y + 274, 'STAT LINES', 14, '#ffffff');
    const labels = { damage: 'DAMAGE', fireRate: 'FIRE RATE', magSize: 'MAGAZINE', reloadTime: 'RELOAD' };
    const values = {
      damage: `${st.damage.toFixed(1)}${base.pellets > 1 ? ' x' + base.pellets : ''}`, fireRate: `${st.fireRate.toFixed(1)}/s`,
      magSize: `${st.magSize}`, reloadTime: `${st.reloadTime.toFixed(2)}s`,
    };
    STAT_LINES.forEach((s, i) => {
      const ly = Y + 298 + i * 28;
      const frac = spinning ? (Math.sin(time / 40 + i * 2) + 1) / 2 : (g.rolls[s] - GEAR_TUNING.rollMin) / (GEAR_TUNING.rollMax - GEAR_TUNING.rollMin);
      u.text(X + 24, ly, labels[s], 14, '#c8b8e0');
      u.bar(X + 150, ly + 4, 300, 10, frac, spinning ? 0xff5ad1 : frac > 0.66 ? 0x35d455 : frac > 0.33 ? 0xffd23e : 0xff5a5a);
      u.text(X + 470, ly, spinning ? '? ? ?' : values[s], 14, '#ffffff');
    });

    const cost = spinCost(g);
    if (u.button(X + 170, Y + 418, 300, 46, spinning ? 'SPINNING...' : `[F] SPIN — ${cost} chips`, !spinning && p.chips >= cost)) this.actions.push({ type: 'spin' });
    u.text(640, Y + 476, !spinning && prop.lastFeature ? '★ FEATURE HIT! +1 slot, better stats, higher rarity ★' : `You have ${p.chips} chips.   Rare FEATURE spins add a slot, stats and rarity.   [E] close`, 12, !spinning && prop.lastFeature ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);

    if (spinning) { this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 0.07; playSound(this, 'spinTick'); } }
  }

  private drawMinimap(time: number, dt: number) {
    const g = this.miniG, w = this.world, f = w.floor, p = this.me, u = this.hud;
    g.clear();
    if (!this.miniImg) return;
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
