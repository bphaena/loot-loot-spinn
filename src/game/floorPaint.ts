// Paints a whole floor as one picture: carpet, rugs, trim, shadows, and everything that hangs on the walls.
// Also says where the lamps are, so the room can be lit from them (lighting.ts).

import { assetImage } from '../assets/loader';
import { TILE } from '../data/balance';
import { THEMES } from '../data/floors';
import { paintSets, paletteOf } from './sets';
import { T_BATH, T_BOSS, T_COLD, T_FLOOR, T_SIDE, T_SOLID, T_TABLE, T_WALL, T_WRAP, type World } from '../sim/types';

export interface Lamp { x: number; y: number; r: number; color: number; wobble: number }
interface Style { rug: [string, string, string]; trim: string; lamp: number; neon: number[]; signs: string[] }
const st = (rug: [string, string, string], trim: string, lamp: number, neon: number[], signs: string[]): Style => ({ rug, trim, lamp, neon, signs });
const STYLES: Record<string, Style> = {
  casino: st(['#7a1430', '#d8a838', '#a82848'], '#d8a838', 0xffc070, [0xff3b8a, 0x5af0ff, 0xffd23e], ['LOOSE SLOTS', 'WIN BIG', 'FREE DRINKS*', 'NO CLOCKS', 'YOU ARE DUE', 'ONE MORE SPIN']),
  gift: st(['#c84a8a', '#ffe14a', '#e87ab0'], '#ff8ac0', 0xffe0b0, [0xff8ac0, 0xffe14a, 0x5af0ff], ['SALE! +20%', 'I GOT ROBBED', 'NO REFUNDS', '3 FOR 4', 'EXIT VIA SHOP', 'MUGS!']),
  spa: st(['#2a6a62', '#e8dcc0', '#4a9a8a'], '#e8dcc0', 0xffd8a0, [0x9aff6a, 0x5af0ff, 0xffb0d8], ['RELAX', 'BREATHE IN', 'HUSH', 'NO SCREAMING', 'TOWEL FEE $40', 'NAMASTAY']),
  drag: st(['#c81c74', '#ffd23e', '#ff5ab0'], '#ffd23e', 0xff9ae0, [0xff3bd0, 0xffd23e, 0x8a6aff], ['WERK', 'SHOW TONIGHT', 'TIPS ONLY', 'SHANTAY', 'BRUNCH OR DIE', 'LEGENDS']),
  highlimit: st(['#5a3414', '#ffd23e', '#7a4a1e'], '#c9a23a', 0xffc060, [0xffd23e, 0x35d455, 0xff5a5a], ['MEMBERS ONLY', '$10,000 MIN', 'WHALES', 'NO SMALL BILLS', 'PRIVATE', 'ALL IN']),
  clinic: st(['#5aa8a0', '#f2f8f8', '#7ac8bc'], '#4ab8a0', 0xe8f8ff, [0x35ffb0, 0xff5a7a, 0x5af0ff], ['ASK US WHY', 'PILLS', 'WAIT HERE', 'COPAY: YES', 'FEEL BETTER?', 'NEXT!']),
  magic: st(['#4a2aa0', '#ffd23e', '#6a4ad0'], '#8a7af0', 0xb8a0ff, [0xc08cff, 0xffd23e, 0x5af0ff], ['TA-DA', 'LOOK HERE', 'NOT HERE', 'SAWN TWICE NIGHTLY', 'BEHIND YOU', 'ABRACADEBT']),
  vault: st(['#2a4a3a', '#ffd23e', '#3a6a52'], '#8a94a4', 0xd8e8ff, [0xff3b3b, 0x35d455, 0xffd23e], ['KEEP OUT', 'OUR MONEY', 'SMILE: CAMERAS', 'COUNT TWICE', 'NOT YOURS', 'NO TOUCHING']),
  penthouse: st(['#8a1428', '#ffd23e', '#b82a40'], '#ffd23e', 0xffd890, [0xffd23e, 0xff3b3b], ['BIG CASINO', 'MINE', 'ALSO MINE', 'HE WINS']),
  rest: st(['#a83a24', '#ffe14a', '#d86a3a'], '#ffe14a', 0xffc880, [0xff9a2e, 0xff5a5a, 0x9aff6a], ['CRAB LEGS', 'ALL YOU CAN', 'SENIORS 4PM', 'TRY THE JELLO', 'NO DOGGY BAGS', 'EAT']),
  club: st(['#4a1a6a', '#ffd23e', '#7a3aa0'], '#ffd23e', 0xffc0f0, [0xffd23e, 0xff5ad1, 0x5af0ff], ['BALLERS', 'YOUR NAME HERE', 'BOTTLE $9,000', 'VIP', 'YOU DID IT']),
  // second palettes: same rooms, other colours (sets.ts decides which floors get one)
  casino2: st(['#0f3a6a', '#ffd23e', '#1f62a0'], '#ffd23e', 0xffe0a8, [0x5af0ff, 0xffd23e, 0xff8ad8], ['LOOSE SLOTS', 'WIN BIG', 'FREE DRINKS*', 'NO CLOCKS', 'YOU ARE DUE', 'ONE MORE SPIN']),
  spa2: st(['#8a3a58', '#fff0e0', '#b45a7a'], '#fff0e0', 0xffd8c0, [0xff8ab0, 0xffe14a, 0xffffff], ['RELAX', 'BREATHE IN', 'HUSH', 'NO SCREAMING', 'TOWEL FEE $40', 'NAMASTAY']),
  magic2: st(['#a81c34', '#ffe0a0', '#d0405a'], '#ffd23e', 0xffd8a0, [0xffd23e, 0xff5a7a, 0xffffff], ['TA-DA', 'LOOK HERE', 'NOT HERE', 'SAWN TWICE NIGHTLY', 'BEHIND YOU', 'ABRACADEBT']),
  vault2: st(['#1f5a52', '#ffc08a', '#2e7a70'], '#e0a070', 0xffd8b0, [0x35ffb0, 0xffb03a, 0xff5a5a], ['KEEP OUT', 'OUR MONEY', 'SMILE: CAMERAS', 'COUNT TWICE', 'NOT YOURS', 'NO TOUCHING']),
};
const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** The same floor always gets the same decorations. */
const dice = (seed: number) => { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

export function paintFloor(w: World, scene: Phaser.Scene, c: CanvasRenderingContext2D, B: number): Lamp[] {
  const f = w.floor, pal = paletteOf(w), second = pal !== f.def.theme, base = THEMES[f.def.theme], look = STYLES[pal] ?? STYLES.casino, lamps: Lamp[] = [], rnd = dice(w.seed + w.floorIndex * 977), q = B / 16, plain = !!f.coaster;
  const theme = second ? { ...base, floorTile: `tile_${pal}_floor`, wallTile: `tile_${pal}_wall`, wallFace: `tile_${pal}_wallface` } : base;
  const kind = (tx: number, ty: number) => (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h ? T_WALL : f.tiles[ty * f.w + tx]);
  const put = (key: string, tx: number, ty: number) => c.drawImage(assetImage(scene, key), tx * B, ty * B, B, B);
  const wall = (tx: number, ty: number) => kind(tx, ty) === T_WALL;
  c.imageSmoothingEnabled = !plain;
  const tables: [number, number][] = [];
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    let t = kind(tx, ty);
    if (t === T_SOLID) t = [T_SIDE, T_BOSS, T_BATH].find((o) => kind(tx, ty + 1) === o || kind(tx + 1, ty) === o || kind(tx - 1, ty) === o) ?? t; // the floor under a big thing
    if (t === T_WALL) put(kind(tx, ty + 1) === T_WALL ? theme.wallTile : theme.wallFace, tx, ty);
    else put(t === T_BATH ? 'tile_bath' : t === T_WRAP ? 'tile_wrap' : t === T_BOSS ? 'tile_boss_floor' : t === T_SIDE ? 'tile_side_floor' : t === T_COLD ? 'tile_cold_floor' : theme.floorTile, tx, ty);
    if (t === T_TABLE) tables.push([tx, ty]);
  }
  if (plain) return lamps;

  // ---- rugs, wherever there is room for one
  const open = (x: number, y: number, a: number, b: number) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (kind(i, j) !== T_FLOOR) return false; return true; };
  const used: [number, number][] = [];
  if (!f.coaster) paintSets(w, c, B, open, used, lamps);
  for (let k = 0; k < (f.w * f.h) / 24 && used.length < (f.w * f.h) / 190; k++) {
    const a = 5 + Math.floor(rnd() * 5), b = 4 + Math.floor(rnd() * 3), x = 1 + Math.floor(rnd() * (f.w - a - 2)), y = 1 + Math.floor(rnd() * (f.h - b - 2));
    if (!open(x, y, a, b) || used.some(([u, v]) => Math.abs(u - x) < 13 && Math.abs(v - y) < 9)) continue;
    used.push([x, y]);
    rug(c, x * B + 5 * q, y * B + 5 * q, a * B - 10 * q, b * B - 10 * q, look.rug, q, rnd() < 0.45);
  }
  // ---- the boss room in the floor's own colours, with a great big emblem in the middle; and a rug for each side room
  if (f.bossRoom) {
    const b = f.bossRoom, x = b.tx * B, y = b.ty * B, W = b.tw * B, H = b.th * B, solid = (i: number, j: number) => kind(i, j) === T_BOSS || kind(i, j) === T_TABLE;
    for (let j = b.ty; j < b.ty + b.th; j++) for (let i = b.tx; i < b.tx + b.tw; i++) if (solid(i, j)) { c.fillStyle = look.rug[(i + j) % 2 ? 0 : 2]; c.globalAlpha = 0.5; c.fillRect(i * B, j * B, B, B); }
    c.globalAlpha = 1; c.strokeStyle = look.rug[1]; c.lineWidth = 2 * q; c.strokeRect(x + B, y + B, W - 2 * B, H - 2 * B); c.lineWidth = q; c.strokeRect(x + B + 5 * q, y + B + 5 * q, W - 2 * B - 10 * q, H - 2 * B - 10 * q);
    const r = Math.min(W, H) * 0.3, cx = x + W / 2, cy = y + H / 2;
    rug(c, cx - r * 1.25, cy - r, r * 2.5, r * 2, look.rug, q * 1.6, true);
    c.fillStyle = look.rug[1]; c.strokeStyle = look.rug[1]; c.lineWidth = q;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 1.32, cy + Math.sin(a) * r * 1.07); c.lineTo(cx + Math.cos(a) * r * (i % 2 ? 1.5 : 1.7), cy + Math.sin(a) * r * (i % 2 ? 1.22 : 1.38)); c.stroke(); }
    // pools and pillars go back on top
    for (let j = b.ty; j < b.ty + b.th; j++) for (let i = b.tx; i < b.tx + b.tw; i++) { if (kind(i, j) === T_COLD) put('tile_cold_floor', i, j); else if (kind(i, j) === T_WALL) put(kind(i, j + 1) === T_WALL ? theme.wallTile : theme.wallFace, i, j); }
  }
  for (const r of f.sideRooms) {
    const ink: [string, string, string] = r.kind === 'club21' ? ['#0f5a34', '#ffd23e', '#1a7a48'] : r.kind === 'vip' ? ['#6a1024', '#ffd23e', '#8a1c34'] : r.kind === 'hotseat' ? ['#2a1450', '#ff8ad8', '#3e2070'] : ['#3a1018', '#ffd23e', '#5a1822'];
    if (r.kind !== 'roulette') rug(c, (r.tx + 1.5) * B, (r.ty + 1.5) * B, (r.tw - 3) * B, (r.th - 3) * B, ink, q * 1.5, false);
    for (let j = r.ty; j < r.ty + r.th; j++) for (let i = r.tx; i < r.tx + r.tw; i++) if (kind(i, j) === T_WALL) put(kind(i, j + 1) === T_WALL ? theme.wallTile : theme.wallFace, i, j);
  }
  // ---- worn and shiny patches, so no two bits of carpet look quite the same
  const worn = document.createElement('canvas'); worn.width = Math.ceil(f.w / 3); worn.height = Math.ceil(f.h / 3);
  const wc = worn.getContext('2d')!;
  for (let y = 0; y < worn.height; y++) for (let x = 0; x < worn.width; x++) { const v = rnd(); wc.fillStyle = v < 0.5 ? `rgba(6,0,14,${(0.5 - v) * 0.62})` : `rgba(255,236,214,${(v - 0.5) * 0.17})`; wc.fillRect(x, y, 1, 1); }
  c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(worn, 0, 0, f.w * B, f.h * B); c.restore();

  // ---- trim along the walls, then their shadows
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const t = kind(tx, ty), x = tx * B, y = ty * B;
    if (t === T_WALL) {
      if (kind(tx, ty + 1) === T_WALL) {
        // the top of a wall: a bright edge wherever it meets the room
        c.fillStyle = 'rgba(4,0,10,.35)'; c.fillRect(x, y, B, B); c.fillStyle = 'rgba(255,255,255,.22)';
        if (!wall(tx - 1, ty)) c.fillRect(x, y, q, B); if (!wall(tx + 1, ty)) c.fillRect(x + B - q, y, q, B); if (!wall(tx, ty - 1)) c.fillRect(x, y, B, q);
      } else {
        // the face of a wall: lit from above, dark at the skirting board
        const g = c.createLinearGradient(0, y, 0, y + B); g.addColorStop(0, 'rgba(255,240,220,.16)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,0,12,.5)'); c.fillStyle = g; c.fillRect(x, y, B, B);
      }
      continue;
    }
    if (t === T_FLOOR || t === T_TABLE || t === T_SOLID) {
      c.fillStyle = look.trim; c.globalAlpha = 0.6;
      if (wall(tx, ty - 1)) c.fillRect(x, y + 5 * q, B, q); if (wall(tx, ty + 1)) c.fillRect(x, y + B - 4 * q, B, q);
      if (wall(tx - 1, ty)) c.fillRect(x + 4 * q, y, q, B); if (wall(tx + 1, ty)) c.fillRect(x + B - 5 * q, y, q, B);
      c.globalAlpha = 1;
    }
    const shade = (x0: number, y0: number, x1: number, y1: number, a: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(4,0,12,${a})`); g.addColorStop(1, 'rgba(4,0,12,0)'); c.fillStyle = g; c.fillRect(x, y, B, B); };
    if (wall(tx, ty - 1)) shade(0, y, 0, y + B, 0.62);
    if (wall(tx - 1, ty)) shade(x, 0, x + B * 0.55, 0, 0.42);
    if (wall(tx + 1, ty)) shade(x + B, 0, x + B * 0.6, 0, 0.3);
  }
  // ---- tables: a shadow, then the table
  c.fillStyle = 'rgba(4,0,12,.42)'; for (const [tx, ty] of tables) if (kind(tx, ty + 1) !== T_TABLE) c.fillRect(tx * B + 2 * q, (ty + 1) * B, B, 5 * q);
  for (const [tx, ty] of tables) put(theme.tableTile, tx, ty);

  // ---- lamps, signs and pictures on every stretch of wall
  for (let ty = 0; ty < f.h - 1; ty++) {
    for (let tx = 0; tx < f.w;) {
      let n = 0; while (tx + n < f.w && wall(tx + n, ty) && !wall(tx + n, ty + 1)) n++;
      if (n >= 3) {
        let at = 1 + Math.floor(rnd() * 2), lamp = true;
        while (at < n - 1) {
          const x = (tx + at) * B, y = ty * B, wx = (tx + at + 0.5) * TILE, wy = (ty + 0.6) * TILE;
          if (lamp) { sconce(c, x + B / 2, y, q, css(look.lamp)); lamps.push({ x: wx, y: wy + 40, r: 230, color: look.lamp, wobble: rnd() * 9 }); at += 2 + Math.floor(rnd() * 2); }
          else if (rnd() < 0.5 && at + 4 < n) {
            const ink = look.neon[Math.floor(rnd() * look.neon.length)], s = look.signs[Math.floor(rnd() * look.signs.length)], wide = neon(c, x, y, q, B, s, css(ink), n - at);
            if (wide) { lamps.push({ x: (tx + at + wide / 2) * TILE, y: wy + 24, r: 210, color: ink, wobble: -rnd() * 9 }); at += wide + 1; } else at += 2;
          } else { picture(c, x + B / 2, y, q, rnd, look.trim); at += 2 + Math.floor(rnd() * 2); }
          lamp = !lamp;
        }
      }
      tx += Math.max(1, n);
    }
  }
  // ---- lights in the ceiling: pools of light down the open floor
  for (let ty = 5; ty < f.h - 4; ty += 9) for (let tx = 6 + ((ty % 2) * 5); tx < f.w - 4; tx += 11) {
    if (!open(tx - 1, ty - 1, 3, 3) && kind(tx, ty) !== T_BOSS && kind(tx, ty) !== T_SIDE) continue;
    lamps.push({ x: tx * TILE, y: ty * TILE, r: 300, color: look.lamp, wobble: rnd() * 9 });
    const g = c.createRadialGradient(tx * B, ty * B, 0, tx * B, ty * B, B * 4.2); g.addColorStop(0, 'rgba(255,240,214,.13)'); g.addColorStop(1, 'rgba(255,240,214,0)'); c.fillStyle = g; c.fillRect((tx - 5) * B, (ty - 5) * B, B * 10, B * 10);
  }
  return lamps;
}

function rug(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ink: [string, string, string], q: number, round: boolean): void {
  const shape = (d: number) => { c.beginPath(); if (round) c.ellipse(x + w / 2, y + h / 2, w / 2 - d, h / 2 - d, 0, 0, 7); else c.roundRect(x + d, y + d, w - 2 * d, h - 2 * d, 3 * q); };
  c.save(); c.globalAlpha = 0.92;
  c.fillStyle = 'rgba(4,0,10,.35)'; c.beginPath(); if (round) c.ellipse(x + w / 2, y + h / 2 + 2 * q, w / 2, h / 2, 0, 0, 7); else c.roundRect(x, y + 2 * q, w, h, 3 * q); c.fill();
  c.fillStyle = ink[1]; shape(0); c.fill(); c.fillStyle = ink[0]; shape(1.5 * q); c.fill();
  c.strokeStyle = ink[1]; c.lineWidth = q; shape(5 * q); c.stroke();
  shape(7 * q); c.clip();
  // diamonds woven down the middle
  c.fillStyle = ink[2]; const s = 13 * q;
  for (let j = 0; j * s < h + s; j++) for (let i = 0; i * s * 1.4 < w + s; i++) { const cx = x + i * s * 1.4 + (j % 2 ? s * 0.7 : 0), cy = y + j * s; c.beginPath(); c.moveTo(cx, cy - s * 0.42); c.lineTo(cx + s * 0.5, cy); c.lineTo(cx, cy + s * 0.42); c.lineTo(cx - s * 0.5, cy); c.fill(); }
  c.fillStyle = ink[1]; c.globalAlpha = 0.8;
  const cx = x + w / 2, cy = y + h / 2, m = Math.min(w, h) * 0.24; c.beginPath(); c.moveTo(cx, cy - m); c.lineTo(cx + m * 1.4, cy); c.lineTo(cx, cy + m); c.lineTo(cx - m * 1.4, cy); c.fill();
  c.fillStyle = ink[0]; c.beginPath(); c.moveTo(cx, cy - m * 0.7); c.lineTo(cx + m, cy); c.lineTo(cx, cy + m * 0.7); c.lineTo(cx - m, cy); c.fill();
  c.restore();
}
function sconce(c: CanvasRenderingContext2D, x: number, y: number, q: number, ink: string): void {
  c.save(); c.fillStyle = '#5a4014'; c.fillRect(x - 1.5 * q, y + 7 * q, 3 * q, 5 * q); c.fillStyle = '#ffd86a'; c.fillRect(x - 3 * q, y + 6 * q, 6 * q, 1.5 * q);
  c.shadowColor = ink; c.shadowBlur = 14 * q; c.fillStyle = ink; c.beginPath(); c.moveTo(x - 4 * q, y + 1.5 * q); c.lineTo(x + 4 * q, y + 1.5 * q); c.lineTo(x + 2.4 * q, y + 6 * q); c.lineTo(x - 2.4 * q, y + 6 * q); c.fill(); c.fill();
  c.fillStyle = '#ffffff'; c.fillRect(x - 1.4 * q, y + 2.5 * q, 2.8 * q, 2.6 * q); c.restore();
}
/** Returns how many tiles wide the sign came out (0 = did not fit). */
function neon(c: CanvasRenderingContext2D, x: number, y: number, q: number, B: number, s: string, ink: string, room: number): number {
  c.save(); c.font = `${11 * q}px Anton, Impact, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'center';
  const wide = Math.ceil((c.measureText(s).width + 10 * q) / B), w = wide * B;
  if (wide > room - 1) { c.restore(); return 0; }
  c.fillStyle = 'rgba(8,2,16,.86)'; c.beginPath(); c.roundRect(x + 2 * q, y + 1.2 * q, w - 4 * q, 13.4 * q, 3 * q); c.fill();
  c.shadowColor = ink; c.shadowBlur = 7 * q; c.strokeStyle = ink; c.lineWidth = q; c.stroke();
  c.fillStyle = ink; c.fillText(s, x + w / 2, y + 8.4 * q); c.shadowBlur = 3 * q; c.fillStyle = '#ffffff'; c.globalAlpha = 0.55; c.fillText(s, x + w / 2, y + 8.4 * q);
  c.restore(); return wide;
}
function picture(c: CanvasRenderingContext2D, x: number, y: number, q: number, rnd: () => number, trim: string): void {
  const k = Math.floor(rnd() * 5), ink = ['#ff5a5a', '#5af0ff', '#35d455', '#ff8ad8', '#ffa02e'][Math.floor(rnd() * 5)];
  c.save(); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x - 5 * q, y + 3 * q, 12 * q, 11 * q); c.fillStyle = trim; c.fillRect(x - 6 * q, y + 2 * q, 12 * q, 11 * q); c.fillStyle = '#14101c'; c.fillRect(x - 5 * q, y + 3 * q, 10 * q, 9 * q);
  c.fillStyle = ink; c.beginPath();
  if (k === 0) { c.moveTo(x, y + 4 * q); c.lineTo(x + 3 * q, y + 7.5 * q); c.lineTo(x, y + 11 * q); c.lineTo(x - 3 * q, y + 7.5 * q); } // a diamond
  else if (k === 1) { c.arc(x - 1.5 * q, y + 6.3 * q, 1.7 * q, 0, 7); c.arc(x + 1.5 * q, y + 6.3 * q, 1.7 * q, 0, 7); c.moveTo(x - 3 * q, y + 7 * q); c.lineTo(x + 3 * q, y + 7 * q); c.lineTo(x, y + 11 * q); } // a heart
  else if (k === 2) { c.arc(x, y + 5.8 * q, 1.7 * q, 0, 7); c.rect(x - 2.6 * q, y + 7.6 * q, 5.2 * q, 4.4 * q); } // the founder
  else if (k === 3) { c.rect(x - 3 * q, y + 4 * q, 6 * q, 1.6 * q); c.moveTo(x + 3 * q, y + 5 * q); c.lineTo(x, y + 11 * q); c.lineTo(x - 1.6 * q, y + 11 * q); c.lineTo(x + 1.2 * q, y + 5 * q); } // a seven
  else for (let i = 0; i < 4; i++) c.rect(x - 4 * q + i * 2.2 * q, y + (9 - i * 1.5) * q, 1.4 * q, (2 + i * 1.5) * q); // profits
  c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - 5 * q, y + 3 * q, 3 * q, 9 * q); c.restore();
}
