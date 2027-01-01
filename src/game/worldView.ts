// Draws the floor you are on and everything that lives there: people, props, shots, loot, hazards, the rollercoaster.
// It only looks at the world. It never changes it.

import Phaser from 'phaser';
import { CHIP_DENOMS, CHIP_THROW, ELITES, PARRY, SLICK, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { BONUS, MACHINES } from '../data/machines';
import { RARITIES, rarityInk } from '../data/rarities';
import { lightRadius, SIDE_GAMES } from '../data/rooms';
import { WEAPON_BASES } from '../data/weapons';
import { gunStats } from '../sim/charms';
import { armour, chipIdxForValue, parryRadius } from '../sim/core';
import { gearName } from '../sim/gear';
import { machinePrice } from '../sim/machines';
import { railY } from '../sim/map';
import { patchColor } from '../sim/rooms';
import { type Enemy, type Player, type Prop, type World, type Zone } from '../sim/types';
import { type Lamp, paintFloor } from './floorPaint';
import { GLOWS, paletteOf } from './sets';
import { Lighting } from './lighting';
import { bossMarks } from './bossView';
import { gunKey, gunTint } from './overlays';
import { css, Ui } from './ui';

export const S = 3; // every art pixel is drawn 3x3 on screen
const W = 1280, H = 720, A = TILE / S;
type Img = Phaser.GameObjects.Image;
interface View { spr: Img; shadow?: Img; glow?: Img; gun?: Img; aura?: Img }
const ADD = Phaser.BlendModes.ADD;
const INK: Record<string, number> = { blast: 0xff3b3b, puddle: 0xff5ad1, cloud: 0x9aff6a, fire: 0xff7a2e, stone: 0xff7a2e, claw: 0xff3b3b, steam: 0xc8f0ff, bomb: 0xffd23e, hat: 0xc08cff, safe: 0xff3b3b, ball: 0xff7a2e };
const GLOWING: Record<string, number> = { reflect: 0xffd23e, curse: 0xb04dff, rail: 0x2ee6d6, shell: 0x35d455, seven: 0xff3b3b, note: 0xff5ad1, sound: 0xff5ad1, glitter: 0xffb0f0, dove: 0xffffff };
/** Pictures that point the way they fly. The rest tumble. */
const POINTS = new Set(['bullet', 'rail', 'pill', 'shell', 'knife', 'spray', 'sound', 'dove', 'feather', 'zap', 'towel']);
/** Bosses with a trick: what to do about the armour. */
const TRICK: Record<string, string> = {
  groom: 'BACHELORS ARE IN THE WAY', clawdia: 'ARMOURED: throw a chip at her', deeptissue: 'ARMOURED: bait him through a cold pool', anita: 'ARMOURED: stand in her spotlight',
  bigpharma: 'PROTECTED: smash the drip bags', vanisho: 'WHICH ONE IS HE?', bigcasino: 'PROTECTED', bandit: 'ARMOURED until he pulls his own arm',
};
export const bossTrick = (w: World, e: Enemy): { text: string; open: boolean } | null => {
  const a = armour(w, e);
  if (a > 1.2) return { text: 'WIDE OPEN! HIT HIM!'.replace('HIM', e.type === 'clawdia' || e.type === 'anita' ? 'HER' : 'HIM'), open: true };
  if (a >= 0.9) return null;
  return { text: e.type === 'bigcasino' ? (e.phase === 3 ? 'PARRY or THROW CHIPS to stop his reels on 7' : 'PROTECTED: bodyguards first') : TRICK[e.type] ?? 'ARMOURED', open: false };
};

export class WorldView {
  private enemyV = new Map<number, View>(); private playerV = new Map<number, View>(); private projV = new Map<number, View>(); private pickV = new Map<number, View>(); private propV = new Map<number, View>();
  private floorImg?: Img;
  private under: Phaser.GameObjects.Graphics; // drawn on the floor
  readonly ui: Ui; // drawn over everybody
  private lights: Img[] = []; private lamps: Lamp[] = []; readonly light: Lighting;
  private seenZones = new Map<number, Zone>(); // warnings on the floor: when one runs out, it goes BANG
  private bangs: { z: Zone; t: number }[] = [];
  private trails: { x1: number; y1: number; x2: number; y2: number; t: number; max: number; color: number; wide: number }[] = [];

  constructor(private scene: Phaser.Scene) {
    this.under = scene.add.graphics().setDepth(0.8);
    this.ui = new Ui(scene, 90000, 1);
    this.light = new Lighting(scene);
  }

  /** A line that fades: lightning, whips. */
  trail(x1: number, y1: number, x2: number, y2: number, color: number, wide: number, max = 0.18): void { this.trails.push({ x1, y1, x2, y2, t: 0, max, color, wide }); }

  // ------------------------------------------------------------------ floor

  build(w: World): void {
    const f = w.floor, scene = this.scene;
    for (const m of [this.enemyV, this.projV, this.pickV, this.propV]) { for (const v of m.values()) this.kill(v); m.clear(); }
    for (const l of this.lights) l.destroy(); this.lights = [];
    this.floorImg?.destroy();
    if (scene.textures.exists('floor_bg')) scene.textures.remove('floor_bg');
    // one big picture, 32 dots a tile (the rollercoaster is far too long for that and gets 16)
    const B = f.coaster ? A : A * 2, canvas = document.createElement('canvas');
    canvas.width = f.w * B; canvas.height = f.h * B;
    const c = canvas.getContext('2d')!;
    this.lamps = paintFloor(w, scene, c, B);
    if (f.coaster) this.track(c, f.w * A);
    const tex = scene.textures.addCanvas('floor_bg', canvas)!;
    if (!f.coaster) tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.floorImg = scene.add.image(0, 0, 'floor_bg').setOrigin(0).setScale(TILE / B).setDepth(0);
    for (const p of f.props) this.propV.set(p.id, this.makeProp(p));
  }

  /** Rails and sleepers across the desert. */
  private track(c: CanvasRenderingContext2D, w: number): void {
    const y = (x: number) => railY(x * S) / S;
    c.fillStyle = 'rgba(40,20,10,.35)'; for (let x = 0; x < w; x++) c.fillRect(x, y(x) + 9, 1, 11);
    for (let x = 0; x < w; x += 7) { c.fillStyle = '#5a3418'; c.fillRect(x, y(x) - 9, 3, 19); c.fillStyle = '#7a4a22'; c.fillRect(x, y(x) - 9, 1, 19); }
    for (let x = 0; x < w; x++) for (const o of [-7, 6]) { c.fillStyle = '#8a1420'; c.fillRect(x, y(x) + o, 1, 3); c.fillStyle = '#ff5a5a'; c.fillRect(x, y(x) + o, 1, 1); }
    for (let x = 0; x < w; x += 42) { c.fillStyle = '#ffd23e'; c.fillRect(x, y(x) - 11, 2, 2); c.fillRect(x + 21, y(x) + 10, 2, 2); }
  }

  private makeProp(p: Prop): View {
    const add = this.scene.add, flat = (key: string, depth: number): View => ({ spr: add.image(p.x, p.y, key).setScale(S).setDepth(depth) });
    if (p.kind === 'elevator') return flat('prop_elevator_closed', 0.6);
    if (p.kind === 'arrival') return flat('prop_arrival', 0.5);
    if (p.kind === 'bathSign' || p.kind === 'bossSign' || p.kind === 'clubSign' || p.kind === 'sideSign') return flat(`prop_${p.kind}`, 2);
    const key = p.machine ? `mach_${p.machine.kind}` : p.kind === 'decor' ? `prop_${p.look ?? 'slotDecor'}` : p.kind === 'breakable' ? `prop_${p.look ?? 'mugs'}` : `prop_${p.kind}`;
    const foot = p.kind === 'hat' ? 16 : TILE / 2;
    const v: View = { spr: add.image(p.x, p.y + foot, key).setOrigin(0.5, 1).setScale(S).setDepth(p.y + foot - 2) };
    if (p.machine) v.glow = add.image(p.x, p.y - 34, 'fx_glow').setScale(3.4).setTint(MACHINES[p.machine.kind].color).setBlendMode(ADD).setDepth(p.y + TILE / 2 - 3);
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
  private onScreen(x: number, y: number, m = 90): boolean { const c = this.scene.cameras.main; return x > c.scrollX - m && x < c.scrollX + W + m && y > c.scrollY - m && y < c.scrollY + H + m; }
  private ghost(x: number, y: number, key: string, flip: boolean, scale: number, tint: number, depth: number): void {
    const g = this.scene.add.image(x, y, key).setOrigin(0.5, 1).setScale(scale).setFlipX(flip).setDepth(depth).setTint(tint).setAlpha(0.5);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }

  // ------------------------------------------------------------------ one frame

  draw(time: number, dt: number, w: World, me: Player): void {
    for (const b of this.bangs) b.t += dt; this.bangs = this.bangs.filter((b) => b.t < 0.28);
    this.ui.begin(); this.under.clear();
    this.spots(time, w); this.hazards(time, w); this.players(time, w); this.enemies(time, w); this.shots(time, w); this.pickups(time, w, me); this.props(time, w, me);
    for (const s of w.shockwaves) {
      const a = 1 - s.r / s.maxR;
      this.ui.g.lineStyle(10, 0xff9a2e, 0.35 * a + 0.2).strokeCircle(s.x, s.y, s.r); this.ui.g.lineStyle(4, 0xffe14a, 0.6 * a + 0.4).strokeCircle(s.x, s.y, s.r);
    }
    this.trails = this.trails.filter((q) => (q.t += dt) < q.max);
    for (const q of this.trails) { const a = 1 - q.t / q.max; this.ui.g.lineStyle(q.wide, q.color, a * 0.7).lineBetween(q.x1, q.y1, q.x2, q.y2); this.ui.g.lineStyle(Math.max(1, q.wide * 0.35), 0xffffff, a).lineBetween(q.x1, q.y1, q.x2, q.y2); }
    this.ui.end();
    this.shine(time, w);
  }

  /** Everything that gives off light. */
  private shine(time: number, w: World): void {
    const L = this.light, f = w.floor;
    L.begin(this.scene.cameras.main, paletteOf(w));
    L.lamps(time, this.lamps);
    for (const p of w.players) { L.add(p.x, p.y - 14, 330, 0xffe8c8, 0.5); if (p.jackpotT > 0) L.add(p.x, p.y, 380, 0xffd23e, 0.6); }
    for (const e of w.enemies) if (!e.dead) { const boss = ENEMIES[e.type].boss; L.add(e.x, e.y - 20, boss ? 300 : 95, e.elite ? ELITES[e.elite].color : 0xffe4d8, boss ? 0.6 : 0.4); }
    for (const p of f.props) {
      if (p.look && GLOWS[p.look]) L.add(p.x, p.y - 24, 170, GLOWS[p.look], 0.45);
      if (p.machine) { const d = MACHINES[p.machine.kind], free = p.machine.free > 0; L.add(p.x, p.y - 10, free ? 300 : 230, free && Math.floor(time / 180) % 2 ? 0xffffff : d.color, 0.7 + Math.sin(time / 220 + p.id) * 0.12); }
      else if (p.kind === 'elevator') L.add(p.x, p.y + 20, 200, p.open ? 0x35ff70 : 0xff4040, 0.6); else if (p.kind === 'cashier') L.add(p.x, p.y, 260, 0xffe0a0, 0.6);
      else if (p.kind === 'bossSign') L.add(p.x, p.y + 20, 220, 0xff3b3b, 0.7); else if (p.kind === 'sideSign' || p.kind === 'gold' || p.kind === 'coaster') L.add(p.x, p.y + 20, 180, p.kind === 'gold' ? 0xffd23e : 0xff5ad1, 0.6);
    }
    for (const q of w.projectiles) L.add(q.x, q.y - 18, q.fromPlayer ? 62 : 88, q.parried ? 0x5af0ff : GLOWING[q.kind] ?? (q.fromPlayer ? 0xffd890 : 0xff9070), 0.5);
    for (const z of w.zones) L.add(z.x, z.y, z.w && z.h ? Math.max(z.w, z.h) * 0.6 : z.r * 1.7, INK[z.look] ?? 0xff3b3b, z.delay > 0 ? 0.3 : 0.55);
    for (const k of w.pickups) if (k.kind === 'prize' || k.kind === 'gear') L.add(k.x, k.y, 170, k.kind === 'prize' ? 0xff5ad1 : rarityInk(k.gear!.rarity), 0.7);
    for (const s of f.spots) if (s.kind === 'light') L.add(s.x, s.y, s.r * 1.6, 0xfff0c0, 0.9); else if (s.kind === 'tub' && s.left > 0) L.add(s.x, s.y, s.r * 2, 0x5ae0ff, 0.5);
    for (const r of f.sideRooms) if (r.light) L.add(r.light.x, r.light.y, 240, 0xfff2c0, 1);
    for (const s of w.shockwaves) L.add(s.x, s.y, s.r * 1.4, 0xffa040, 0.4 * (1 - s.r / s.maxR) + 0.15);
    for (const b of w.beams) if (b.delay <= 0) { const o = w.enemies.find((e) => e.id === b.ownerId); if (o) for (let i = 1; i < 6; i++) L.add(o.x + Math.cos(b.angle) * b.reach * (i / 6), o.y + Math.sin(b.angle) * b.reach * (i / 6), 170, 0xff5a4a, 0.6); }
    this.booms = this.booms.filter((b) => time - b.t < 260);
    for (const b of this.booms) L.add(b.x, b.y, b.r * 2.4, b.color, 1 - (time - b.t) / 260);
    L.end();
  }
  private booms: { x: number; y: number; r: number; color: number; t: number }[] = [];
  /** A flash of light. */
  boom(time: number, x: number, y: number, r: number, color: number): void { this.booms.push({ x, y, r, color, t: time }); }

  // ------------------------------------------------------------------ people

  private players(time: number, w: World) {
    const add = this.scene.add, g = this.ui.g, u = this.ui, ride = w.floor.coaster;
    this.sync(this.playerV, w.players, () => ({
      shadow: add.image(0, 0, 'fx_shadow').setDepth(1), aura: add.image(0, 0, 'fx_glow').setTint(0xffd23e).setBlendMode(ADD).setDepth(1.5),
      spr: add.image(0, 0, 'char_kenny_0').setOrigin(0.5, 1).setScale(S), gun: add.image(0, 0, 'gun_pistol').setScale(S), glow: add.image(0, 0, 'fx_glow').setBlendMode(ADD),
    }), (p, v) => {
      const duck = !!ride && ride.duckT > 0, frame = p.dashT > 0 ? 1 : p.moving ? 1 + (Math.floor(time / 120) % 2) : 0, left = Math.cos(p.aim) < 0;
      const blink = p.invuln > 0 && p.dashT <= 0 && !ride && Math.floor(time / 70) % 2 === 0, step = p.moving && p.dashT <= 0 ? Math.abs(Math.sin(time / 75)) : 0, puff = p.moving ? 0 : Math.sin(time / 330) * 0.02, py = p.y + (ride ? (duck ? 14 : -8) : 8) - step * 4;
      v.spr.setTexture(`char_${p.classId}_${frame}`).setPosition(p.x, py).setDepth(p.y).setFlipX(left).setVisible(!p.dead).setAlpha(blink ? 0.45 : 1).setScale(S * (1 - puff), duck ? S * 0.6 : S * (1 + puff + step * 0.05));
      this.flash(v.spr, p.hurtT > 0.12, p.withdrawal ? 0x9a9aa8 : p.slowT > 0 ? 0x9ab4ff : p.weakT > 0 ? 0xd0a0ff : 0xffffff);
      v.spr.setRotation(p.dashT > 0 ? (p.dashX >= 0 ? 0.35 : -0.35) : p.moving ? Math.sin(time / 75) * 0.05 : 0);
      if (p.dashT > 0 && !p.dead) this.ghost(p.x, p.y + 8, `char_${p.classId}_1`, left, S, 0x5af0ff, p.y - 1);
      v.shadow!.setPosition(p.x, p.y + 7).setScale(S).setVisible(!p.dead && !ride);
      v.aura!.setPosition(p.x, p.y - 14).setScale(1.3 + Math.sin(time / 80) * 0.15).setVisible(!p.dead && p.jackpotT > 0).setAlpha(0.55);
      const st = gunStats(p), gx = p.x + Math.cos(p.aim) * 17, gy = py - 24 + Math.sin(p.aim) * 10, r = RARITIES[p.weapon.rarity];
      const spin = p.reloadT > 0 && !p.scrounging ? (p.reloadT / st.reloadTime) * Math.PI * 2 * (left ? 1 : -1) : 0;
      v.gun!.setTexture(gunKey(p.weapon)).setTint(gunTint(p.weapon)).setPosition(gx, gy).setRotation(p.aim + spin).setFlipY(left).setDepth(p.y + (Math.sin(p.aim) > 0 ? 1 : -1)).setVisible(!p.dead);
      v.glow!.setPosition(gx, gy).setDepth(p.y - 2).setVisible(!p.dead && r.glow).setTint(rarityInk(p.weapon.rarity)).setScale(1 + Math.sin(time / 200) * 0.15).setAlpha(0.8 * (r.glowStrength ?? 1));
      if (p.dead) return;
      if (ride) { u.image(p.x - 4, p.y + 14, 'prop_cart', S + 0.4); return; }
      const pr = parryRadius(p), cy = p.y - 12, TOP = -Math.PI / 2;
      if (p.parryT > 0 && p.classId === 'slick') {
        const k = p.parryT / Math.max(0.01, p.focusMax);
        g.fillStyle(0xffd23e, 0.08).fillCircle(p.x, cy, pr); g.lineStyle(2 + k * 5, 0xffd23e, 0.9).strokeCircle(p.x, cy, pr - 2); g.lineStyle(2, 0xffffff, 0.5 + Math.sin(time / 60) * 0.3).strokeCircle(p.x, cy, pr - 10);
        g.lineStyle(4, 0xffffff, 0.9).beginPath().arc(p.x, cy, pr + 6, TOP, TOP + 6.283 * k).strokePath();
      } else if (p.parryT > 0) { g.lineStyle(5, 0xffffff, 0.95).strokeCircle(p.x, cy, PARRY.radius - 8); g.lineStyle(3, 0x5af0ff, 0.8).strokeCircle(p.x, cy, PARRY.radius - 2); }
      else if (p.parryFlash > 0) g.lineStyle(5, p.classId === 'slick' ? 0xffd23e : 0x5af0ff, p.parryFlash * 3).strokeCircle(p.x, cy, p.classId === 'slick' ? pr + 4 : PARRY.radius + (0.3 - p.parryFlash) * 160);
      if (p.abilityT > 0) {
        const k = p.abilityT / SLICK.chargeTime, burst = p.abilityKind === 'burst', col = burst ? 0xff5a3a : 0x35d455;
        if (burst) { g.fillStyle(col, 0.1).fillCircle(p.x, p.y - 6, SLICK.burstRadius * k); g.lineStyle(3, col, 0.8).strokeCircle(p.x, p.y - 6, SLICK.burstRadius * k); g.lineStyle(1, col, 0.35).strokeCircle(p.x, p.y - 6, SLICK.burstRadius); }
        else g.lineStyle(6, col, 0.85).beginPath().arc(p.x, cy, 30, TOP, TOP + 6.283 * k).strokePath();
        u.text(p.x, p.y - 74, `${burst ? 'BURST' : 'HEAL'} ${Math.round(k * 100)}%`, 13, css(col), 0.5, 1);
      }
      const notes: [string, string][] = [];
      if (p.withdrawal) notes.push(['WITHDRAWAL', Math.floor(time / 160) % 2 ? '#ff5a5a' : '#c8b8e0']);
      if (p.slowT > 0.15) notes.push(['SLOWED', '#9ab4ff']);
      if (p.weakT > 0) notes.push(['WEAKENED', '#d0a0ff']);
      if (p.lit) notes.push(['CENTRE STAGE  +30% DAMAGE', '#ffe88a']);
      if (p.reloadT > 0) notes.push([p.scrounging ? 'scrounging for loose rounds...' : 'reloading', '#ffffff']);
      else if (p.mag === 0) notes.push(['EMPTY', '#ff8a8a']);
      notes.forEach(([s, c2], i) => u.text(p.x, p.y - 74 - i * 14, s, 12, c2, 0.5, 1));
      if (p.reloadT > 0) u.bar(p.x - 22, p.y - 72, 44, 4, 1 - p.reloadT / (st.reloadTime * (p.scrounging ? 2 : 1)), 0xffffff);
      // charm friends
      const n = p.charms;
      if (n.ball) for (let i = 0; i < Math.min(4, n.ball); i++) { const a = p.orbitA + (i / Math.min(4, n.ball)) * 6.283; u.image(p.x + Math.cos(a) * 74, p.y - 10 + Math.sin(a) * 74, 'proj_ball', S); }
      if (n.flamingo) u.image(p.x - 34 * (left ? -1 : 1), p.y - 26 + Math.sin(time / 240) * 5, 'icon_flamingo', 2.2).setFlipX(left);
      if (p.weapon.parts.some((q) => q?.id === 'bot')) u.image(p.x + 32 * (left ? -1 : 1), p.y - 52 + Math.sin(time / 200) * 4, 'icon_bot', 1.8);
      const charge = WEAPON_BASES[p.weapon.baseId].charge;
      if (p.gunCharge > 0 && charge) {
        const f = Math.min(1, p.gunCharge / charge.time), full = f >= 1;
        g.lineStyle(4, full ? 0xffffff : 0x2ee6d6, 0.9).beginPath().arc(p.x, p.y - 14, 26, TOP, TOP + f * 6.283).strokePath();
        g.lineStyle(full ? 3 : 1, 0x2ee6d6, full ? 0.6 + Math.sin(time / 40) * 0.3 : 0.35).lineBetween(gx, gy, gx + Math.cos(p.aim) * 700, gy + Math.sin(p.aim) * 700);
      }
      if (p.chargeT > 0) {
        const f = Math.min(1, p.chargeT / CHIP_THROW.chargeTime), full = f >= 1;
        g.lineStyle(4, full ? 0xffd23e : 0xffffff, 0.9).beginPath().arc(p.x, p.y - 14, 30, TOP, TOP + f * 6.283).strokePath();
        let idx = p.chipIdx; while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
        u.image(p.x + Math.cos(p.aim) * 26, p.y - 16 + Math.sin(p.aim) * 16, `chip_${idx}`, full ? 3 + Math.sin(time / 40) * 0.4 : 2, 0xffffff, time / 80);
      }
    });
  }

  // ------------------------------------------------------------------ guests, staff and bosses

  private enemies(time: number, w: World) {
    const add = this.scene.add, u = this.ui, g = u.g, fg = this.under;
    this.sync(this.enemyV, w.enemies, () => ({ shadow: add.image(0, 0, 'fx_shadow').setDepth(1), spr: add.image(0, 0, 'char_old_0').setOrigin(0.5, 1) }), (e, v) => {
      const def = ENEMIES[e.type], ai = def.ai;
      const stun = e.stunT > 0 || e.frozenT > 0, winding = !stun && (e.state === 'windup' || e.state.endsWith('Wind')), cantParry = !stun && ['chargeWind', 'charge', 'rocketWind', 'rocket'].includes(e.state);
      const machine = e.type === 'bigcasino' && e.phase === 3;
      const giant = e.type === 'bigpharma' ? (e.phase === 2 ? ai.giantScale : e.state === 'morph' ? 1 + (ai.giantScale - 1) * Math.min(1, e.stateT / ai.morphTime) : 1) : 1;
      const sc = S * (machine ? 1 : def.scale) * giant * (e.elite === 'champ' ? 1.6 : 1), shake = winding || e.state === 'morph' ? Math.sin(time / 18) * 2 : 0;
      let key = `char_${e.type}_${e.moving ? 1 + (Math.floor(time / 140 + e.id) % 2) : 0}`, flip = e.facing < 0, rot = 0, lift = 0, hidden = false;
      if (machine) { key = `char_bigcasinoM_${e.state === 'reels' ? 0 : 1}`; flip = false; }
      else if (e.type === 'target') { key = `char_target_${['thug', 'gunman', 'gold', 'barrel', 'grandma'][e.count] ?? 'thug'}_0`; flip = false; }
      else if (e.type === 'decoy') { key = 'char_vanisho_0'; flip = false; }
      else if (e.type === 'bandit') key = `char_bandit_${e.state === 'pull' ? 2 : e.moving ? Math.floor(time / 200) % 2 : 0}`;
      else if (e.type === 'loanshark' && (e.state === 'swim' || e.state === 'windup')) { hidden = true; }
      else if (e.type === 'loanshark') { rot = e.state === 'flop' ? 1.4 + Math.sin(time / 70) * 0.2 : Math.atan2(e.dirY, Math.abs(e.dirX)) * (flip ? -1 : 1) + 0.5 * (flip ? -1 : 1); }
      if (def.fly && e.type !== 'target') lift = 26 + Math.sin(time / 260 + e.id) * 5;
      if (e.type === 'plush' && e.state === 'hop') lift = Math.sin(Math.min(1, e.stateT / 0.35) * Math.PI) * 22;
      if (e.type === 'rabbit' && e.moving) lift = Math.abs(Math.sin(time / 80 + e.id)) * 14;
      if (e.type === 'bather' && e.state === 'roll') rot = (time / 45) * e.facing;
      else if (e.state === 'dazed' || stun) rot = Math.sin(time / 120) * 0.2;
      else if (['lunge', 'charge', 'slash', 'dart', 'bash', 'cane'].includes(e.state)) rot = e.facing * 0.3;
      else if (e.state === 'rocket') rot = time / 60;
      else if (e.state === 'deal' || e.state === 'dealWind') rot = e.facing * 0.25;
      else if (e.state === 'spin' || e.state === 'tilt') rot = Math.sin(time / 40) * 0.35;
      else if (e.type === 'dancer' && e.state === 'windup') rot = e.facing * 0.15;
      // breathing, bouncing along, and squashing before a swing
      const step = e.moving && !stun ? Math.abs(Math.sin(time / 90 + e.id)) : 0, puff = Math.sin(time / 330 + e.id * 1.7) * 0.022, wind = winding ? Math.min(0.13, e.stateT * 0.3) : 0;
      if (e.type === 'target') { const k = Math.min(1, e.stateT / 0.16); v.spr.setScale(sc, sc * k); } else v.spr.setScale(sc * (1 - puff + wind * 0.8), sc * (1 + puff + step * 0.05 - wind));
      if (!def.fly && !rot) { lift += step * 5; rot = e.moving && !stun ? Math.sin(time / 90 + e.id) * 0.055 : 0; }
      v.spr.setTexture(key).setPosition(e.x + shake, e.y + 8 - lift).setDepth(def.fly ? e.y + 40 : e.y).setFlipX(flip).setRotation(rot).setVisible(!hidden);
      if (e.type === 'target') v.spr.setScale(sc, sc * Math.min(1, e.stateT / 0.16));
      const counter = e.state === 'counter', arm = def.boss && w.floor.bossAwake ? armour(w, e) : def.boss && !e.bossRoom ? armour(w, e) : 1;
      if (counter) v.spr.setTint(0xffe14a).setTintMode(Phaser.TintModes.FILL).setAlpha(0.75 + Math.sin(time / 40) * 0.25);
      else {
        v.spr.setAlpha(e.state === 'blink' ? 0.15 + Math.abs(Math.sin(time / 30)) * 0.3 : e.bossRoom && !w.floor.bossAwake ? 0.85 : 1);
        const rest = e.frozenT > 0 ? 0x8ae0ff : e.stunT > 0 ? 0x8ad8ff : cantParry ? 0xd08aff : winding ? 0xff8a8a : e.type === 'statue' && e.count ? 0xb8b8c8 : e.elite ? ELITES[e.elite].color : e.chill > 0 ? 0xb8e8ff : arm < 0.9 ? 0xa8a8c0 : e.buffT > 0 && !def.boss ? 0xffd0a0 : 0xffffff;
        // a short wink of white when hit, never a solid white blob under fast fire
        this.flash(v.spr, (e.hurtT > 0.07 && time % 190 < 65) || (e.state === 'morph' && Math.floor(time / 60) % 2 === 0), rest);
      }
      v.shadow!.setPosition(e.x, e.y + 7).setScale(S * def.scale * giant * (machine ? 2 : 1) * (lift ? 0.8 : 1)).setVisible(!hidden && e.type !== 'target' && e.type !== 'decoy');
      if ((e.state === 'dart' || e.state === 'slash' || e.state === 'charge' || e.state === 'cane') && Math.floor(time / 16) % 2 === 0) this.ghost(e.x, e.y + 8, key, flip, sc, 0xff5a5a, e.y - 1);
      if (!this.onScreen(e.x, e.y, 160)) return;
      const top = e.y + 8 - lift - (hidden ? 40 : v.spr.height * sc), a = Math.atan2(e.dirY, e.dirX);

      // ---- where it is going to hurt
      if (hidden) { u.image(e.x, e.y - 4, 'fx_fin', S, winding ? 0xff8a8a : 0xffffff).setFlipX(flip); g.lineStyle(3, 0x9ae8ff, 0.5).strokeEllipse(e.x, e.y + 14, 50 + Math.sin(time / 90) * 6, 16); }
      if (winding && e.type === 'tourist') { fg.fillStyle(0xffffff, 0.12 + e.stateT * 0.25).slice(e.x, e.y - 10, 290, a - 0.55, a + 0.55).fillPath(); fg.lineStyle(2, 0xffffff, 0.6).slice(e.x, e.y - 10, 290, a - 0.55, a + 0.55).strokePath(); }
      if (winding && e.type === 'towelboy') { fg.lineStyle(26, 0xff5a5a, 0.22 + e.stateT * 0.2).lineBetween(e.x, e.y - 6, e.x + e.dirX * ai.reach, e.y - 6 + e.dirY * ai.reach); }
      if (winding && e.type === 'drone') g.lineStyle(2, 0xff3b3b, 0.4 + Math.abs(Math.sin(time / 50)) * 0.5).lineBetween(e.x, e.y - 22, e.x + e.dirX * 640, e.y - 22 + e.dirY * 640);
      if (winding && e.type === 'loanshark') fg.lineStyle(30, 0xff5a5a, 0.25).lineBetween(e.x, e.y, e.x + e.dirX * 230, e.y + e.dirY * 230);
      if (winding && e.type === 'bachelorette') { fg.fillStyle(0xff8ad8, 0.2).fillCircle(e.x, e.y, ai.reach); fg.lineStyle(3, 0xff8ad8, 0.8).strokeCircle(e.x, e.y, ai.reach); }
      if (e.state === 'hipWind') { fg.fillStyle(0xffe14a, 0.2).fillCircle(e.x, e.y, ai.hipReach); fg.lineStyle(3, 0xffe14a, 0.8).strokeCircle(e.x, e.y, ai.hipReach); }
      if (cantParry && e.state.endsWith('Wind')) { fg.lineStyle(def.radius * 2, 0xb04dff, 0.28).lineBetween(e.x, e.y, e.x + e.dirX * 520, e.y + e.dirY * 520); }
      if (winding && e.state === 'caneWind') fg.lineStyle(def.radius * 2, 0xff5a5a, 0.25).lineBetween(e.x, e.y, e.x + e.dirX * 400, e.y + e.dirY * 400);
      if (e.type === 'plushling' && Math.floor(time / 120) % 2) v.spr.setTint(0xff5a5a);

      // ---- what is protecting it
      if (e.type === 'riot' && e.state !== 'open' && !stun) u.image(e.x + Math.cos(e.a) * 26, e.y - 26 + Math.sin(e.a) * 22, 'fx_shield', S, 0xffffff, e.a);
      if (e.shield > 0) { g.lineStyle(3, e.elite === 'insured' ? 0xc08cff : 0x9ae8ff, 0.8).strokeEllipse(e.x, e.y - 24, 58, 74); for (let i = 0; i < Math.min(5, e.shield); i++) g.fillStyle(0xffffff, 1).fillCircle(e.x - 16 + i * 8, top - 6, 3); }
      if (e.type === 'rep' && e.targetId >= 0) { const o = w.enemies.find((q) => q.id === e.targetId); if (o) { g.lineStyle(5, 0x9aff6a, 0.5 + Math.sin(time / 80) * 0.25).lineBetween(e.x, e.y - 30, o.x, o.y - 24); g.lineStyle(2, 0xffffff, 0.7).lineBetween(e.x, e.y - 30, o.x, o.y - 24); } }
      if (e.type === 'dripbag') { const o = w.enemies.find((q) => q.type === 'bigpharma'); if (o) g.lineStyle(4, 0x9aff6a, 0.45 + Math.sin(time / 120) * 0.2).lineBetween(e.x, e.y - 50, o.x, o.y - 40); }
      if (e.burnT > 0) for (let i = 0; i < 3; i++) u.image(e.x - 12 + i * 12, e.y - 16 - ((time / 6 + i * 20) % 40), 'icon_flame', 1.2).setAlpha(0.8);
      if (e.markT > 0) u.image(e.x, top - 26, 'icon_eye', 1.4);

      // ---- words over heads
      if (counter) { g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(time / 50) * 5); u.text(e.x, top - 8, 'COUNTER STANCE: DO NOT SHOOT', 17, '#ffd23e', 0.5, 1); }
      else if (e.stunT > 0) u.text(e.x, top + 2, '★ STUNNED ★', 14, '#8ad8ff', 0.5, 1);
      else if (cantParry) u.text(e.x, top + 4, "!! CAN'T PARRY: DASH !!", 16, '#d08aff', 0.5, 1);
      else if (winding && !(e.type === 'statue')) u.loud(e.x, top + (e.card ? -46 : 4), '!', 38, '#ff3b3b', 0.5, 1);
      else if (e.state === 'dazed') u.text(e.x, top + 2, '@_@', 14, '#9a9aff', 0.5, 1);
      if (machine) this.reels(time, e, v);
      if (e.type === 'target') return;
      if (e.card) {
        // the 21 Club: what this guest is worth
        const room = w.floor.sideRooms.find((q) => q.id === e.room), sum = (room?.sum ?? 0) + e.card, C = SIDE_GAMES.club21, swapping = !!room && room.stage > 0 && room.t % C.swapEvery > C.swapEvery - C.swapWarn, y = top - 24 + Math.sin(time / (swapping ? 28 : 200) + e.id) * (swapping ? 5 : 3), ink = sum === 21 ? 0xffd23e : sum > 21 ? 0xff5a5a : 0xffffff;
        if (sum === 21) u.glow(e.x, y, 44, 0xffd23e, 0.7);
        g.fillStyle(0x0a0610, 1).fillRoundedRect(e.x - 17, y - 22, 34, 44, 6); g.fillStyle(ink, 1).fillRoundedRect(e.x - 14, y - 19, 28, 38, 4);
        if (swapping) g.lineStyle(4, 0x5af0ff, 1).strokeRoundedRect(e.x - 19, y - 24, 38, 48, 7); // about to change owners
        u.loud(e.x, y, String(e.card), 25, '#16101c').setStroke('#ffffff', 0); 
      }
      if (def.boss) { if (!e.bossRoom || w.floor.bossAwake) { const t = bossTrick(w, e); if (t && !counter) u.text(e.x, e.y + 26, t.open ? '▼ NOW! ▼' : t.text, t.open ? 20 : 12, t.open ? (Math.floor(time / 90) % 2 ? '#ffe14a' : '#ffffff') : '#b8b8d8', 0.5, 0); } return; }
      if (e.elite) u.text(e.x, top - (winding ? 30 : 4), ELITES[e.elite].name.toUpperCase(), 12, css(ELITES[e.elite].color), 0.5, 1);
      if (e.type === 'dripbag') u.text(e.x, top - 4, 'SMASH ME', 12, '#9aff6a', 0.5, 1);
      if (e.hp < e.maxHp && !hidden && e.type !== 'decoy') u.bar(e.x - 20, e.y + 14, 40, 4, e.hp / e.maxHp, e.elite ? ELITES[e.elite].color : 0xff3b3b);
    });
  }

  /** The slot machine in Big Casino's chest. */
  private reels(time: number, e: Enemy, v: View): void {
    const x0 = v.spr.x - (v.spr.width * S) / 2 + 11 * S, y0 = v.spr.y - v.spr.height * S + 31 * S, cw = 18 * S;
    for (let i = 0; i < 3; i++) {
      const locked = e.list[i] === 7, cx = x0 + cw * (i + 0.5), cy = y0 + 11 * S;
      this.ui.rect(x0 + cw * i + 2, y0 + 2, cw - 4, 22 * S - 4, locked ? 0xffd23e : 0xfff4dc);
      this.ui.image(cx, cy + (locked ? 0 : ((time / 3 + i * 9) % 24) - 12), `icon_${locked ? 'seven' : ['cherry', 'bell', 'bullet', 'clover', 'shoe', 'coin'][e.list[i] % 6] ?? 'bell'}`, 2.7).setAlpha(locked ? 1 : 0.75);
    }
  }

  // ------------------------------------------------------------------ floor things: circles, gas, lasers, doors, lights

  private hazards(time: number, w: World) {
    const g = this.under, f = w.floor, u = this.ui;
    const area = (z: Zone, k: number) => (z.w && z.h ? g.fillRect(z.x - (z.w * k) / 2, z.y - (z.h * k) / 2, z.w * k, z.h * k) : g.fillCircle(z.x, z.y, z.r * k));
    const edge = (z: Zone) => (z.w && z.h ? g.strokeRect(z.x - z.w / 2 + 2, z.y - z.h / 2 + 2, z.w - 4, z.h - 4) : g.strokeCircle(z.x, z.y, z.r));
    const now = new Map(w.zones.map((z) => [z.id, z]));
    for (const [id, z] of this.seenZones) if (!now.has(id) || now.get(id)!.delay <= 0) this.bangs.push({ z: { ...z }, t: 0 });
    this.seenZones = new Map(w.zones.filter((z) => z.delay > 0).map((z) => [z.id, z]));
    for (const b of this.bangs) { const a = 1 - b.t / 0.28; g.fillStyle(INK[b.z.look] ?? 0xff3b3b, a * 0.75); area(b.z, 1); g.fillStyle(0xffffff, a * a * 0.8); area(b.z, 0.55 + a * 0.4); }
    for (const z of w.zones) {
      const col = INK[z.look] ?? 0xff3b3b;
      if (z.w && z.h && !this.onScreen(z.x, z.y, Math.max(z.w, z.h))) continue;
      if (z.delay > 0 && z.w && z.h) {
        // a whole strip of floor: fills up, then goes off
        const k = 1 - z.delay / Math.max(0.01, z.from), late = k > 0.7 && Math.floor(time / 45) % 2 === 0;
        g.fillStyle(col, 0.14 + k * 0.16); area(z, 1); g.fillStyle(late ? 0xffffff : col, 0.3); if (z.w > z.h) g.fillRect(z.x - z.w / 2, z.y - (z.h * k) / 2, z.w, z.h * k); else g.fillRect(z.x - (z.w * k) / 2, z.y - z.h / 2, z.w * k, z.h);
        g.lineStyle(4, col, 0.55 + k * 0.45); edge(z);
        continue;
      }
      if (z.delay > 0) {
        const k = 1 - Math.min(1, z.delay / Math.max(0.01, z.from));
        g.fillStyle(col, 0.12 + k * 0.2).fillCircle(z.x, z.y, z.r); g.fillStyle(col, 0.3).fillCircle(z.x, z.y, z.r * k); g.lineStyle(3, col, 0.6 + Math.sin(time / 50) * 0.3).strokeCircle(z.x, z.y, z.r);
        if (z.look === 'claw') { const y = z.y - 30 - z.delay * 380; u.g.lineStyle(6, 0x8a8a9a, 1).lineBetween(z.x, y - 700, z.x, y); u.g.lineStyle(9, 0xffd23e, 1).lineBetween(z.x, y, z.x - 34, y + 22).lineBetween(z.x, y, z.x + 34, y + 22).lineBetween(z.x - 34, y + 22, z.x - 16, y + 44).lineBetween(z.x + 34, y + 22, z.x + 16, y + 44); }
        if (z.burst) u.image(z.x, z.y - 10 - z.delay * 420, `proj_${z.burst.kind}`, 6 - z.delay, 0xffffff, time / 90);
        else if (z.look === 'bomb') u.image(z.x, z.y - 8, 'icon_bomb', 2.4 + Math.sin(time / 40) * 0.3);
        if (z.look === 'ball' && z.delay < 0.3) u.image(z.x, z.y - 10 - Math.sin((z.delay / 0.3) * 2.2) * 46, 'proj_ball', 5, 0xffe88a, time / 90);
        if (z.look === 'hat') u.image(z.x, z.y, 'prop_hat', 2);
        if (z.look === 'stone') u.image(z.x, z.y - z.delay * 300, 'icon_bomb', 2.4, 0x7a5a4a);
      } else {
        const a = Math.min(1, z.life) * (0.3 + Math.sin(time / 180 + z.id) * 0.06);
        g.fillStyle(col, a).fillCircle(z.x, z.y, z.r); g.fillStyle(z.look === 'fire' || z.look === 'stone' ? 0xffd23e : col, a * 0.8).fillCircle(z.x + Math.sin(time / 300 + z.id) * 10, z.y + Math.cos(time / 260 + z.id) * 8, z.r * 0.7); g.lineStyle(2, col, a + 0.2).strokeCircle(z.x, z.y, z.r);
        if (z.look === 'fire' || z.look === 'stone') for (let i = 0; i < 4; i++) u.image(z.x + Math.cos(i * 1.6 + z.id) * z.r * 0.5, z.y + Math.sin(i * 1.6 + z.id) * z.r * 0.4 - ((time / 9 + i * 13) % 22), 'icon_flame', 1.4).setAlpha(0.8);
      }
    }
    bossMarks(time, w, g, u);
    // roulette floor
    const r = f.roulette;
    if (r) {
      const px = r.patch * TILE, soon = r.t < 1.1;
      for (let x = 0; x < r.tw; x += r.patch) for (let y = 0; y < r.th; y += r.patch) {
        const wx = (r.tx + x) * TILE, wy = (r.ty + y) * TILE, c = patchColor(r, wx + 4, wy + 4), safe = c === r.call;
        const pw = Math.min(px, (r.tx + r.tw) * TILE - wx), ph = Math.min(px, (r.ty + r.th) * TILE - wy);
        g.fillStyle(c === 0 ? 0xc81428 : 0x120a18, 0.5 + (soon && !safe ? Math.abs(Math.sin(time / 60)) * 0.35 : 0)).fillRect(wx + 2, wy + 2, pw - 4, ph - 4);
        if (safe) g.lineStyle(4, 0x9aff6a, 0.5 + Math.sin(time / 140) * 0.3).strokeRect(wx + 6, wy + 6, pw - 12, ph - 12);
      }
    }
    // locked doors
    const door = (i: number, c1: number, c2: number) => {
      const x = (i % f.w) * TILE, y = Math.floor(i / f.w) * TILE;
      g.fillStyle(0x1a0a12, 1).fillRect(x, y, TILE, TILE);
      for (let k = 0; k < 4; k++) g.fillStyle(k % 2 ? c1 : c2, 1).fillRect(x + 4 + k * 11, y, 7, TILE);
      g.fillStyle(0x5a4a1c, 1).fillRect(x, y + 8, TILE, 5).fillRect(x, y + TILE - 14, TILE, 5);
    };
    if (f.gateClosed) for (const i of f.gate) door(i, 0xffd23e, 0xc8202e);
    for (const room of f.sideRooms) if (room.state === 'active') for (const i of room.gate) door(i, 0xffd23e, 0x7a3ad0);
    const wg = u.g;
    for (const b of w.beams) {
      const o = w.enemies.find((e) => e.id === b.ownerId);
      if (!o) continue;
      const ex = o.x + Math.cos(b.angle) * b.reach, ey = o.y + Math.sin(b.angle) * b.reach;
      if (b.delay > 0) wg.lineStyle(2, 0xff3b3b, 0.35 + Math.abs(Math.sin(time / 60)) * 0.4).lineBetween(o.x, o.y, ex, ey);
      else {
        wg.lineStyle(b.width + 10, 0xff3b3b, 0.35).lineBetween(o.x, o.y, ex, ey); wg.lineStyle(b.width, 0xff6a4a, 0.85).lineBetween(o.x, o.y, ex, ey); wg.lineStyle(b.width * 0.35, 0xffffff, 0.95).lineBetween(o.x, o.y, ex, ey);
        wg.fillStyle(0xffffff, 0.9).fillCircle(ex, ey, b.width * 0.6 + Math.sin(time / 30) * 3);
      }
    }
    // the ride: signs to duck
    const co = f.coaster;
    if (co) for (const b of co.bars) {
      const y = railY(b.at);
      if (!this.onScreen(b.at, y, 200)) continue;
      const near = b.at - co.dist, warn = near > 0 && near < 330;
      u.image(b.at, y - 26, 'prop_lowsign', 4.4, warn && Math.floor(time / 80) % 2 ? 0xff8a8a : 0xffffff);
      if (warn) u.loud(b.at, y - 150, 'DUCK! [SHIFT]', 34, '#ffe14a');
    }
  }

  private spots(time: number, w: World) {
    const g = this.under;
    let n = 0;
    for (const s of w.floor.spots) {
      if (!this.onScreen(s.x, s.y, s.r + 60)) continue;
      if (s.kind === 'tub') {
        g.fillStyle(0xf0e4d0, 1).fillCircle(s.x, s.y, s.r + 9); g.fillStyle(0xb89a78, 1).fillCircle(s.x, s.y, s.r + 4);
        const on = s.left > 0; g.fillStyle(on ? 0x3ab8d8 : 0x3a5a68, 1).fillCircle(s.x, s.y, s.r);
        if (on) { for (let i = 0; i < 9; i++) { const a = i * 2.4, k = (time / 900 + i * 0.13) % 1; g.fillStyle(0xffffff, 0.7 * (1 - k)).fillCircle(s.x + Math.cos(a) * s.r * 0.7 * (0.3 + (i % 3) * 0.3), s.y + Math.sin(a) * s.r * 0.6, 3 + k * 6); } }
        this.ui.text(s.x, s.y - s.r - 12, on ? 'HOT TUB: heals' : 'cold now', 12, on ? '#9ae8ff' : '#7a8a98', 0.5, 1);
      } else if (s.kind === 'light') {
        const col = s.boss ? 0xffe88a : [0xff8ad8, 0x8ad8ff, 0xffe88a][n % 3], im = this.lights[n] ?? (this.lights[n] = this.scene.add.image(0, 0, 'fx_glow').setBlendMode(ADD).setDepth(0.9)); n++;
        im.setPosition(s.x, s.y).setScale(s.r / 20).setTint(col).setAlpha(0.75).setVisible(true);
        g.fillStyle(col, 0.18 + Math.sin(time / 300) * 0.04).fillCircle(s.x, s.y, s.r); g.lineStyle(3, col, 0.7).strokeCircle(s.x, s.y, s.r);
      } else { g.fillStyle(0x4a5a62, 1).fillRoundedRect(s.x - 22, s.y - 16, 44, 32, 4); for (let i = 0; i < 4; i++) g.fillStyle(0x12181c, 1).fillRect(s.x - 17, s.y - 11 + i * 7, 34, 3); if (s.left < 1.2) this.ui.g.fillStyle(0xffffff, 0.25).fillCircle(s.x, s.y - 10 - ((time / 8) % 20), 10); }
    }
    for (const room of w.floor.sideRooms) if (room.light) {
      // THE HOT SEAT
      const l = room.light, R = lightRadius(room.fill), im = this.lights[n] ?? (this.lights[n] = this.scene.add.image(0, 0, 'fx_glow').setBlendMode(ADD).setDepth(0.9)); n++;
      im.setPosition(l.x, l.y).setScale(R / 18).setTint(0xfff2a0).setAlpha(0.95).setVisible(true);
      g.fillStyle(0xfff2a0, 0.22 + Math.sin(time / 200) * 0.05).fillCircle(l.x, l.y, R); g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(l.x, l.y, R);
      g.lineStyle(10, 0x9aff6a, 0.9).beginPath().arc(l.x, l.y, R + 10, -Math.PI / 2, -Math.PI / 2 + 6.283 * room.fill).strokePath();
      if (l.vx) g.lineStyle(3, 0xffd23e, 0.35).strokeCircle(l.vx, l.vy, R * 0.6);
    }
    for (let i = n; i < this.lights.length; i++) this.lights[i].setVisible(false);
  }

  // ------------------------------------------------------------------ shots, loot, furniture

  private shots(time: number, w: World) {
    this.sync(this.projV, w.projectiles, (p) => {
      const key = p.kind === 'chip' ? `chip_${p.chipIdx}` : p.look === 'zap' ? 'proj_zap' : `proj_${p.kind}`;
      const v: View = { spr: this.scene.add.image(p.x, p.y, key).setScale(p.kind === 'rail' ? S * (p.charged ? 1.6 : 1) : p.charged ? S * 1.5 : p.fromPlayer && p.radius > 9 && p.kind === 'bullet' ? S * Math.min(2.2, p.radius / 6) : S) };
      const glow = p.unblockable ? 0xd08aff : p.charged ? CHIP_DENOMS[p.chipIdx].color : GLOWING[p.kind] ?? null;
      if (glow !== null) v.glow = this.scene.add.image(p.x, p.y, 'fx_glow').setTint(glow).setBlendMode(ADD).setScale(0.9);
      if (!p.fromPlayer && p.unblockable) v.spr.setTint(0xe0b0ff);
      return v;
    }, (p, v) => {
      v.spr.setPosition(p.x, p.y - 18).setDepth(p.y + 2).setRotation(POINTS.has(p.look === 'zap' ? 'zap' : p.kind) ? Math.atan2(p.vy, p.vx) : time / 60);
      if (p.wait > 0) {
        // hanging in the air, about to go: show which way
        const s = Math.hypot(p.vx, p.vy) || 1; this.under.lineStyle(3, 0xff5a5a, 0.35).lineBetween(p.x, p.y - 18, p.x + (p.vx / s) * 90, p.y - 18 + (p.vy / s) * 90);
        v.spr.setAlpha(0.65 + Math.sin(time / 40) * 0.3).setScale(S * 1.25);
      } else if (v.spr.alpha < 1) v.spr.setAlpha(1).setScale(S);
      if (p.grow > 0) v.spr.setScale(S * Math.max(1, p.radius / 9));
      if (p.parried) { v.spr.setTint(0x5af0ff); if (!v.glow) v.glow = this.scene.add.image(p.x, p.y, 'fx_glow').setTint(0x5af0ff).setBlendMode(ADD); }
      v.glow?.setPosition(p.x, p.y - 18).setDepth(p.y + 1);
    });
  }

  private pickups(time: number, w: World, me: Player) {
    const add = this.scene.add;
    this.sync(this.pickV, w.pickups, (k) => {
      if (k.kind === 'gear') return { glow: add.image(k.x, k.y, 'fx_glow').setTint(rarityInk(k.gear!.rarity)).setBlendMode(ADD), spr: add.image(k.x, k.y, gunKey(k.gear!)).setTint(gunTint(k.gear!)).setScale(S) };
      if (k.kind === 'prize') return { shadow: add.image(k.x, k.y, 'fx_shadow').setDepth(1).setScale(2.4), glow: add.image(k.x, k.y, 'fx_glow').setTint(0xff5ad1).setBlendMode(ADD), spr: add.image(k.x, k.y, 'pick_prize').setScale(S) };
      return { shadow: add.image(k.x, k.y, 'fx_shadow').setDepth(1).setScale(1.5), spr: add.image(k.x, k.y, k.kind === 'chips' ? `chip_${chipIdxForValue(k.value)}` : `pick_${k.kind}`).setScale(k.kind === 'chips' ? 2 : S) };
    }, (k, v) => {
      const bob = Math.abs(Math.sin(time / 260 + k.id)) * 6;
      v.spr.setPosition(k.x, k.y - 6 - bob).setDepth(k.y); v.shadow?.setPosition(k.x, k.y + 4);
      if (k.age > 34 && k.kind !== 'gear' && k.kind !== 'prize') v.spr.setAlpha(Math.floor(time / 100) % 2 ? 1 : 0.3);
      if (v.glow) v.glow.setPosition(k.x, k.y - 6 - bob).setDepth(k.y - 1).setScale((k.kind === 'prize' ? 2.2 : 1.4) * (1 + Math.sin(time / 180) * 0.12));
      if (Math.hypot(me.x - k.x, me.y - k.y) > 170) return;
      if (k.kind === 'gear') this.ui.text(k.x, k.y - 34 - bob, gearName(k.gear!), 14, css(rarityInk(k.gear!.rarity)), 0.5, 1);
      if (k.kind === 'prize') this.ui.text(k.x, k.y - 44 - bob, k.pick!.title, 13, '#ff9ae0', 0.5, 1);
    });
  }

  private props(time: number, w: World, me: Player) {
    const u = this.ui, f = w.floor;
    for (const wr of f.wraps) u.text(wr.tx * TILE + TILE / 2 + (wr.side === 'west' ? 44 : -44), wr.ty * TILE - 4, wr.side === 'west' ? '◄ other side' : 'other side ►', 11, '#2ee6d6', 0.5, 1, 0.7 + Math.sin(time / 200) * 0.3);
    const seen = new Set<number>();
    for (const p of f.props) {
      seen.add(p.id);
      let v = this.propV.get(p.id);
      if (!v) { v = this.makeProp(p); this.propV.set(p.id, v); }
      const near = Math.hypot(me.x - p.x, me.y - p.y);
      if (p.kind === 'elevator') {
        v.spr.setTexture(p.open ? 'prop_elevator_open' : 'prop_elevator_closed');
        u.text(p.x, p.y + 30, !p.open ? 'LOCKED' : f.def.kind === 'club' ? '$ CASH OUT $' : '▲ UP ▲', 14, p.open ? '#35d455' : '#ff5a5a', 0.5, 0, p.open ? 0.7 + Math.sin(time / 150) * 0.3 : 0.8);
        if (p.open && f.def.kind === 'club') u.text(p.x, p.y + 48, 'or KEEP CLIMBING ▲', 12, '#ffd23e', 0.5, 0);
      } else if (p.machine) {
        const m = p.machine, def = MACHINES[m.kind], free = m.free > 0;
        v.glow!.setAlpha(near < 700 ? 0.45 + Math.sin(time / 260 + p.id) * 0.2 : 0.2).setTint(free ? [def.color, 0xffffff, def.color2][Math.floor(time / 180) % 3] : def.color);
        u.text(p.x, p.y - 106, def.name, 13, css(def.color), 0.5, 1);
        if (near < 320) u.text(p.x, p.y - 92, free ? `FREE SPIN${m.free > 1 ? 'S x' + m.free : ''}!` : `${machinePrice(w, me, m)} chips`, 12, free ? (Math.floor(time / 200) % 2 ? '#9aff6a' : '#ffffff') : me.chips >= machinePrice(w, me, m) ? '#ffd23e' : '#ff8a8a', 0.5, 1);
        else if (free) u.text(p.x, p.y - 92, 'FREE SPIN!', 12, '#9aff6a', 0.5, 1, 0.8);
        const left = BONUS[m.kind].need - m.heat;
        if (m.heat > 0 && !m.hot && near < 500) u.text(p.x, p.y - 119, left === 1 ? 'BONUS NEXT SPIN!' : `bonus in ${left}`, left <= 2 ? 14 : 11, left <= 2 ? (Math.floor(time / 200) % 2 ? '#ffffff' : '#ffd23e') : '#ffe8a0', 0.5, 1);
      } else if (p.kind === 'sideSign') {
        const r = f.sideRooms.find((q) => q.id === p.room);
        if (r) u.text(p.x, p.y + 24, r.state === 'won' ? 'done' : r.state === 'lost' ? 'closed' : SIDE_GAMES[r.kind].title, 12, r.state === 'idle' ? '#ff9ae0' : '#8a7aa0', 0.5, 0);
        if (r?.state === 'idle' && near < 260) u.wrap(p.x, p.y + 40, 260, SIDE_GAMES[r.kind].how, 12, '#ffffff', 0.5);
      } else if (p.kind === 'globe' && near < 200) u.text(p.x, p.y - 34, 'breaks in one hit: freezes everyone near it', 11, '#9ae0ff', 0.5, 1);
      else if (p.kind === 'gold') u.text(p.x, p.y - 34, near < 240 ? 'shoot it for chips' : '$$$', 12, '#ffd23e', 0.5, 1);
      else if ((p.kind === 'buffetTable' || p.kind === 'samples' || p.kind === 'coaster')) { v.spr.setTint(p.used ? 0x6a6a7a : 0xffffff); u.text(p.x, p.y - (p.kind === 'coaster' ? 142 : 74), p.used ? (p.kind === 'coaster' ? 'RIDE CLOSED' : 'all gone') : p.kind === 'coaster' ? 'THE HIGH ROLLER COASTER' : p.kind === 'samples' ? 'FREE SAMPLES' : 'ALL YOU CAN EAT', 13, p.used ? '#7a7a8a' : '#5af0ff', 0.5, 1); }
      else if (p.kind === 'cashier') u.text(p.x, p.y - 104, 'CASHIER', 13, '#35d455', 0.5, 1);
      else if (p.kind === 'hat' && near < 220) u.text(p.x, p.y - 40, 'jump in: comes out of the other hat', 11, '#c08cff', 0.5, 1);
    }
    for (const [id, v] of this.propV) if (!seen.has(id)) { this.kill(v); this.propV.delete(id); }
  }
}
