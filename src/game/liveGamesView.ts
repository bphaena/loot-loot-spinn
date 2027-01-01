// The screens of the three live games: DUMPSTER DIVE, THE GETAWAY and RAT RACE.
// The rules are in src/sim/liveGames.ts. machineView.ts draws the shared parts (buttons, pots, parties).

import { econ } from '../data/balance';
import { DUMPSTER, GETAWAY, LIVE_GAMES, MACHINES, RATS, BONUS, type MachineKind } from '../data/machines';
import { diveMult, driveMult } from '../sim/liveGames';
import type { Action, Machine, World } from '../sim/types';
import { GLASS } from './machineArt';
import { css, type Ui } from './ui';

export interface Stage {
  under: Ui; reel: Ui; top: Ui; fx: Ui; // from the bottom up. `reel` is behind the cabinet, so nothing on it shows outside the glass
  snd: (name: string) => void;
  shake: (n: number) => void;
  pop: (x: number, y: number, text: string, size: number, color: string, max?: number) => void;
  spark: (x: number, y: number, color: number, speed: number, g?: number, life?: number) => void;
  past: { text: string; good: boolean }[]; // the last few rounds on this machine
}
type Op = Extract<Action, { type: 'm' }>['op'];
type Act = (op: Op, n?: number) => void;

export const isLive = (kind: MachineKind): boolean => (LIVE_GAMES as MachineKind[]).includes(kind);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const heat = (x: number) => (x >= GETAWAY.charmAt ? '#ff5ad1' : x >= 5 ? '#ffd23e' : x >= 2 ? '#9aff6a' : '#ffffff');

/** What this round is played for, the same way the rules work it out. */
function stake(m: Machine, w: World): number {
  const full = MACHINES[m.kind].bets[m.bet] * econ(w.floorIndex);
  if (m.golden && m.phase === 'spin') return Math.min(full, m.put / BONUS[m.kind].need);
  return m.paid > 0 && m.phase === 'spin' ? Math.min(m.paid, full) : full;
}

/** What the big button says and does. hot = press it now and something happens. */
export function liveButton(m: Machine, w: World): { label: string; sub: string; op: Op; hot: boolean } {
  const s = m.phase === 'spin' ? m.show : null, bet = stake(m, w);
  if (s?.kind === 'dumpster') {
    if (s.hit >= 0) return { label: '...', sub: '', op: 'skip', hot: false };
    return s.open.length ? { label: 'TAKE IT', sub: `${num(s.mult * bet)} chips and go`, op: 'skip', hot: true } : { label: 'PICK A BAG', sub: 'or dig anywhere', op: 'skip', hot: true };
  }
  if (s?.kind === 'getaway') {
    const t = m.busyMax - m.busy;
    return t <= GETAWAY.intro ? { label: 'COME ON...', sub: 'turning the key', op: 'skip', hot: false } : { label: 'BAIL OUT!', sub: `with ${num(driveMult(t) * bet)} chips`, op: 'skip', hot: true };
  }
  if (s?.kind === 'rats') {
    if (s.winner >= 0) return { label: 'FINISH!', sub: '', op: 'skip', hot: false };
    if (s.cheese > 0) return { label: s.cheese > 1 ? `CHEESE x${s.cheese}` : 'THROW CHEESE', sub: 'when yours stops', op: 'cheese', hot: true };
    // a moment's pause, so a double tap does not throw the cheese and skip the race
    return s.since > 1 ? { label: 'RUN!', sub: 'F: skip to the end', op: 'skip', hot: false } : { label: 'RUN!', sub: '', op: 'cheese', hot: false };
  }
  return { label: m.kind === 'dumpster' ? 'CLIMB IN' : m.kind === 'getaway' ? 'DRIVE' : 'RACE', sub: '', op: 'spin', hot: false };
}

function panel(u: Ui, x: number, y: number, h: number, title: string, color: number): void {
  u.rect(x, y, 250, h, 0x0c0814, 0.92); u.frame(x, y, 250, h, color, 3); u.loud(x + 125, y + 24, title, 24, css(color));
}
/** Remember how a round ended, once. */
let noted: unknown = null;
function note(S: Stage, m: Machine, text: string, good: boolean): boolean {
  if (noted === m.show) return false;
  noted = m.show; S.past.unshift({ text, good }); S.past.length = Math.min(S.past.length, 6);
  return true;
}
function history(S: Stage, x: number, y: number, title: string): void {
  panel(S.top, x, y, 206, title, 0x8a7aa0);
  if (!S.past.length) S.top.text(x + 125, y + 64, 'nothing yet', 13, '#a898c0', 0.5, 0.5);
  S.past.forEach((q, i) => S.top.text(x + 125, y + 56 + i * 26, q.text, 15, q.good ? '#9aff6a' : '#ff8a8a', 0.5, 0.5, 1 - i * 0.12));
}

// ------------------------------------------------------------------ DUMPSTER DIVE

let digs = { show: null as unknown, n: 0, at: 0 };
export function drawDumpster(S: Stage, time: number, w: World, m: Machine, spinning: boolean, act: Act): void {
  const g = GLASS.dumpster, u = S.reel, top = S.top, show = m.show?.kind === 'dumpster' ? m.show : null, bet = stake(m, w);
  const over = !!show && !spinning, bit = !!show && show.hit >= 0 && show.bags[show.hit] === 'coon', live = spinning && !!show && show.hit < 0;
  const at = (i: number): [number, number] => [g.x + (i % g.cols + 0.5) * g.cw, g.y + (Math.floor(i / g.cols) + 0.5) * g.ch];
  if (show) {
    if (digs.show !== show) digs = { show, n: 0, at: time };
    if (show.open.length > digs.n) {
      digs.n = show.open.length; digs.at = time;
      const i = show.open[show.open.length - 1], [x, y] = at(i), what = show.bags[i];
      for (let k = 0; k < 16; k++) S.spark(x, y, what === 'coon' ? 0xff3b3b : what === 'charm' ? 0x9aff6a : 0xffd23e, 360, 700, 0.6);
      if (what === 'coon') { S.shake(0.7); S.snd('doom'); } else S.pop(x, y - 34, what === 'charm' ? 'CHARM!' : `x${show.mult.toFixed(2)}`, what === 'charm' ? 44 : 30, what === 'charm' ? '#9aff6a' : '#ffffff', 0.8);
    }
    if (over) note(S, m, bit ? `raccoon on dig ${show.open.length}` : `x${show.mult.toFixed(2)}, ${show.open.length} dug`, !bit);
  }
  for (let i = 0; i < DUMPSTER.cols * DUMPSTER.rows; i++) {
    const [x, y] = at(i), what = show?.bags[i], dug = !!show?.open.includes(i), last = dug && show!.open[show!.open.length - 1] === i, k = last ? clamp((time - digs.at) / 220) : 1;
    if (show && (dug || over)) {
      // dug up, or (once it is over) what you walked past
      const dim = dug ? 0xffffff : 0x8a8a9a, grow = 0.5 + k * 0.5;
      if (dug) u.glow(x, y, 56, what === 'coon' ? 0xff3b3b : what === 'charm' ? 0x9aff6a : 0xffd23e, 0.5);
      if (what === 'coon') u.image(x + (last && spinning ? Math.sin(time / 24) * 5 : 0), y, 'icon_raccoon', (last ? 5.8 : 4) * grow, dim);
      else u.image(x, y, what === 'charm' ? 'icon_clover' : 'icon_coin', (what === 'charm' ? 4.6 : 3.6) * grow, dim);
      continue;
    }
    const hot = live && top.over(x - g.cw / 2 + 4, y - g.ch / 2 + 4, g.cw - 8, g.ch - 8);
    if (hot) { u.glow(x, y, 70, 0xffe08a, 0.6); if (top.click) act('dig', i); }
    // now and then something moves in there. It is never a clue
    const stir = Math.sin(time / 700 + i * 2.4) > 0.97 ? Math.sin(time / 30) * 0.06 : 0;
    u.image(x, y + (hot ? -4 : 0), 'live_bag', hot ? 4 : 3.7, live || !show ? 0xffffff : 0xb0b0c0, hot ? Math.sin(time / 70) * 0.08 : stir);
  }
  if (live && !show!.open.length) top.loud(640, g.y + g.rows * g.ch + 24, m.golden ? 'THE FIRST BAG IS SAFE' : 'CLICK A BAG', 24, Math.floor(time / 300) % 2 ? '#ffffff' : '#ffd23e');
  // how many of them are in there
  panel(top, 20, 104, 282, 'HOW MANY RACCOONS?', 0xffa02e);
  DUMPSTER.risks.forEach((r, i) => {
    const y = 150 + i * 77, on = m.risk === i, hot = top.over(30, y, 230, 70);
    top.rect(30, y, 230, 70, on ? 0x1a5a38 : hot ? 0x1a3a2a : 0x0a140e, 0.95); top.frame(30, y, 230, 70, on ? 0xffd23e : 0x3a7a54, on ? 4 : 2);
    top.image(60, y + 35, 'icon_raccoon', 2.8); top.loud(90, y + 24, `[${i + 1}] ${r.name}`, 20, ['#9aff6a', '#ffd23e', '#ff5a5a'][i], 0, 0.5); top.text(90, y + 50, `${r.coons} in 20 bags`, 13, '#ffffff', 0, 0.5);
    if (hot && top.click && !spinning) act('risk', i);
  });
  history(S, 20, 392, 'LAST DIVES');
  // the ladder: what you have, and what the next bag makes it
  const coons = spinning && show ? show.coons : DUMPSTER.risks[m.risk].coons, n = show && (spinning || over) ? show.open.filter((i) => show.bags[i] !== 'coon').length : 0;
  panel(top, 1010, 104, 330, 'CLEAN BAGS', 0x9aff6a);
  const from = Math.max(1, n - 2);
  for (let i = 0; i < 6; i++) {
    const step = from + i, y = 396 - i * 44, v = diveMult(step, coons), on = step === n, next = step === n + 1 && live;
    if (step > 20 - coons || (step > 1 && diveMult(step - 1, coons) >= DUMPSTER.cap)) continue;
    top.rect(1022, y - 19, 226, 38, on ? 0x1a7a34 : next ? 0x5a4a10 : 0x0a140e, 0.95); if (next) top.frame(1022, y - 19, 226, 38, 0xffd23e, 2);
    top.text(1034, y, `${step}`, 15, '#ffffff', 0, 0.5); top.loud(1090, y, `x${v.toFixed(2)}`, 22, on ? '#ffffff' : step < n ? '#6a8a74' : '#ffd23e'); top.text(1240, y, num(v * bet), 15, step < n ? '#6a8a74' : '#ffffff', 1, 0.5);
  }
  panel(top, 1010, 448, 126, live ? 'NEXT BAG' : 'IN THE BAG', 0xffd23e);
  if (live) { const safe = m.golden && !n ? 100 : Math.round(((20 - coons - n) / (20 - n)) * 100); top.loud(1135, 508, `${safe}% CLEAN`, 34, safe >= 60 ? '#9aff6a' : safe >= 40 ? '#ffd23e' : '#ff5a5a'); top.text(1135, 548, show!.charm ? 'and you have a CHARM' : 'take it, or dig?', 13, show!.charm ? '#9aff6a' : '#ffffff', 0.5, 0.5); }
  else top.loud(1135, 518, over ? num(m.won) : '0', 44, over && m.won ? '#ffd23e' : '#8a7a8a');
}

// ------------------------------------------------------------------ THE GETAWAY

const SIGNS = [2, 3, 5, 8, GETAWAY.charmAt, 25, GETAWAY.gunAt, GETAWAY.cap];
const signText = (x: number) => (x === GETAWAY.charmAt ? 'CHARM' : x === GETAWAY.gunAt ? 'GUN' : x === GETAWAY.cap ? 'MEXICO' : '');
let drive = { show: null as unknown, road: 0, end: 0, passed: 0 };
export function drawGetaway(S: Stage, time: number, dt: number, w: World, m: Machine, t: number, spinning: boolean): void {
  const g = GLASS.getaway, u = S.reel, top = S.top, show = m.show?.kind === 'getaway' ? m.show : null, bet = stake(m, w);
  if (show && drive.show !== show) drive = { show, road: drive.road, end: 0, passed: 0 };
  const over = !!show && !spinning, out = over && show.bail > 0, bust = over && !out, stall = bust && show.crash <= 1;
  const x = spinning ? driveMult(t) : out ? show!.bail : show?.crash ?? 1, driving = spinning && t > GETAWAY.intro, before = spinning && !driving;
  if (over) {
    if (!drive.end) { drive.end = time; if (bust && !stall) { S.shake(0.7); S.snd('explosion'); for (let i = 0; i < 40; i++) S.spark(640, g.road + 50, [0xff3b3b, 0x4a8cff, 0xffffff][i % 3], 520); } else if (out) S.snd('dash'); }
    note(S, m, stall ? 'would not start' : out ? `bailed at x${show!.bail.toFixed(2)}` : `busted at x${show!.crash.toFixed(2)}`, out);
  }
  const since = over ? (time - drive.end) / 1000 : 0, carY = g.road + 62;
  // only the road markings move, and never faster than the eye can follow
  drive.road = (drive.road + (driving ? 420 : 0) * dt) % 120;
  for (let i = -1; i < 8; i++) u.rect(g.x + i * 120 - drive.road + 60, g.road + 92, 64, 7, 0xf4e8cc, 0.85);
  // road signs come toward you: you can see the next one from here
  if (driving) SIGNS.forEach((s) => {
    const sx = 700 + (Math.log(s) / GETAWAY.climb - (t - GETAWAY.intro)) * 260; if (sx < g.x - 60 || sx > g.x + g.w + 60) return;
    const big = signText(s), ink = big ? 0xa8307c : 0x1a7a34;
    u.rect(sx - 3, g.road - 62, 6, 66, 0x9a9aa8); u.rect(sx - 42, g.road - 104, 84, 46, ink); u.frame(sx - 42, g.road - 104, 84, 46, 0xffffff, 3);
    u.loud(sx, g.road - (big ? 91 : 81), `x${s}`, big ? 20 : 28, '#ffffff'); if (big) u.loud(sx, g.road - 70, big, 17, '#ffe14a');
  });
  if (driving) for (const s of SIGNS) if (x >= s && drive.passed < s) { drive.passed = s; S.snd(signText(s) ? 'winSmall' : 'peg'); if (signText(s)) S.pop(640, 300, signText(s) === 'MEXICO' ? 'MEXICO!' : `${signText(s)} IF YOU BAIL!`, 52, '#ff8ad8', 1.1); }
  // you
  const shakeCar = before ? Math.sin(time / 22) * 2.5 : driving ? Math.sin(time / 60) * 1.5 : 0, carX = 660;
  if (driving || before) for (let i = 0; i < 3; i++) u.g.fillStyle(0xd8d0e8, 0.25).fillCircle(carX - 96 - i * 20 - ((time / 12) % 20), carY + 16 - i * 5, 8 + i * 4);
  u.image(carX, carY + shakeCar, 'live_car', 4.4);
  // them: lights always a bit too close, so how close says nothing
  const blue = Math.floor(time / 130) % 2, chase = driving ? 1 : over ? 1 : 0;
  if (chase && !stall) for (let i = 0; i < 2; i++) {
    const gap = bust ? 176 - Math.min(1, since * 5) * 18 : out ? 180 : 210 + Math.sin(time / 420 + i * 2) * 16, cx = carX - gap - i * 172, cy = carY + 4 + i * 26;
    u.image(cx, cy + Math.sin(time / 55 + i) * 1.5, 'live_cop', 4.2); u.glow(cx, cy - 36, 74, blue ? 0xff3b3b : 0x4a8cff, 0.7);
  }
  if (out) { const k = Math.min(1, since * 1.6); u.image(carX + 60 + k * 190, carY - 20 - Math.sin(k * Math.PI) * 110 + k * 30, 'icon_coin', 4.4, 0xffffff, k * 9); u.loud(carX + 250, carY - 46, k >= 1 ? 'GONE!' : '', 26, '#9aff6a'); }
  if (bust && !stall) u.g.fillStyle(blue ? 0xff3b3b : 0x4a8cff, 0.16).fillRect(g.x, g.y, g.w, g.h);
  // the number
  const label = before ? 'TURNING THE KEY...' : stall ? "WON'T START" : bust ? 'BUSTED' : out ? 'CLEAN GETAWAY' : !show ? 'READY?' : '';
  const size = driving ? 96 + Math.min(40, x * 2) : 92;
  if (label) top.loud(640, show && !before && !stall ? 176 : 214, label, 50, bust ? '#ff5a5a' : out ? '#9aff6a' : '#ffffff');
  if (driving || (over && !stall)) {
    top.loud(640, over ? 250 : 220, `x${x.toFixed(2)}`, Math.round(size / 4) * 4, bust ? '#ff5a5a' : heat(x));
    if (driving) top.text(640, 162, `${num(x * bet)} CHIPS`, 22, '#ffffff', 0.5, 0.5);
  }
  // what happened after you jumped
  if (out && since > 0.5) top.text(640, 306, show!.bail >= GETAWAY.cap ? 'You actually made it.' : `They got the car at x${show!.crash.toFixed(2)}`, 18, '#ffffff', 0.5, 0.5);
  panel(top, 20, 116, 444, 'THE ROAD AHEAD', 0x4a8cff);
  SIGNS.forEach((s, i) => {
    const y = 180 + i * 47, done = (driving || out) && x >= s, big = signText(s);
    top.rect(32, y - 20, 226, 40, done ? 0x1a7a34 : 0x0c1230, 0.95); top.loud(68, y, `x${s}`, 24, done ? '#ffffff' : big ? '#ff8ad8' : '#8ab0ff');
    top.text(104, y, `${num(s * bet)}${big === 'CHARM' ? ' + CHARM' : big === 'GUN' ? ' + GUN' : ''}`, 14, '#ffffff', 0, 0.5);
  });
  history(S, 1010, 116, 'LAST DRIVES');
  panel(top, 1010, 346, 214, 'THE COPS', 0xff3b3b);
  top.wrap(1024, 390, 224, m.golden && spinning ? 'FULL TANK: nobody catches you before x1.5.' : 'They can catch you at any moment. How close they look means nothing. Neither does the last drive.', 14, '#ffffff');
}

// ------------------------------------------------------------------ RAT RACE

let race = { show: null as unknown, sniff: false };
export function drawRats(S: Stage, time: number, w: World, m: Machine, spinning: boolean, act: Act): void {
  const g = GLASS.rats, u = S.reel, top = S.top, show = m.show?.kind === 'rats' ? m.show : null, bet = stake(m, w), pick = show && spinning ? show.pick : m.sel, done = !!show && show.winner >= 0;
  if (show && race.show !== show) race = { show, sniff: false };
  const mine = show?.rats[show.pick], stuck = spinning && !done && !!mine && mine.sniff > 0;
  if (stuck && !race.sniff && show!.cheese > 0) S.snd('tension');
  race.sniff = stuck;
  if (show && !spinning) note(S, m, RATS.field[show.winner].name, show.winner === show.pick);
  RATS.field.forEach((f, i) => {
    const r = show?.rats[i], y = g.top + (i + 0.5) * g.lane, x = g.x0 + clamp(r?.x ?? 0, 0, 1.03) * (g.x1 - g.x0), run = spinning && !done && !!r && r.sniff <= 0, me = i === pick, won = done && show!.winner === i;
    if (me) { u.rect(g.x, y - g.lane / 2 + 3, g.w, g.lane - 6, f.ink, 0.22 + (won ? 0.2 : 0)); u.frame(g.x + 3, y - g.lane / 2 + 4, g.w - 6, g.lane - 8, 0xffffff, 2, 0.6); }
    u.loud(g.x + 30, y, `${i + 1}`, 34, css(f.ink));
    if (won) u.glow(x, y, 80, 0xffd23e, 0.7);
    const hop = run ? Math.abs(Math.sin(time / 62 + i * 2)) * 6 : won && !spinning ? Math.abs(Math.sin(time / 120)) * 12 : 0;
    u.g.fillStyle(0x2a1608, 0.35).fillEllipse(x, y + 26, 62, 12);
    u.image(x, y - hop, `live_rat${i}_${run ? Math.floor(time / 90 + i) % 2 : 0}`, r && r.zoom > 0 ? 3.5 : 3.1, 0xffffff, run ? Math.sin(time / 80 + i) * 0.06 : 0);
    if (r && r.zoom > 0) for (let k = 0; k < 3; k++) u.rect(x - 56 - k * 16, y - 8 + k * 9, 20, 3, 0xffffff, 0.7);
    if (spinning && !done && r && r.sniff > 0) u.loud(x + 12, y - 30, me ? 'SNIFF SNIFF' : '?', me ? 20 : 24, me ? '#ffd23e' : '#ffffff');
    if (won) u.loud(Math.min(x, 800), y - 24, i === 4 ? 'GARY!!!' : 'WINNER', 28, '#ffffff');
  });
  if (stuck && show!.cheese > 0) { top.loud(640, g.y + 13, 'THROW THE CHEESE!  [F]', 22, Math.floor(time / 90) % 2 ? '#ffffff' : '#ffd23e'); top.image(780, g.y + 13, 'icon_cheese', 1.9, 0xffffff, Math.sin(time / 60) * 0.3); }
  // the betting board
  panel(top, 20, 104, 468, 'WHO IS IT?', 0xffd23e);
  RATS.field.forEach((f, i) => {
    const y = 148 + i * 83, on = pick === i, hot = top.over(30, y, 230, 76);
    top.rect(30, y, 230, 76, on ? 0x6a2438 : hot ? 0x3a1a26 : 0x140810, 0.96); top.frame(30, y, 230, 76, on ? 0xffd23e : f.ink, on ? 5 : 2);
    top.image(64, y + 46, `live_rat${i}_0`, 1.5); top.text(42, y + 9, `[${i + 1}] ${f.name}`, 13, css(f.ink));
    top.loud(98, y + 46, `x${f.pays}`, 28, '#ffffff', 0, 0.5); top.text(158, y + 46, `${num(f.pays * bet)}${i === RATS.charmRat ? '\n+ CHARM' : ''}`, 14, '#ffe8a0', 0, 0.5);
    if (hot && top.click && !spinning) act('sel', i);
  });
  history(S, 1010, 104, 'LAST WINNERS');
  panel(top, 1010, 334, 238, 'THE CHEESE', 0xffd23e);
  const left = spinning && show ? show.cheese : m.hot > 0 ? RATS.goldenCheese : RATS.cheese;
  for (let i = 0; i < Math.max(1, left); i++) top.image(1135 + (i - (Math.max(1, left) - 1) / 2) * 74, 412, 'icon_cheese', stuck && left ? 4.6 + Math.sin(time / 60) * 0.5 : 4, left ? 0xffffff : 0x4a3a2a);
  top.wrap(1135, 466, 226, left ? 'Wait until yours stops to sniff. A well thrown cheese is worth a lot.' : 'All gone. Shout at the screen.', 14, '#ffffff', 0.5);
}
