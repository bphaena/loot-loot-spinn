// The heads-up display: health, chips, charms, guns, boss bar, map, prompts, big announcements.

import type Phaser from 'phaser';
import { playSound } from '../assets/loader';
import { CHIP_DENOMS, DASH, JIMMY, KILL_REWARD, LAP, SLICK, TILE } from '../data/balance';
import { CHARMS } from '../data/charms';
import { COASTER } from '../data/coaster';
import { ENEMIES } from '../data/enemies';
import { rarityInk } from '../data/rarities';
import { lightRadius, SIDE_GAMES } from '../data/rooms';
import { ruleById } from '../data/rules';
import { sampleById } from '../data/samples';
import { PARTS } from '../data/weapons';
import { gunStats } from '../sim/charms';
import { coasterTier, comboMult } from '../sim/coaster';
import { gearName, gunPower } from '../sim/gear';
import { sideRoomAt } from '../sim/map';
import { interactTarget } from '../sim/sim';
import { T_BATH, T_BOSS, T_COLD, T_SIDE, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Player, type World } from '../sim/types';
import { gunKey, gunTint } from './overlays';
import { css, Ui } from './ui';
import { bossTrick } from './worldView';

const W = 1280, H = 720;

export class Hud {
  private banner = { text: '', sub: '', t: 0, max: 1, color: '#ffffff' };
  private miniTex?: Phaser.Textures.CanvasTexture;
  private miniImg?: Phaser.GameObjects.Image;
  private miniG: Phaser.GameObjects.Graphics;
  private explored = new Uint8Array(0);
  private exploreT = 0;
  private mini = 2; // dots on screen for each tile on the map
  private bossFound = false;
  private shownHp = 100; private chipPop = 0; private lastChips = 0; private shownChips = 0; private bossHp = 1;

  constructor(private scene: Phaser.Scene, private u: Ui) { this.miniG = scene.add.graphics().setDepth(100000.7).setScrollFactor(0); }

  say(text: string, sub: string, color: string, seconds: number): void { this.banner = { text, sub, t: seconds, max: seconds, color }; }

  newFloor(w: World): void {
    const f = w.floor, tex = this.scene.textures;
    this.miniImg?.destroy(); this.miniImg = undefined; this.miniTex = undefined;
    if (tex.exists('minimap')) tex.remove('minimap');
    this.explored = new Uint8Array(f.w * f.h); this.bossFound = f.def.kind === 'penthouse'; this.exploreT = 0;
    if (f.def.kind !== 'fight') return;
    this.mini = Math.min(2, 244 / f.w); // big floors still fit in the corner
    const mc = document.createElement('canvas'); mc.width = f.w; mc.height = f.h;
    this.miniTex = tex.addCanvas('minimap', mc)!;
    this.miniImg = this.scene.add.image(W - 20 - f.w * this.mini, 46, 'minimap').setOrigin(0).setScale(this.mini).setScrollFactor(0).setDepth(100000.5).setAlpha(0.92);
  }

  /** Mark the tiles around the player as seen and paint them onto the minimap. */
  private explore(w: World, p: Player): void {
    const f = w.floor, tex = this.miniTex;
    if (!tex) return;
    const c = tex.getContext(), px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE), R = 15;
    let changed = false;
    for (let ty = Math.max(0, py - R); ty <= Math.min(f.h - 1, py + R); ty++) for (let tx = Math.max(0, px - R); tx <= Math.min(f.w - 1, px + R); tx++) {
      const i = ty * f.w + tx;
      if (this.explored[i] || (tx - px) ** 2 + (ty - py) ** 2 > R * R) continue;
      this.explored[i] = 1; changed = true;
      const t = f.tiles[i];
      if (t === T_BOSS && !this.bossFound) { this.bossFound = true; this.say('BOSS ROOM FOUND', 'marked in red on your map', '#ff3b3b', 2.2); playSound(this.scene, 'menu'); }
      c.fillStyle = t === T_WALL ? '#9a8ab8' : t === T_BATH ? '#6ac8ff' : t === T_WRAP ? '#2ee6d6' : t === T_BOSS ? '#a8202e' : t === T_SIDE ? '#8a4ad0' : t === T_COLD ? '#5ab0d8' : t === T_TABLE || t === T_SOLID ? '#5e3a50' : '#3a1a2c';
      c.fillRect(tx, ty, 1, 1);
    }
    if (changed) tex.refresh();
  }

  private hurt = 0;
  /** 0..1: how hard that hit was. */
  ouch(k: number): void { this.hurt = Math.max(this.hurt, Math.min(1, 0.45 + k * 2)); }

  hide(yes: boolean): void { this.miniImg?.setVisible(!yes); this.miniG.setVisible(!yes); }

  draw(time: number, dt: number, w: World, p: Player): void {
    const u = this.u, f = w.floor, boss = f.bossAwake || w.enemies.some((e) => e.type === 'bandit') ? w.enemies.find((e) => ENEMIES[e.type].boss && (e.bossRoom ? f.bossAwake : true)) : undefined;
    this.exploreT -= dt;
    if (this.exploreT <= 0) { this.exploreT = 0.15; this.explore(w, p); }
    // getting hit: the edges of the screen go red, the middle stays readable
    this.hurt = Math.max(0, this.hurt - dt * 2.6);
    for (let i = 0; i < 6 && this.hurt > 0; i++) u.frame(i * 9, i * 9, W - i * 18, H - i * 18, 0xff2a2a, 10, this.hurt * (0.62 - i * 0.1));
    if (f.coaster) { this.ride(time, w, p); this.bannerNow(dt); return; }

    const low = p.hp < p.maxHp * 0.3;
    if (low && !p.dead) u.frame(4, 4, W - 8, H - 8, 0xff3b3b, 8, 0.25 + Math.sin(time / 150) * 0.2);

    // ---- top left: you
    this.shownHp += (p.hp - this.shownHp) * Math.min(1, dt * 5);
    u.rect(18, 16, 296, 30, 0x0b0710, 0.9); u.rect(22, 20, 288, 22, 0x1a1020);
    u.rect(22, 20, 288 * Math.min(1, Math.max(0, this.shownHp / p.maxHp)), 22, 0xffffff, 0.8); u.rect(22, 20, 288 * Math.min(1, Math.max(0, p.hp / p.maxHp)), 22, low ? 0xff3b3b : 0x35d455);
    u.image(30, 31, 'icon_heart', 2.2); u.text(168, 31, `${Math.ceil(p.hp)} / ${p.maxHp}`, 16, '#ffffff', 0.5, 0.5);
    if (p.chips > this.lastChips) this.chipPop = 1;
    this.lastChips = p.chips; this.chipPop = Math.max(0, this.chipPop - dt * 5);
    const gap = p.chips - this.shownChips; this.shownChips = Math.abs(gap) < 1.5 ? p.chips : this.shownChips + gap * Math.min(1, dt * 10);
    u.image(36, 72, 'chip_5', 3 + this.chipPop * 0.6); u.loud(58, 72, Math.round(this.shownChips).toLocaleString('en-US'), 32 + this.chipPop * 4, '#ffd23e', 0, 0.5);
    // charms, in a strip under the chips
    const ids = Object.keys(p.charms);
    ids.forEach((id, i) => { const x = 32 + (i % 9) * 32, y = 110 + Math.floor(i / 9) * 32; u.image(x, y, `icon_${CHARMS[id].icon}`, 1.6); if (p.charms[id] > 1) u.text(x + 13, y + 14, `${p.charms[id]}`, 11, '#ffffff', 1, 1); });
    let ly = ids.length ? 134 + Math.floor((ids.length - 1) / 9) * 32 : 100;
    const line = (s: string, c: string, size = 13) => { u.text(20, ly, s, size, c); ly += size + 6; };
    if (p.boostStacks > 0) { line(`KILL RUSH x${p.boostStacks}`, '#5af0ff'); u.bar(140, ly - 13, 90, 4, p.boostT / KILL_REWARD.boostTime, 0x5af0ff); }
    if (p.jackpotT > 0) line('JACKPOT HITS! EVERY HIT CRITS', Math.floor(time / 90) % 2 ? '#ffd23e' : '#ffffff');
    if (p.classId === 'jimmy') {
      const fight = f.def.kind === 'fight' || f.def.kind === 'penthouse';
      line(`BUZZ ${p.buzz}   +${Math.round(p.buzz * JIMMY.damagePerBuzz * 100)}% damage  +${Math.round(p.buzz * JIMMY.fireRatePerBuzz * 100)}% fire rate`, '#9aff6a');
      if (p.withdrawal) line('WITHDRAWAL: weak until your next kill', Math.floor(time / 160) % 2 ? '#ff5a5a' : '#ffffff');
      else if (fight) { const soon = p.cravingT < 6; u.bar(22, ly + 3, 170, 7, p.cravingT / JIMMY.cravingTime, soon ? (Math.floor(time / 120) % 2 ? 0xff3b3b : 0xffd23e) : 0x9aff6a); u.text(204, ly + 6, `kill within ${p.cravingT.toFixed(0)}s`, 12, soon ? '#ff8a8a' : '#c8b8e0', 0, 0.5); ly += 20; }
    }
    if (p.sampleT > 0) { const s = sampleById(p.sample); if (s) line(`${s.label} ${p.sampleT.toFixed(0)}s`, s.good ? '#9aff6a' : '#ff8a8a', 12); }
    if (p.inSafeRoom) line('SAFE ROOM: nothing can hurt you in here', '#6ac8ff');
    const drainer = f.bossAwake && w.enemies.find((e) => e.type === 'speeddealer');
    if (drainer) { const ai = ENEMIES.speeddealer.ai; line(`HE IS TAKING YOUR CHIPS: -${Math.round(Math.min(ai.drainMax, ai.drainStart + ai.drainGrowth * f.fightT))} a second`, Math.floor(time / 200) % 2 ? '#ff5a5a' : '#ffd23e'); }

    // ---- top middle: the boss, or the floor's jackpot
    if (boss) {
      const k = Math.max(0, boss.hp / boss.maxHp); this.bossHp += (k - this.bossHp) * Math.min(1, dt * 4); if (this.bossHp < k) this.bossHp = k;
      const trick = bossTrick(w, boss);
      u.loud(640, 26, ENEMIES[boss.type].name, 26, '#ff5a5a');
      u.rect(376, 44, 528, 22, 0x0b0710); u.rect(380, 48, 520, 14, 0x2a0a12); u.rect(380, 48, 520 * Math.min(1, this.bossHp), 14, 0xffffff, 0.8); u.rect(380, 48, 520 * k, 14, trick ? (trick.open ? 0xffd23e : 0x7a7a9a) : 0xff3b3b);
      if (trick) u.text(640, 76, trick.text, trick.open ? 18 : 14, trick.open ? (Math.floor(time / 90) % 2 ? '#ffe14a' : '#ffffff') : '#c8c8e8', 0.5, 0.5);
      if (boss.type === 'bandit' && boss.state === 'pull') u.loud(640, 104, 'UNLOAD ON HIM! JAM HIM!', 30, '#ffe14a');
    } else {
      this.bossHp = 1;
      const jf = w.jackpot.value / w.jackpot.target;
      u.bar(500, 20, 280, 12, jf, [0xff5ad1, 0xffd23e, 0x2ee6d6][Math.floor(time / 200) % 3], 0x2a0a1c); u.text(640, 26, 'HOUSE JACKPOT', 11, '#ffffff', 0.5, 0.5);
      if (this.banner.t <= 0) u.text(640, 46, f.objectiveDone && f.def.kind === 'fight' ? 'BOSS DOWN. Spend your chips, then take the elevator ▲' : '', 13, '#9aff6a', 0.5, 0.5);
    }
    const rule = ruleById(f.rule);
    if (rule) u.text(640, boss ? 104 : 66, `HOUSE RULE: ${rule.name} (${rule.desc})`, 12, '#ff8a8a', 0.5, 0.5);

    // side room games
    const room = sideRoomAt(f, p.x, p.y);
    if (room?.state === 'active') {
      const G = SIDE_GAMES, crew = w.enemies.some((e) => e.room === room.id && !e.dead && !e.card);
      if (room.kind === 'club21') {
        u.loud(640, 112, `${room.sum}`, 60, room.sum > 15 ? '#ffd23e' : '#ffffff'); u.text(640, 150, crew ? 'THE PIT CREW IS HERE' : `you need exactly 21. That is ${21 - room.sum} more`, 14, crew ? '#ff8a8a' : '#ffffff', 0.5, 0.5);
        u.text(640, 170, `HAND ${Math.min(G.club21.hands, room.stage + 1)} OF ${G.club21.hands}     BUSTS ${room.busts} / ${G.club21.maxBusts}`, 12, '#c8b8e0', 0.5, 0.5);
      } else if (room.kind === 'vip') u.loud(640, 100, `ROUND ${Math.min(G.vip.rounds.length, room.stage + 1)} OF ${G.vip.rounds.length}`, 32, '#ffd23e');
      else if (room.kind === 'hotseat') { u.bar(440, 92, 400, 22, room.fill, room.light && Math.hypot(p.x - room.light.x, p.y - room.light.y) < lightRadius(room.fill) ? 0xffe14a : 0x8a7aa0); u.text(640, 103, `STAY IN THE LIGHT     ${Math.max(0, Math.ceil(G.hotseat.limit - room.t))}s`, 14, '#ffffff', 0.5, 0.5); }
      else u.text(640, 190, `${Math.max(0, room.wave)} balls left`, 14, '#ffd23e', 0.5, 0.5);
    }
    const r = f.roulette;
    if (r) {
      const col = r.call === 0 ? '#ff4a5a' : '#ffffff', y = boss ? 146 : 128;
      u.rect(500, y - 32, 280, 64, r.call === 0 ? 0xa01020 : 0x0c0812, 0.92); u.frame(500, y - 32, 280, 64, 0x9aff6a, 4);
      u.loud(596, y, r.call === 0 ? 'RED' : 'BLACK', 40, col); u.loud(724, y, `${Math.max(0, r.t).toFixed(1)}`, 40, r.t < 1.2 ? '#ffd23e' : '#ffffff');
      u.text(640, y + 44, 'stand on this colour when the ball lands', 12, '#ffffff', 0.5, 0.5);
    }

    // ---- top right: where you are
    u.text(W - 20, 12, `${f.def.title}`, 13, '#ffd23e', 1, 0); u.text(W - 20, 28, `${Math.floor(w.time / 60)}:${String(Math.floor(w.time % 60)).padStart(2, '0')}${w.floorIndex >= LAP ? '   ENDLESS' : ''}`, 12, '#c8b8e0', 1, 0);
    this.map(time, w, p);

    // ---- bottom right: guns
    const st = gunStats(p), g = p.weapon, gx = W - 330, gy = H - 118;
    u.rect(gx, gy, 312, 100, 0x0b0710, 0.78); u.frame(gx, gy, 312, 100, rarityInk(g.rarity), 2);
    u.image(gx + 44, gy + 32, gunKey(g), 4, gunTint(g)); u.text(gx + 90, gy + 8, gearName(g), gearName(g).length > 24 ? 11 : 13, css(rarityInk(g.rarity)));
    if (p.reloadT > 0) { u.text(gx + 90, gy + 26, p.scrounging ? 'scrounging...' : 'reloading...', 18, '#ffffff'); u.bar(gx + 92, gy + 52, 150, 5, 1 - p.reloadT / (st.reloadTime * (p.scrounging ? 2 : 1)), 0xffffff); }
    else { u.loud(gx + 90, gy + 40, `${p.mag}`, 34, p.mag === 0 ? '#ff5a5a' : '#ffffff', 0, 0.5); u.text(gx + 94 + String(p.mag).length * 18, gy + 44, `/ ${p.reserve}`, 15, p.reserve === 0 ? '#ff8a8a' : '#c8b8e0', 0, 0.5); }
    u.text(gx + 302, gy + 30, `PWR ${Math.round(gunPower(g))}`, 12, '#ffd23e', 1, 0);
    if (g.durability < 40) u.text(gx + 302, gy + 46, g.durability <= 0 ? 'BROKEN' : `worn ${Math.round(g.durability)}%`, 11, '#ff8a8a', 1, 0);
    g.parts.forEach((q, i) => { if (q) { u.rect(gx + 90 + i * 34, gy + 62, 30, 30, rarityInk(q.rarity), 0.35); u.image(gx + 105 + i * 34, gy + 77, `icon_${PARTS[q.id].icon}`, 1.6); } });
    if (p.stash) { u.text(gx + 6, gy + 60, '[Q]', 11, '#c8b8e0'); u.image(gx + 44, gy + 80, gunKey(p.stash), 2.4, gunTint(p.stash)); }

    // ---- bottom middle: dash, parry, chips to throw
    const pip = (x: number, key: string, label: string, cd: number, max: number, color: number) => {
      const ok = cd <= 0;
      u.bar(x, H - 24, 104, 7, ok ? 1 : 1 - cd / max, ok ? color : 0x6a6a7a); u.text(x + 52, H - 38, `${key} ${label}`, 12, ok ? css(color) : '#7a6a90', 0.5, 0.5);
    };
    pip(420, 'SHIFT', 'dash', p.dashCd, DASH.cooldown, 0x5af0ff);
    if (p.classId === 'slick') {
      if (p.focusOn) { u.bar(536, H - 24, 104, 7, p.parryT / Math.max(0.01, p.focusMax), 0xffd23e); u.text(588, H - 38, `FOCUS ${p.parryT.toFixed(1)}s`, 12, '#ffd23e', 0.5, 0.5); } else pip(536, 'SPACE', 'focus', p.parryCd, p.parryCdMax, 0xffd23e);
      const any = p.count > 0, heat = p.focusUses % SLICK.heatLimit;
      u.text(588, H - 82, `COUNT ${p.count} / ${SLICK.maxCount}`, 17, any ? '#ffd23e' : '#7a6a90', 0.5, 0.5); u.bar(508, H - 70, 160, 5, p.count / SLICK.maxCount, 0xffd23e); u.text(588, H - 57, 'hold F: burst   hold G: heal', 11, any ? '#ffffff' : '#7a6a90', 0.5, 0.5);
      if (heat >= 3) { u.text(690, H - 82, 'HEAT', 11, heat >= SLICK.heatLimit - 2 ? '#ff5a5a' : '#c8b8e0', 0, 0.5); for (let i = 0; i < SLICK.heatLimit; i++) u.rect(690 + i * 8, H - 73, 6, 9, i < heat ? 0xff7a3e : 0x2a2030); }
    } else pip(536, 'SPACE', 'parry', p.parryCd, p.parryCdMax, 0xffffff);
    let idx = p.chipIdx; while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
    u.image(686, H - 32, `chip_${idx}`, 3); u.text(706, H - 44, `throw ${CHIP_DENOMS[idx].value}`, 13, '#ffffff'); u.text(706, H - 28, 'right click  [wheel]', 10, '#a898c0');

    // ---- the [E] prompt
    const t = !p.menu && !p.picks.length && !p.dead ? interactTarget(w, p) : null;
    if (t) { const wd = t.label.length * 9.7 + 80, H = p.classId === 'slick' ? 674 : 720; u.rect(640 - wd / 2, H - 76, wd, 30, 0x0b0710, 0.94); u.frame(640 - wd / 2, H - 76, wd, 30, 0x5af0ff, 2); u.text(640, H - 61, `[E] ${t.label}`, 16, '#ffffff', 0.5, 0.5); }

    this.arrows(time, w, p, !!boss);
    this.bannerNow(dt);
  }

  private bannerNow(dt: number): void {
    const b = this.banner;
    if (b.t <= 0) return;
    b.t -= dt;
    const age = b.max - b.t, k = Math.min(1, age * 7), a = Math.min(1, b.t * 3), u = this.u;
    u.rect(0, 210 - 46 * k, W, 92 * k, 0x05030a, 0.55 * a);
    u.loud(640, b.sub ? 198 : 210, b.text, b.text.length > 30 ? 40 : 54, b.color, 0.5, 0.5, a).setScale(1 + (1 - k) * 0.6);
    if (b.sub) u.text(640, 238, b.sub, 16, '#ffffff', 0.5, 0.5, a);
  }

  private map(time: number, w: World, p: Player): void {
    const f = w.floor, mg = this.miniG.clear();
    if (!this.miniImg) return;
    const k = this.mini, x0 = this.miniImg.x, y0 = this.miniImg.y, at = (x: number, y: number): [number, number] => [x0 + (x / TILE) * k, y0 + (y / TILE) * k], seen = (x: number, y: number) => !!this.explored[Math.floor(y / TILE) * f.w + Math.floor(x / TILE)];
    this.u.rect(x0 - 4, y0 - 4, f.w * k + 8, f.h * k + 8, 0x0b0710, 0.8); this.u.frame(x0 - 4, y0 - 4, f.w * k + 8, f.h * k + 8, 0x4a3a6a, 2);
    for (const q of f.props) {
      if (!seen(q.x, q.y)) continue;
      const [x, y] = at(q.x, q.y);
      if (q.machine) { const on = q.machine.free > 0 && Math.floor(time / 300) % 2; mg.fillStyle(0x0b0710, 1).fillCircle(x, y, 5).fillStyle(on ? 0xffffff : 0xffd23e, 1).fillCircle(x, y, 3.6); }
      else if (q.kind === 'cashier') mg.fillStyle(0x35d455, 1).fillRect(x - 3, y - 3, 6, 6);
      else if (q.kind === 'elevator') mg.fillStyle(q.open ? 0x35d455 : 0xff5a5a, 1).fillTriangle(x - 5, y + 4, x + 5, y + 4, x, y - 5);
    }
    for (const q of w.pickups) if ((q.kind === 'prize' || q.kind === 'gear') && seen(q.x, q.y)) { const [x, y] = at(q.x, q.y); mg.fillStyle(0xff5ad1, 1).fillRect(x - 2.5, y - 2.5, 5, 5); }
    for (const e of w.enemies) if (e.angry && !ENEMIES[e.type].prop) { const [x, y] = at(e.x, e.y); mg.fillStyle(0xff3b3b, 1).fillRect(x - 1.5, y - 1.5, 3, 3); }
    const [x, y] = at(p.x, p.y); mg.fillStyle(0xffffff, 1).fillCircle(x, y, 3.4 + Math.sin(time / 150) * 0.8);
    this.u.text(x0 + (f.w * k) / 2, y0 + f.h * k + 8, 'gold: slots  red: boss', 10, '#a898c0', 0.5, 0);
  }

  /** Arrows at the edge of the screen: the nearest machine you can afford, loot, the boss door, the open elevator. */
  private arrows(time: number, w: World, p: Player, boss: boolean): void {
    const f = w.floor, cam = this.scene.cameras.main, seen = (x: number, y: number) => !this.miniTex || !!this.explored[Math.floor(y / TILE) * f.w + Math.floor(x / TILE)];
    const arrow = (x: number, y: number, label: string, color: number) => {
      const sx = x - cam.scrollX, sy = y - cam.scrollY;
      if (sx > 40 && sx < W - 40 && sy > 60 && sy < H - 60) return;
      const a = Math.atan2(sy - H / 2, sx - W / 2), k = Math.min((W / 2 - 60) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 150) / Math.abs(Math.sin(a) || 1e-6)), ax = W / 2 + Math.cos(a) * k, ay = H / 2 + Math.sin(a) * k, s = 13 + Math.sin(time / 160) * 2;
      this.u.g.fillStyle(0x0b0710, 0.8).fillCircle(ax, ay, 20); this.u.g.fillStyle(color, 1).fillTriangle(ax + Math.cos(a) * s, ay + Math.sin(a) * s, ax + Math.cos(a + 2.5) * s, ay + Math.sin(a + 2.5) * s, ax + Math.cos(a - 2.5) * s, ay + Math.sin(a - 2.5) * s);
      this.u.text(ax, ay + 28, `${label} ${Math.round(Math.hypot(x - p.x, y - p.y) / TILE)}m`, 11, css(color), 0.5, 0.5);
    };
    if (boss) return;
    const near = <T extends { x: number; y: number }>(l: T[]) => l.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const slot = near(f.props.filter((q) => q.machine && seen(q.x, q.y))); if (slot) arrow(slot.x, slot.y, 'SLOTS', 0xffd23e);
    const prize = near(w.pickups.filter((k) => k.kind === 'prize')); if (prize) arrow(prize.x, prize.y, 'PRIZE', 0xff5ad1);
    if (f.objectiveDone) { const e = f.props.find((q) => q.kind === 'elevator'); if (e) arrow(e.x, e.y, 'ELEVATOR', 0x35d455); } else if (f.bossRoom && this.bossFound) arrow(f.bossRoom.doorX, f.bossRoom.doorY, 'BOSS', 0xff5a5a);
  }

  /** The rollercoaster has its own scoreboard. */
  private ride(time: number, w: World, p: Player): void {
    const u = this.u, c = w.floor.coaster!, T = COASTER.tiers, tier = coasterTier(c.score), next = T[tier + 1];
    u.rect(0, 0, W, 76, 0x0b0710, 0.75); u.loud(640, 32, c.score.toLocaleString('en-US'), 54, '#ffd23e');
    u.text(640, 66, next ? `${(next.score - c.score).toLocaleString('en-US')} more for ${next.name}` : 'GOLD!!! KEEP SHOWING OFF', 13, '#ffffff', 0.5, 0.5);
    u.loud(1130, 34, `x${comboMult(c.combo)}`, 48, ['#ffffff', '#ffffff', '#9aff6a', '#5af0ff', '#ff5ad1', '#ffd23e'][comboMult(c.combo)]); u.text(1200, 34, `${c.combo}\nhits`, 14, '#ffffff', 0.5, 0.5); u.bar(1080, 64, 160, 5, c.comboT / COASTER.comboTime, 0xffd23e);
    T.forEach((t, i) => { if (i) { u.rect(30 + (i - 1) * 104, 14, 96, 44, tier >= i ? 0x7a5a1a : 0x1a1424); u.text(78 + (i - 1) * 104, 28, t.name, 13, tier >= i ? '#ffd23e' : '#8a7aa0', 0.5, 0.5); u.text(78 + (i - 1) * 104, 46, t.score.toLocaleString('en-US'), 11, '#c8b8e0', 0.5, 0.5); } });
    u.bar(240, H - 34, 800, 8, c.dist / c.length, 0xff5a5a); u.image(240 + 800 * Math.min(1, c.dist / c.length), H - 42, 'prop_cart', 1.6);
    u.text(640, H - 16, 'AIM + CLICK: shoot     W / S: lean     SHIFT: duck under the signs     do not shoot grandma', 13, '#ffffff', 0.5, 0.5);
    if (c.t < COASTER.startDelay) { const n = Math.ceil(COASTER.startDelay - c.t); u.loud(640, 210, n > 0 ? `${n}` : 'GO!', 130, '#ffffff'); u.text(640, 300, 'It is a cardboard shooting gallery. Hit a streak for a multiplier.', 17, '#ffffff', 0.5, 0.5); }
    void p; void time;
  }
}
