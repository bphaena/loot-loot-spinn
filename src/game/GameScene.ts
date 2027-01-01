// The game screen: runs the rules (src/sim), passes them the player's input, and shows the result.
// Drawing the floor is in worldView.ts, slot machines in machineView.ts, menus in overlays.ts, the HUD in hud.ts.

import Phaser from 'phaser';
import { createAssets, cycleSound, playSound } from '../assets/loader';
import { duckMusic, musicOn, setMusic } from '../assets/music';
import { CLASSES } from '../data/classes';
import { ENEMIES } from '../data/enemies';
import { THEMES } from '../data/floors';
import { rarityInk } from '../data/rarities';
import { ruleById } from '../data/rules';
import { ARRIVE, BARKS, BOSS_LINES, ENDING } from '../data/story';
import { gearName } from '../sim/gear';
import { createWorld, enterFloor, step, STEP } from '../sim/sim';
import type { Action, InputCmd, Player, SimEvent, World } from '../sim/types';
import { Dialog } from './dialog';
import type { EndData } from './EndScene';
import { feedbackReady, openFeedback, setFeedbackInfo } from './feedback';
import { Hud } from './hud';
import { MachineView } from './machineView';
import { RES } from './main';
import { drawBlackjack, drawCashier, drawElevator, drawPause, drawPick } from './overlays';
import { save, store } from './save';
import { css, fitCamera, FONT, Ui } from './ui';
import { S, WorldView } from './worldView';

const W = 1280, H = 720;
const noEdges = () => ({ dash: false, parry: false, switchWeapon: false, reload: false, interact: false, chipNext: false, chipPrev: false });

export class GameScene extends Phaser.Scene {
  world!: World;
  private localId = 0;
  private acc = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private edges = noEdges();
  private actions: Action[] = [];
  private paused = false;
  private hitstop = 0;
  private wheel = 0;
  private wasDown = false;
  private fireLock = false; // the click that closed a menu should not also fire the gun
  private snapCamera = true;
  private ended = false;
  private hud!: Hud; private hudUi!: Ui; private menuUi!: Ui; private talkUi!: Ui; private pauseUi!: Ui;
  private view!: WorldView; private slots!: MachineView; private talk!: Dialog;
  private pickAge = 0; private pickSeen: unknown = null;
  private holdT = 0;
  private barkT = 4; private hintT = 1;
  private classId = 'kenny';

  constructor() { super('Game'); }

  init(data: { classId?: string }) { if (data?.classId && CLASSES[data.classId]?.playable) this.classId = data.classId; }

  create() {
    createAssets(this);
    this.acc = 0; this.ended = false; this.actions = []; this.edges = noEdges(); this.snapCamera = true; this.paused = false; this.hitstop = 0; this.fireLock = true; this.pickSeen = null; this.barkT = 4;
    this.cameras.main.setBackgroundColor('#0b0710');
    fitCamera(this, RES);
    this.world = createWorld((Math.random() * 2 ** 31) | 0, [this.classId]);
    this.view = new WorldView(this);
    this.hudUi = new Ui(this, 100000, 0); this.hud = new Hud(this, this.hudUi);
    this.slots = new MachineView(this, 100010);
    this.menuUi = new Ui(this, 100050, 0); this.talkUi = new Ui(this, 100060, 0); this.pauseUi = new Ui(this, 100070, 0);
    this.talk = new Dialog(this);
    save.runs++; store();

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,F,G,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.addCapture('TAB,SPACE,UP,DOWN');
    this.input.mouse?.disableContextMenu();
    // one-shot key presses (listening to the key event itself means even a very quick tap is never missed)
    const names: Record<string, string> = { ONE: '1', TWO: '2', THREE: '3', FOUR: '4', FIVE: '5', SIX: '6', LEFT: 'A', RIGHT: 'D' };
    for (const key of 'SPACE,SHIFT,R,E,Q,C,F,H,B,A,D,LEFT,RIGHT,ONE,TWO,THREE,FOUR,FIVE,SIX,ESC,P,TAB,M'.split(',')) {
      this.input.keyboard!.on(`keydown-${key}`, (ev: KeyboardEvent) => { if (!ev.repeat) this.key(names[key] ?? key); });
    }
    const blur = () => { if (this.world?.status === 'playing' && !this.ended && !this.me.menu) this.paused = true; };
    this.game.events.on(Phaser.Core.Events.BLUR, blur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.game.events.off(Phaser.Core.Events.BLUR, blur); this.slots.close(); setMusic(''); });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.wheel += Math.sign(dy); });
    setFeedbackInfo(() => `playing ${this.me.classId} on floor ${this.world.floorIndex + 1} (${this.world.floor.def.title}), ${Math.floor(this.world.time)}s in`);
    const hook = (window as unknown as { __lls: Record<string, unknown> }).__lls;
    hook.world = () => this.world;
    hook.enterFloor = (i: number, theme?: string) => enterFloor(this.world, i, theme);
    hook.paused = () => this.paused;
  }

  private get me(): Player { return this.world.players[this.localId]; }

  // ------------------------------------------------------------------ keys

  private key(k: string): void {
    const p = this.me, w = this.world, num = '1234'.indexOf(k);
    if (k === 'M') { const m = cycleSound(); musicOn(m === 0); this.hud.say(['SOUND: ALL ON', 'MUSIC OFF', 'ALL SOUND OFF'][m], '', '#ffffff', 1.2); return; }
    if (w.status !== 'playing') return;
    if (k === 'P' || k === 'TAB' || (k === 'ESC' && (this.paused || (!p.menu && !p.picks.length)))) { this.paused = !this.paused; playSound(this, 'pause'); return; }
    if (this.paused || this.slots.dooming) return;
    if (p.picks.length) {
      if (this.slots.partying) { this.slots.hurry(); return; }
      if (num >= 0 && this.pickAge > 0.3) this.actions.push({ type: 'pick', index: num });
      return;
    }
    const kind = p.menu?.kind;
    if (kind) {
      if (k === 'ESC') { this.actions.push({ type: 'closeMenu' }); return; }
      if (k === 'E') { this.edges.interact = true; return; }
      if (kind === 'machine') { const m = w.floor.props.find((q) => q.id === p.menu!.propId)?.machine, a = m && this.slots.key(k, m); if (a) this.actions.push(a); }
      else if (kind === 'cashier' && num >= 0 && num < 3) this.actions.push({ type: 'buy', item: (['health', 'ammo', 'repair'] as const)[num] });
      else if (kind === 'elevator' && num >= 0 && num < 2) {
        if (w.floor.def.kind === 'club') this.actions.push({ type: 'elevator', choice: num ? 'climb' : 'cashOut' }); else if (w.floor.next[num]) this.actions.push({ type: 'elevator', choice: 'climb', theme: w.floor.next[num] });
      } else if (kind === 'blackjack') { const mv = ({ 1: 'hit', 2: 'stand', 3: 'double', F: 'deal', SPACE: 'deal', A: 'betDown', D: 'betUp' } as const)[k as 'F']; if (mv) this.actions.push({ type: 'blackjack', move: mv }); }
      if (k === 'Q') this.edges.switchWeapon = true;
      return;
    }
    if (k === 'SPACE') this.edges.parry = true; else if (k === 'SHIFT') this.edges.dash = true; else if (k === 'R') this.edges.reload = true; else if (k === 'E') this.edges.interact = true; else if (k === 'Q') this.edges.switchWeapon = true; else if (k === 'C') this.edges.chipNext = true;
  }

  // ------------------------------------------------------------------ frame

  update(time: number, deltaMs: number) {
    if (this.ended) return;
    const w = this.world, dt = Math.min(0.1, deltaMs / 1000), cmd = this.readInput();
    if (this.hitstop > 0) this.hitstop -= dt;
    else if (!this.paused && !this.slots.dooming) this.acc += dt;
    let stepped = false;
    while (this.acc >= STEP) {
      stepped = true;
      step(w, { [this.localId]: cmd });
      // one-shot presses are used up by the first step that sees them
      Object.assign(cmd, noEdges()); cmd.actions = [];
      this.acc -= STEP;
      for (const ev of w.events.splice(0)) this.onEvent(ev);
      if (this.hitstop > 0 || this.slots.dooming) { this.acc = 0; break; }
    }
    // a key press waits for the next step that can use it (but is dropped while paused)
    if (stepped || this.paused) { this.edges = noEdges(); this.actions = []; }

    const p = this.me, mouse = this.hudUi;
    const covered = this.slots.isOpen;
    if (!covered) { this.updateCamera(dt); this.view.draw(time, this.paused ? 0 : dt, w, p); }
    this.hudUi.begin(); this.hud.hide(covered);
    if (!covered) this.hud.draw(time, dt, w, p);
    this.hudUi.end();

    // slot machine on screen?
    const prop = p.menu?.kind === 'machine' ? w.floor.props.find((q) => q.id === p.menu!.propId) : undefined;
    if (prop && this.slots.propId !== prop.id) { this.slots.open(prop); this.fireLock = true; }
    else if (!prop && this.slots.isOpen && !this.slots.dooming) { this.slots.close(); this.snapCamera = false; this.fireLock = true; }
    const choosing = p.picks.length > 0 && !this.slots.partying && !this.slots.dooming && !p.dead;
    if (this.slots.isOpen) {
      const shown = prop ?? w.floor.props.find((q) => q.id === this.slots.propId);
      if (shown?.machine) this.actions.push(...this.slots.update(time, this.paused ? 0 : dt, w, p, shown, { mx: mouse.mx, my: mouse.my, click: mouse.click && !choosing && !this.paused }));
      // F held down: again, again, again
      this.holdT = this.keys.F.isDown || this.keys.SPACE.isDown ? this.holdT + dt : 0;
      if (this.holdT > 0.35 && !this.paused && !choosing && prop?.machine && !this.actions.length) { const a = this.slots.again(prop.machine, w, p); if (a) this.actions.push(a); }
      if (this.slots.leaving) { this.slots.leaving = false; this.actions.push({ type: 'closeMenu' }); }
    }
    // everything that opens over the top
    const u = this.menuUi; u.begin(); u.mouse(mouse);
    if (choosing) {
      if (this.pickSeen !== p.picks[0]) { this.pickSeen = p.picks[0]; this.pickAge = 0; playSound(this, 'prize'); }
      this.pickAge += dt; this.fireLock = true; if (this.pickAge < 0.3 || this.paused) u.click = false;
      drawPick(u, time, this.pickAge, p, p.picks[0], this.actions);
    } else {
      this.pickSeen = null;
      if (this.paused) u.click = false;
      if (p.menu && p.menu.kind !== 'machine') this.fireLock = true;
      if (p.menu?.kind === 'cashier') drawCashier(u, w, p, this.actions);
      else if (p.menu?.kind === 'blackjack') drawBlackjack(u, p, this.actions);
      else if (p.menu?.kind === 'elevator') drawElevator(u, time, w, this.actions);
    }
    u.end();
    this.talkUi.begin(); this.talk.draw(this.talkUi, dt, p.classId, this.paused || covered || choosing || !!p.menu); this.talkUi.end();
    const q = this.pauseUi; q.begin(); q.mouse(mouse);
    if (this.paused) {
      const r = drawPause(q, w, p);
      if (q.button(24, 616, 240, 40, 'BACK TO THE GAME', true, 0x35d455, 14)) this.paused = false;
      if (feedbackReady() && q.button(520, 616, 240, 40, 'SEND FEEDBACK', true, 0x2ee6d6, 14)) openFeedback(this.game);
      if (r.quit) { this.paused = false; p.hp = 0; p.dead = true; w.status = 'lost'; w.endT = 0; }
    }
    q.end();

    if (!this.paused) { this.hints(dt); this.barks(dt); }
    this.music();
    if (w.status !== 'playing' && w.endT <= 0) this.finish();
  }

  private finish(): void {
    this.ended = true;
    const w = this.world, p = this.me, floors = w.floorIndex + 1;
    const best = save.best[p.classId] ?? 0, record = floors > best;
    save.best[p.classId] = Math.max(best, floors); if (w.status === 'won') save.wins++; store();
    const data: EndData = {
      won: w.status === 'won', beaten: w.beaten, floor: w.floor.def.title, floorNumber: floors, classId: p.classId, chips: p.chips, weapon: gearName(p.weapon), gun: p.weapon,
      charms: { ...p.charms }, time: w.time, stats: { ...w.stats }, record, best: save.best[p.classId],
    };
    this.scene.start('End', data);
  }

  private readInput(): InputCmd {
    const k = this.keys, ptr = this.input.activePointer, cam = this.cameras.main, busy = !!this.me.menu || this.me.picks.length > 0;
    if (this.wheel > 0) this.edges.chipNext = true;
    if (this.wheel < 0) this.edges.chipPrev = true;
    this.wheel = 0;
    const down = ptr.leftButtonDown();
    this.hudUi.click = down && !this.wasDown;
    this.wasDown = down;
    if (!down) this.fireLock = false;
    this.hudUi.mx = ptr.x / RES; this.hudUi.my = ptr.y / RES;
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    return {
      moveX: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0), moveY: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      aimX: wp.x, aimY: wp.y + 16, fire: down && !this.fireLock && !busy, throwHeld: ptr.rightButtonDown() && !busy, burstHeld: k.F.isDown && !busy, healHeld: k.G.isDown && !busy,
      ...this.edges, actions: this.actions,
    };
  }

  private updateCamera(dt: number) {
    const cam = this.cameras.main, p = this.me, ptr = this.input.activePointer, c = this.world.floor.coaster;
    const tx = p.x + (c ? 300 : 0) + (ptr.x / RES - W / 2) * (c ? 0.05 : 0.18) - W / 2, ty = p.y - 20 + (ptr.y / RES - H / 2) * (c ? 0.05 : 0.18) - H / 2;
    // in a boss fight the picture leans towards the boss, so you can see what he is up to
    const boss = this.world.floor.bossAwake ? this.world.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss) : undefined;
    const lean = (d: number, most: number) => Math.max(-most, Math.min(most, d * 0.46)), bx = boss && !this.me.menu ? lean(boss.x - p.x, 260) : 0, by = boss && !this.me.menu ? lean(boss.y - 70 - p.y, 200) : 0;
    const k = this.snapCamera ? 1 : 1 - Math.pow(c ? 0.00001 : 0.0005, dt);
    this.snapCamera = false;
    cam.scrollX += (tx + bx - cam.scrollX) * k; cam.scrollY += (ty + by - cam.scrollY) * k;
  }

  private music(): void {
    const w = this.world, f = w.floor, boss = f.bossAwake && !f.objectiveDone, bandit = w.enemies.some((e) => e.type === 'bandit');
    setMusic(w.status !== 'playing' ? '' : bandit ? 'boss0' : boss ? (f.def.kind === 'penthouse' ? 'boss0' : 'boss') : f.def.kind === 'penthouse' ? 'vault' : THEMES[f.def.theme].music);
    duckMusic(this.slots.isOpen || this.paused);
  }

  // ------------------------------------------------------------------ tips and chatter

  private hints(dt: number): void {
    this.hintT -= dt;
    if (this.hintT > 0) return;
    this.hintT = 0.25;
    const w = this.world, p = this.me, f = w.floor, near = (x: number, y: number, r: number) => Math.hypot(x - p.x, y - p.y) < r;
    if (p.menu || p.picks.length || f.coaster || f.def.kind === 'club') return;
    if (w.time > 2.5) this.talk.hint('move');
    if (w.time > 9 && f.props.some((q) => q.machine && near(q.x, q.y, 420))) this.talk.hint('slot');
    if (f.props.some((q) => q.machine?.kind === 'gunsmith' && near(q.x, q.y, 240))) this.talk.hint('gunsmith');
    const foe = w.enemies.find((e) => e.angry && near(e.x, e.y, 300) && (e.state === 'windup' || e.state.endsWith('Wind')));
    if (foe) this.talk.hint(foe.state === 'chargeWind' ? 'purple' : 'parry');
    if (w.projectiles.some((q) => !q.fromPlayer && q.unblockable && near(q.x, q.y, 260))) this.talk.hint('purple');
    if (p.chips > 450 && w.stats.kills > 6 && !(f.bossAwake && !f.objectiveDone)) this.talk.hint('chips');
    if (p.inSafeRoom) this.talk.hint('bath');
    if (f.bossRoom && !f.bossAwake && !f.objectiveDone && near(f.bossRoom.doorX, f.bossRoom.doorY, 330)) this.talk.hint('boss');
    if (f.sideRooms.some((r) => r.state === 'idle' && near(r.doorX, r.doorY, 260))) this.talk.hint('side');
    if (p.stash) this.talk.hint('gun2');
    if (w.stats.kills > 14) this.talk.hint('chipthrow');
    if (w.enemies.some((e) => e.elite && near(e.x, e.y, 340))) this.talk.hint('elite');
  }

  private barks(dt: number): void {
    this.barkT -= dt;
    if (this.barkT > 0 || this.world.frozen) return;
    this.barkT = 3.5 + Math.random() * 4;
    const p = this.me, near = this.world.enemies.filter((e) => e.angry && BARKS[e.type] && Math.hypot(e.x - p.x, e.y - p.y) < 420);
    if (!near.length) return;
    const e = Phaser.Math.RND.pick(near);
    this.float(e.x, e.y - 74, Phaser.Math.RND.pick(BARKS[e.type]), '#ffffff', 14, 1700);
  }

  private arrive(): void {
    const w = this.world, f = w.floor, lines = ARRIVE[f.def.theme], rule = ruleById(f.rule);
    this.hud.say(f.def.title.toUpperCase(), rule ? `HOUSE RULE: ${rule.name}. ${rule.desc}` : f.def.objective, rule ? '#ff8a5a' : '#ffd23e', 3.2);
    if (lines) this.talk.say('bigcasino', w.floorIndex === 0 && save.runs > 1 ? lines[1 + ((save.runs - 2) % (lines.length - 1))] : lines[Math.min(lines.length - 1, w.beaten ? 1 : 0)]);
    if (THEMES[f.def.theme].tip && f.def.kind === 'fight') this.float(this.me.x, this.me.y - 110, THEMES[f.def.theme].tip!, '#9ae8ff', 14, 5200);
  }

  // ------------------------------------------------------------------ events from the simulation

  private onEvent(ev: SimEvent) {
    const cam = this.cameras.main, w = this.world, snd = (n: string) => playSound(this, n);
    switch (ev.type) {
      case 'floor':
        this.view.build(w); this.hud.newFloor(w); this.snapCamera = true; cam.fadeIn(300, 11, 7, 16);
        this.talk.clear();
        if (w.floor.coaster) { snd('gate'); if (save.ride < 3) { save.ride++; store(); this.talk.say('operator', 'Shoot the cardboard goons. Do NOT shoot the cardboard grandma. Duck when I say duck. I will not say duck.'); } }
        else if (ev.index >= 0) { this.arrive(); if (ev.index > 0) snd('elevator'); } else snd('winBig');
        break;
      case 'shot':
        snd(ev.weapon === 'saw' ? 'boing' : ['revolver', 'shotgun', 'launcher', 'rail'].includes(ev.weapon) ? 'shot_heavy' : ev.weapon === 'cards' ? 'card' : ev.weapon === 'mic' ? 'note' : ev.weapon === 'bubbly' ? 'spray' : 'shot');
        this.burst(ev.x, ev.y - 14, 0xffe14a, 2, 60);
        break;
      case 'chipThrow': snd(ev.charged ? 'chipCharged' : 'chipThrow'); break;
      case 'damage':
        if (ev.toPlayer) { this.float(ev.x, ev.y - 40, `-${ev.amount}`, '#ff5a5a', 22); snd('hurt'); cam.shake(110, 0.0025); this.hud.ouch(ev.amount / this.me.maxHp); }
        else if (ev.weak) { this.float(ev.x, ev.y, `${ev.amount}`, '#8a8aa8', 13); snd('clang'); }
        else if (ev.jackpot) { this.float(ev.x, ev.y, `777  ${ev.amount}!`, '#ffd23e', 26); snd('jackpotHit'); this.burst(ev.x, ev.y, 0xffd23e, 5, 140); }
        else { const big = ev.open || ev.crit; this.float(ev.x, ev.y, big ? `${ev.amount}!` : `${ev.amount}`, ev.open ? '#ff9a2e' : ev.crit ? '#ffe14a' : '#ffffff', big ? 22 : 16); snd('hit'); }
        break;
      case 'kill': {
        const boss = ENEMIES[ev.enemy]?.boss;
        snd('kill'); this.burst(ev.x, ev.y - 20, ev.enemy === 'poof' ? 0xc08cff : 0xff3b3b, boss ? 40 : 9, boss ? 520 : 200); this.burst(ev.x, ev.y - 20, 0xffd23e, boss ? 50 : 5, boss ? 700 : 160);
        if (boss) { cam.shake(700, 0.0067); cam.flash(500, 255, 255, 255); this.hitstop = 0.35; }
        break;
      }
      case 'pickup':
        snd(ev.kind === 'chips' ? 'chip' : 'pickup');
        if (ev.kind === 'gear') this.hud.say(gearName(this.me.weapon).toUpperCase(), 'in your hands now. Q swaps guns', css(rarityInk(ev.value)), 1.6);
        break;
      case 'jackpot':
        snd('jackpot'); this.hud.say('JACKPOT!', `+${ev.chips} chips and a prize`, '#ffd23e', 2.6); cam.flash(300, 255, 210, 62);
        for (let i = 0; i < 4; i++) this.burst(ev.x, ev.y - 20, [0xffd23e, 0xff5ad1, 0x2ee6d6, 0xffffff][i], 12, 320);
        break;
      case 'spinStart': break;
      case 'bonusReady': if (this.slots.isOpen) this.slots.bonusReady(); break;
      case 'pot': snd('jackpot'); cam.flash(300, 255, 210, 62); break;
      case 'spinEnd': {
        const m = w.floor.props.find((q) => q.id === ev.propId)?.machine;
        if (!m || !this.slots.isOpen) break;
        this.slots.finished(m);
        if (!this.me.menu) this.slots.bad(); // something is coming out of the machine
        break;
      }
      case 'say': this.talk.say(ev.who, ev.text); break;
      case 'hint': this.talk.hint(ev.id); break;
      case 'prizeTaken': snd('buy'); this.pickSeen = null; if (ev.option?.kind === 'charm') this.talk.hint('charm'); break;
      case 'broke': snd(ev.look === 'target' ? 'peg' : 'clang'); this.burst(ev.x, ev.y - 10, ev.look === 'target' ? 0xe8c890 : 0x9ae0ff, 10, 240); break;
      case 'chain': this.view.trail(ev.x1, ev.y1 - 16, ev.x2, ev.y2 - 16, 0x5af0ff, 6); break;
      case 'whip': snd('card'); this.view.trail(ev.x1, ev.y1 - 12, ev.x2, ev.y2 - 12, 0xffffff, 16, 0.25); break;
      case 'flash': cam.flash(ev.hit ? 420 : 120, 255, 255, 255); snd('spinEnd'); break;
      case 'roulette': snd('reelStop'); cam.flash(140, ev.call ? 60 : 200, 20, 40); break;
      case 'score': this.float(ev.x, ev.y - 30, `${ev.points > 0 ? '+' : ''}${ev.points}`, ev.points > 0 ? ['#ffffff', '#ffffff', '#9aff6a', '#5af0ff', '#ff5ad1', '#ffd23e'][Math.min(5, ev.combo)] : '#ff5a5a', 18 + ev.combo * 3, 800); break;
      case 'morph': cam.shake(1400, 0.0042); this.hud.say('BIG CASINO', 'IS THE HOUSE', '#ff3b3b', 2.4); break;
      case 'ending': this.talk.clear(); for (const l of ENDING) this.talk.say(l.who, l.text); break;
      case 'counterStance': snd('counterStance'); break;
      case 'counter': snd('counter'); this.float(ev.x, ev.y - 120, 'COUNTER!', '#ffd23e', 30); cam.shake(120, 0.0025); this.burst(ev.x, ev.y - 40, 0xffd23e, 12, 260); break;
      case 'text': this.float(ev.x, ev.y, ev.text, css(ev.color), 20, 1400); break;
      case 'sound': snd(ev.name); break;
      case 'wrap': snd('wrap'); this.snapCamera = true; cam.flash(200, 46, 230, 214); break;
      case 'shockwave': snd('shockwave'); cam.shake(200, 0.0038); break;
      case 'dash': snd('dash'); this.burst(ev.x, ev.y - 10, 0x5af0ff, 6, 120); break;
      case 'parry':
        snd('parry'); this.hitstop = 0.07; this.float(ev.x, ev.y - 50, ev.melee ? 'PARRY! STUNNED' : 'PARRY!', '#5af0ff', 26, 900); cam.shake(110, 0.0025);
        this.burst(ev.x, ev.y - 14, 0x5af0ff, 10, 260); this.burst(ev.x, ev.y - 14, 0xffffff, 6, 180);
        break;
      case 'absorb': snd('pickup'); this.burst(ev.x, ev.y, 0xffd23e, 3, 120); break;
      case 'focus': if (ev.missed) { snd('deny'); this.float(ev.x, ev.y - 50, 'NOTHING CAUGHT: long cooldown', '#ff8a8a', 14, 900); } break;
      case 'spend':
        if (ev.kind === 'heal') { snd('buy'); this.float(ev.x, ev.y - 50, `+${ev.amount} HP`, '#35d455', 24, 900); this.burst(ev.x, ev.y - 14, 0x35d455, 12, 200); } else this.float(ev.x, ev.y - 60, `BURST ${ev.amount}`, '#ff8a3a', 22, 900);
        break;
      case 'withdrawal': snd('lose'); cam.shake(260, 0.0034); this.hud.say('WITHDRAWAL', 'Half your buzz is gone. Get a kill!', '#ff5a5a', 2.5); break;
      case 'security': snd('deny'); this.burst(ev.x, ev.y, 0xff5a5a, 10, 220); break;
      case 'explosion': {
        this.view.boom(this.time.now, ev.x, ev.y, ev.r, 0xffb050); snd('explosion'); cam.shake(90, 0.002); this.burst(ev.x, ev.y, 0xffd23e, 10, 300); this.burst(ev.x, ev.y, 0xff7a2e, 7, 220);
        const ring = this.add.image(ev.x, ev.y, 'fx_glow').setTint(0xffe14a).setBlendMode(Phaser.BlendModes.ADD).setDepth(94000).setScale(ev.r / 40);
        this.tweens.add({ targets: ring, alpha: 0, scale: ev.r / 22, duration: 260, onComplete: () => ring.destroy() });
        break;
      }
      case 'zone': snd(ev.look === 'puddle' || ev.look === 'steam' || ev.look === 'cloud' ? 'splash' : ev.look === 'claw' || ev.look === 'safe' ? 'clang' : ev.look === 'ball' ? 'peg' : ev.look === 'hat' ? 'hat' : 'explosion'); this.burst(ev.x, ev.y, ev.look === 'cloud' ? 0x9aff6a : ev.look === 'puddle' ? 0xff5ad1 : ev.look === 'steam' ? 0xffffff : 0xffd23e, 8, 240); break;
      case 'drain': this.float(ev.x, ev.y - 60, `-${ev.amount} chips`, '#ff5a5a', 16, 800); break;
      case 'sauna': cam.flash(260, 255, 170, 110); break;
      case 'bossRoomEntered': {
        const l = BOSS_LINES[ev.boss];
        snd('bossRoom'); cam.shake(300, 0.0034); this.talk.clear();
        this.hud.say(ENEMIES[ev.boss].name.toUpperCase(), l?.hint ?? 'Clear the room!', '#ff3b3b', 4);
        if (l) this.talk.say(ev.boss, l.say);
        break;
      }
      case 'bossRoomCleared': this.hud.say('ROOM CLEARED', 'Your prizes are on the floor. The elevator is open', '#35d455', 3.4); snd('winBig'); break;
    }
  }

  private said = new Map<string, number>();
  private float(x: number, y: number, text: string, color: string, size: number, ms = 700) {
    // the same word over and over in one spot is just noise
    if (/[A-Z]{4}/.test(text) && !/\d/.test(text)) { const t = this.time.now; if (t - (this.said.get(text) ?? -1e9) < 450) return; this.said.set(text, t); }
    const t = this.add.text(x + Phaser.Math.Between(-8, 8), y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#0b0710', strokeThickness: 4 }).setOrigin(0.5).setDepth(95000);
    this.tweens.add({ targets: t, y: y - 46, alpha: { from: 1, to: 0 }, duration: ms, ease: 'Cubic.in', onComplete: () => t.destroy() });
  }

  private burst(x: number, y: number, color: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = (0.3 + Math.random() * 0.7) * speed * 0.35;
      const im = this.add.image(x, y, 'fx_pixel').setTint(color).setScale(S).setDepth(94000);
      this.tweens.add({ targets: im, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 1, duration: 300 + Math.random() * 250, ease: 'Cubic.out', onComplete: () => im.destroy() });
    }
  }
}
