// The building: floors, walls, machines, tables and signs. One floor tile is 32 x 32 pixels.
// Floor pictures may be any whole number of tiles in size: the game repeats them across the room.

import { box, cloud, disc, hash, line, mix, outlined, perPixel, r, ramp, sign, signWidth, suit, vol, type Ctx, type Painter } from './paint';

// ------------------------------------------------------------------ floors

export interface CarpetColours { base: string; dark: string; line: string; motif: string; accent: string }

/** Loud casino carpet, kept low in contrast so shots stand out on top of it. 4 x 4 tiles. */
export const carpet = (p: CarpetColours): Painter => (c) => {
  const N = 128;
  perPixel(N, N, (x, y) => {
    const cellX = Math.floor(x / 64), cellY = Math.floor(y / 64), dx = (x % 64) - 31.5, dy = (y % 64) - 31.5;
    const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), m = Math.abs(dx) + Math.abs(dy);
    let col = (cellX + cellY) % 2 ? p.base : mix(p.base, p.dark, 0.35);
    // big petals round every other medallion, swirls round the rest
    if ((cellX + cellY) % 2 === 0) { const petal = 15 + 6 * Math.cos(a * 8); if (d < petal) col = d > petal - 1.6 ? p.line : mix(p.base, p.motif, 0.5); if (d < 10) col = p.dark; if (Math.abs(d - 10) < 0.9) col = p.line; }
    else { const sw = Math.sin(a * 3 + d * 0.32); if (d < 24 && sw > 0.72) col = mix(p.base, p.motif, 0.7); if (d < 10) col = p.dark; if (Math.abs(d - 10) < 0.8 || Math.abs(d - 24) < 0.7) col = mix(p.base, p.line, 0.7); }
    if (Math.abs(m - 40) < 1) col = p.line; else if (Math.abs(m - 45) < 1) col = mix(p.base, p.line, 0.45); else if (m > 47) col = mix(p.dark, p.base, 0.3);
    const ex = 32 - Math.abs(dx), ey = 32 - Math.abs(dy), e = Math.hypot(ex, ey);
    if (e < 8) col = p.motif; if (e < 5) col = p.dark; if (e < 2.4) col = p.accent;
    return mix(col, '#000000', hash(x, y) * 0.1 + ((x + y) % 2) * 0.03);
  })(c);
  ['heart', 'spade', 'diamond', 'club'].forEach((s, i) => suit(c, s, (i % 2) * 64 + 28, Math.floor(i / 2) * 64 + 29, p.accent));
};

const marbleAt = (x: number, y: number, a: string, b: string, k: number) => {
  const n = cloud(x, y, 16, 8, k) * 0.6 + cloud(x, y, 8, 16, k + 1) * 0.4, v = Math.abs(Math.sin((n * 3 + (x + y) / 128) * Math.PI * 2));
  return mix(a, b, v < 0.14 ? 0.5 : v < 0.3 ? 0.25 : n * 0.3);
};
/** Polished slabs, two colours, with bright joints. 4 x 4 tiles. */
const slabs = (a: string, b: string, veinA: string, veinB: string, joint: string, size: number, k: number, extra?: (x: number, y: number, col: string) => string): Painter => perPixel(128, 128, (x, y) => {
  const odd = (Math.floor(x / size) + Math.floor(y / size)) % 2, u = x % size, v = y % size;
  let col = odd ? marbleAt(x, y, a, veinA, k) : marbleAt(x, y, b, veinB, k + 3);
  if (u === 0 || v === 0) col = joint; else if (u === 1 || v === 1) col = mix(col, '#ffffff', 0.1); else if (u === size - 1 || v === size - 1) col = mix(col, '#000000', 0.25);
  return extra ? extra(x, y, col) : col;
});
export const lobbyMarble = slabs('#6a5868', '#54465c', '#a08c90', '#80708a', '#c8963a', 32, 1);
export const clubFloor = slabs('#2a1a52', '#1c1240', '#5a3a98', '#3a2a78', '#7a4ac0', 32, 5);
export const pitFloor = slabs('#2a2436', '#1e1a2a', '#6a5a50', '#4a4050', '#8a6424', 32, 9);
export const labFloor = slabs('#2c5560', '#244852', '#3a707a', '#305e68', '#173840', 32, 13, (x, y, col) => (x % 32 > 13 && x % 32 < 18 && y % 32 > 13 && y % 32 < 18 && (Math.floor(x / 32) + Math.floor(y / 32)) % 4 === 0 ? '#3a9a8a' : col));
export const speedFloor = slabs('#5a1420', '#1e141e', '#7a2430', '#362a38', '#0e080e', 32, 17);

/** Herringbone wood. 4 x 4 tiles. */
const parquet = (a: string, b: string, gap: string): Painter => perPixel(128, 128, (x, y) => {
  const cx = Math.floor(x / 16), cy = Math.floor(y / 16), flat = (cx + cy) % 2 === 0;
  const along = flat ? x : y, across = (flat ? y : x) % 8, plank = Math.floor((flat ? y : x) / 8);
  if (across === 0 || along % 16 === 0) return gap;
  const tone = hash(cx * 3 + plank, cy * 5 + plank, 2), grain = hash(Math.floor(along / 5), (flat ? y : x), 7);
  return mix(mix(a, b, tone), '#000000', grain * 0.13 + (across === 7 ? 0.1 : 0));
});
export const restFloor = parquet('#8a5a34', '#6e4426', '#46290f');
export const ballroomFloor = parquet('#6a3a48', '#54303e', '#371c2a');

export const bathFloor = perPixel(64, 64, (x, y) => {
  const u = x % 16, v = y % 16, odd = (Math.floor(x / 16) + Math.floor(y / 16)) % 2;
  if (u === 0 || v === 0) return '#5a8aa0';
  const col = odd ? '#8ec4d8' : '#cfe8f0';
  return u === 1 || v === 1 ? mix(col, '#ffffff', 0.45) : mix(col, '#4a7a98', (u + v) / 100);
});
export const wrapDoor: Painter = (c) => {
  r(c, 0, 0, 32, 32, '#0a0416');
  ['#123a5a', '#1a6a8a', '#22a8b8', '#5af0ff', '#d8ffff'].forEach((col, i) => vol(c, 2 + i * 3, 1 + i * 3, 28 - i * 6, 30 - i * 6, col, 3));
};
export const arrivalMat: Painter = outlined(60, 36, (c) => {
  box(c, 1, 1, 58, 34, '#a81e34'); r(c, 3, 3, 54, 30, '#ffc83e'); r(c, 5, 5, 50, 26, '#7a1228'); sign(c, 'WELCOME', 9, 10, '#ffd86a');
  suit(c, 'heart', 13, 21, '#ff6a7a'); suit(c, 'spade', 22, 21, '#ffd86a'); suit(c, 'diamond', 31, 21, '#ff6a7a'); suit(c, 'club', 40, 21, '#ffd86a');
});

// ------------------------------------------------------------------ walls

export const wallTop: Painter = perPixel(64, 64, (x, y) => mix('#231636', '#140a24', cloud(x, y, 16, 4, 3) * 0.7 + hash(x, y, 4) * 0.12));

/** The front of a wall: patterned paper, a gold rail and wood panels. 2 tiles wide, 1 tall. */
export const wallFace = (paper: string, pattern: string, wood: string, rail = '#e8b030'): Painter => (c) => {
  const g = ramp(rail), w = ramp(wood);
  r(c, 0, 0, 64, 32, paper);
  for (let x = 0; x < 64; x += 8) { r(c, x, 3, 1, 14, mix(paper, '#000000', 0.18)); suit(c, (x / 8) % 2 ? 'diamond' : 'club', x + 1, (x / 8) % 2 ? 10 : 5, pattern); }
  r(c, 0, 0, 64, 1, g[1]); r(c, 0, 1, 64, 1, g[2]); r(c, 0, 2, 64, 1, g[4]); r(c, 0, 3, 64, 1, mix(paper, '#000000', 0.45));
  r(c, 0, 17, 64, 1, g[1]); r(c, 0, 18, 64, 1, g[3]);
  r(c, 0, 19, 64, 13, w[2]);
  for (let x = 0; x < 64; x += 16) { r(c, x, 19, 1, 11, w[4]); r(c, x + 1, 19, 1, 11, w[1]); r(c, x + 4, 21, 9, 7, w[3]); r(c, x + 5, 22, 8, 6, w[1]); r(c, x + 5, 22, 7, 5, w[2]); }
  r(c, 0, 29, 64, 1, w[1]); r(c, 0, 30, 64, 2, w[4]);
};
export const sconce: Painter = outlined(12, 18, (c) => { vol(c, 2, 1, 8, 9, '#fff0b0', 3); r(c, 4, 3, 4, 5, '#ffffff'); r(c, 1, 9, 10, 2, '#ffd23e'); r(c, 5, 11, 2, 5, '#c88a20'); r(c, 4, 15, 4, 2, '#8a5a14'); });
export const painting = (k: number): Painter => outlined(30, 18, (c) => {
  box(c, 1, 1, 28, 16, '#e0a828'); r(c, 3, 3, 24, 12, ['#2a4a7a', '#7a2a4a', '#1c5a3e'][k]);
  if (k === 0) { r(c, 3, 11, 24, 4, '#d8a05a'); disc(c, 20, 7, 3, '#ffd86a'); r(c, 6, 7, 2, 7, '#3a8a4a'); r(c, 9, 9, 2, 5, '#3a8a4a'); r(c, 7, 10, 3, 1, '#3a8a4a'); }
  else if (k === 1) { suit(c, 'heart', 6, 6, '#ff6a8a'); suit(c, 'spade', 17, 6, '#ffe8c8'); }
  else { for (let i = 0; i < 3; i++) box(c, 7 + i * 5, 5 + (i % 2), 6, 8, '#fff8ea'); r(c, 9, 7, 2, 2, '#e0283a'); r(c, 14, 8, 2, 2, '#2a2038'); r(c, 19, 7, 2, 2, '#e0283a'); }
});
/** Neon tubing: a bright core with a coloured edge. The game adds the glow. */
export const neon = (text: string, color: string, w: number, h: number, scale = 1): Painter => (c) => {
  r(c, 0, 0, w, h, '#120820'); r(c, 1, 1, w - 2, 1, color); r(c, 1, h - 2, w - 2, 1, color); r(c, 1, 1, 1, h - 2, color); r(c, w - 2, 1, 1, h - 2, color);
  const x = Math.round((w - signWidth(text, scale)) / 2), y = Math.round((h - 7 * scale) / 2);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sign(c, text, x + dx, y + dy, mix(color, '#120820', 0.45), scale);
  sign(c, text, x, y, mix(color, '#ffffff', 0.55), scale);
};
export const pillar: Painter = outlined(34, 58, (c) => {
  for (let y = 10; y < 50; y++) for (let x = 4; x < 30; x++) { const u = (x - 4) / 26, f = Math.sin(u * Math.PI * 7); r(c, x, y, 1, 1, mix(mix('#d8c8dc', '#4a3a6a', Math.abs(u - 0.3) * 1.25), '#2a1a44', f < -0.4 ? 0.35 : 0)); }
  box(c, 1, 1, 32, 7, '#f0c04a'); r(c, 3, 8, 28, 3, '#a87418'); box(c, 2, 49, 30, 4, '#f0c04a'); box(c, 1, 52, 32, 5, '#8a6a9a'); suit(c, 'diamond', 14, 26, '#f0c04a');
});

// ------------------------------------------------------------------ machines

const bulbs = (c: Ctx, x: number, y: number, n: number, gap: number, frame: number, vertical = false) => {
  for (let i = 0; i < n; i++) { const on = (i + frame) % 2 === 0; r(c, x + (vertical ? 0 : i * gap), y + (vertical ? i * gap : 0), 2, 2, on ? '#fffbe0' : '#e8801e'); }
};
const seven = (c: Ctx, x: number, y: number, color: string) => { r(c, x, y, 6, 2, color); r(c, x + 4, y + 2, 2, 2, color); r(c, x + 3, y + 4, 2, 2, color); r(c, x + 2, y + 6, 2, 4, color); };
const cherry = (c: Ctx, x: number, y: number) => { line(c, x + 1, y + 6, x + 4, y, '#3aa84a'); line(c, x + 5, y + 6, x + 4, y, '#3aa84a'); disc(c, x + 1.5, y + 8, 2, '#f0283a'); disc(c, x + 5.5, y + 8, 2, '#f0283a'); };

/** The gear slot machine: the star of the show. */
export const slotGear = (frame: number): Painter => outlined(50, 80, (c) => {
  // marquee
  vol(c, 4, 1, 38, 20, '#ffb81e', 5); vol(c, 7, 4, 32, 14, '#5a0a24', 6); sign(c, 'LOOT', 12, 8, frame ? '#ffffff' : '#ffe14a');
  bulbs(c, 9, 2, 7, 5, frame); bulbs(c, 9, 18, 7, 5, frame + 1);
  // cabinet
  box(c, 3, 20, 40, 56, '#d81e34'); r(c, 5, 21, 36, 2, '#ff8a8a'); r(c, 3, 20, 3, 56, '#ffc83e'); r(c, 40, 20, 3, 56, '#c88a1e'); r(c, 3, 72, 40, 4, '#7a0a1e');
  bulbs(c, 4, 24, 7, 7, frame, true); bulbs(c, 41, 24, 7, 7, frame + 1, true);
  // reels
  box(c, 7, 25, 32, 20, '#ffc83e'); r(c, 9, 27, 28, 16, '#14081c');
  for (let i = 0; i < 3; i++) { const x = 10 + i * 9; r(c, x, 28, 8, 14, '#fff8ea'); r(c, x, 28, 8, 2, '#c8b8b0'); r(c, x, 40, 8, 2, '#c8b8b0'); }
  seven(c, 11, 30, '#f0283a'); if (frame) seven(c, 20, 30, '#f0283a'); else cherry(c, 20, 30); seven(c, 29, 30, '#f0283a');
  r(c, 8, 34, 2, 2, '#ff3b3b'); r(c, 36, 34, 2, 2, '#ff3b3b');
  // buttons, coin tray
  box(c, 7, 48, 32, 8, '#a81428'); ['#5af0ff', '#ffe14a', '#ff5ad1', '#6af08a'].forEach((col, i) => { r(c, 10 + i * 7, 50, 5, 3, col); r(c, 10 + i * 7, 53, 5, 1, mix(col, '#000000', 0.5)); });
  r(c, 11, 59, 24, 9, '#ffc83e'); r(c, 13, 61, 20, 6, '#1c0a14'); for (const [x, y] of [[15, 64], [19, 63], [22, 64], [26, 63], [29, 64]]) { disc(c, x + 1, y + 1, 2, '#ffd23e'); r(c, x, y, 1, 1, '#ffffff'); }
  // the arm
  r(c, 43, 38, 3, 4, '#a8a0b8'); r(c, 45, 27, 2, 14, '#e8e8f4'); vol(c, 42, 20, 8, 8, '#ff3b3b', 2);
});

const CABS = [['#5a3ae0', '#5af0ff'], ['#d83a98', '#ffe14a'], ['#1e8a9a', '#ff8ad8'], ['#e07a1e', '#8af0ff']];
/** Ordinary slot machines: background colour, so quieter than the gear one. */
export const slotDecor = (k: number, frame: number): Painter => outlined(34, 58, (c) => {
  const [body, lit] = CABS[k], dim = mix(body, '#1a0f30', 0.35);
  vol(c, 3, 1, 28, 13, mix(lit, '#4a2a5a', 0.25), 5); r(c, 6, 4, 22, 7, '#160a24');
  if (k === 0) sign(c, '777', 8, 4, lit); else if (k === 1) { for (const x of [7, 14, 21]) suit(c, 'heart', x, 4, '#ff7ac8'); } else if (k === 2) sign(c, 'WIN', 8, 4, lit); else { for (const x of [7, 14, 21]) suit(c, 'diamond', x, 4, lit); }
  box(c, 2, 13, 30, 43, dim); r(c, 3, 14, 28, 1, ramp(body)[1]); r(c, 2, 13, 2, 43, body);
  r(c, 5, 17, 24, 16, '#0c0616'); const s = mix(body, '#0c0616', 0.4); r(c, 6, 18, 22, 14, s);
  for (let i = 0; i < 3; i++) { r(c, 7 + i * 7, 20, 6, 10, mix('#fff8ea', s, 0.12)); const j = (i + frame + k) % 4; if (j === 0) { r(c, 8 + i * 7, 22, 4, 2, '#f0283a'); r(c, 10 + i * 7, 24, 2, 4, '#f0283a'); } else if (j === 1) disc(c, 10 + i * 7, 25, 2, '#e8a01e'); else if (j === 2) disc(c, 10 + i * 7, 25, 2, '#8a3ae0'); else r(c, 8 + i * 7, 23, 4, 4, '#1ea84a'); }
  r(c, 6, 18, 9, 1, mix(lit, '#ffffff', 0.5));
  vol(c, 2, 35, 30, 7, mix(dim, '#ffffff', 0.14), 6); for (let i = 0; i < 4; i++) r(c, 6 + i * 6, 37, 4, 2, (i + frame) % 2 ? lit : '#ffffff');
  r(c, 8, 45, 18, 7, '#0c0616'); r(c, 8, 45, 18, 1, lit); r(c, 2, 54, 30, 2, '#0e0618');
});

export const cashierBooth: Painter = outlined(138, 100, (c) => {
  // canopy and sign
  box(c, 2, 3, 134, 24, '#3a1450'); r(c, 2, 24, 134, 3, '#ffc83e'); r(c, 2, 26, 134, 1, '#a86a14');
  box(c, 20, 2, 98, 23, '#ffc83e'); r(c, 22, 4, 94, 19, '#240a34'); sign(c, 'CASHIER', 28, 7, '#8a4a10', 2); sign(c, 'CASHIER', 27, 6, '#ffe66a', 2);
  for (const x of [5, 124]) sign(c, '$', x + 2, 8, '#6af08a', 1);
  // window
  r(c, 6, 27, 126, 38, '#5a2a78'); for (let x = 8; x < 130; x += 6) r(c, x, 27, 1, 38, '#4a2064');
  for (const x of [12, 100]) { r(c, x, 32, 26, 18, '#c88a20'); r(c, x + 2, 34, 22, 14, '#1a0c28'); for (let i = 0; i < 5; i++) { r(c, x + 4, 36 + i * 2, 12, 1, ['#6af08a', '#ffe66a', '#ff8ad8', '#5af0ff', '#6af08a'][i]); r(c, x + 18, 36 + i * 2, 4, 1, '#ffffff'); } }
  // the cashier
  vol(c, 57, 47, 24, 20, '#2aa85a', 5); r(c, 66, 48, 6, 14, '#fff8f0'); r(c, 66, 49, 6, 2, '#d8202e'); vol(c, 60, 31, 18, 17, '#e8b890', 3); vol(c, 59, 28, 20, 8, '#d8d8e8', 3);
  r(c, 58, 34, 22, 3, '#1a9a44'); r(c, 58, 34, 22, 1, '#6af08a'); r(c, 64, 39, 3, 4, '#1a0f24'); r(c, 72, 39, 3, 4, '#1a0f24'); r(c, 64, 39, 1, 2, '#ffffff'); r(c, 72, 39, 1, 2, '#ffffff'); r(c, 67, 45, 5, 1, '#a84a4a');
  // brass bars
  for (let x = 44; x <= 94; x += 7) if (x < 56 || x > 80) { r(c, x, 27, 2, 38, '#ffd86a'); r(c, x + 1, 27, 1, 38, '#a86a14'); }
  // counter
  box(c, 2, 62, 134, 7, '#e8c8a0'); r(c, 2, 62, 134, 2, '#fff4dc'); box(c, 4, 69, 130, 28, '#7a3a1c');
  for (let x = 8; x < 130; x += 21) { r(c, x, 73, 17, 19, '#542410'); box(c, x + 1, 74, 15, 17, '#8e4824'); suit(c, ['heart', 'spade', 'diamond', 'club'][((x - 8) / 21) % 4], x + 5, 79, '#ffc83e'); }
  r(c, 4, 93, 130, 4, '#3a1608');
  const stack = (x: number, n: number, col: string) => { for (let i = 0; i < n; i++) { r(c, x, 60 - i * 3, 9, 3, i % 2 ? '#ffffff' : col); r(c, x, 62 - i * 3, 9, 1, mix(col, '#000000', 0.4)); } vol(c, x, 57 - (n - 1) * 3, 9, 4, mix(col, '#ffffff', 0.25), 2); };
  stack(12, 4, '#e0283a'); stack(22, 6, '#2fae4f'); stack(32, 3, '#4a4a68'); stack(100, 3, '#e0283a'); stack(110, 5, '#8a3fd6'); stack(120, 7, '#f0b62e');
});

export const elevator = (open: boolean): Painter => outlined(80, 66, (c) => {
  box(c, 2, 2, 76, 63, '#e8b030'); r(c, 5, 5, 70, 60, '#7a4a10'); r(c, 2, 2, 76, 2, '#fff0a0');
  r(c, 24, 4, 32, 11, '#160a24'); const lit = open ? '#6af08a' : '#ff4a4a'; for (let i = 0; i < 6; i++) r(c, 40 - i, 6 + i, i * 2 + 1, 1, lit); r(c, 27, 8, 4, 4, lit); r(c, 49, 8, 4, 4, lit);
  if (open) {
    r(c, 14, 17, 52, 48, '#fff0b0'); r(c, 18, 20, 44, 34, '#ffd86a'); for (let x = 20; x < 62; x += 7) r(c, x, 20, 1, 34, '#e8a83a'); r(c, 18, 40, 44, 2, '#a86a1a'); r(c, 14, 54, 52, 11, '#c8283a'); r(c, 16, 56, 48, 9, '#e8404e'); r(c, 28, 18, 24, 2, '#ffffff');
    for (const x of [8, 66]) { r(c, x, 17, 6, 48, '#c8c8dc'); r(c, x, 17, 1, 48, '#ffffff'); }
  } else {
    for (const x of [8, 40]) { for (let i = 0; i < 32; i++) r(c, x + i, 17, 1, 48, mix('#c8c8dc', '#6a6488', Math.abs(((i + (x ? 6 : 0)) % 16) - 8) / 10)); r(c, x + 5, 23, 22, 1, '#8a84a8'); r(c, x + 5, 57, 22, 1, '#8a84a8'); r(c, x + 5, 23, 1, 34, '#8a84a8'); r(c, x + 26, 23, 1, 34, '#f0f0ff'); vol(c, x + 10, 33, 12, 13, '#e8b030', 2); suit(c, x === 8 ? 'spade' : 'heart', x + 13, 37, '#7a2a14'); }
    r(c, 39, 17, 2, 48, '#241a3a');
  }
});

// ------------------------------------------------------------------ tables (64 = two tiles wide)

const legs = (c: Ctx, w: number, y: number, h: number) => { for (const x of [7, w - 13]) { box(c, x, y, 6, h, '#4a2410'); } r(c, 13, y, w - 26, h - 4, '#241018'); };
const chipsOn = (c: Ctx, x: number, y: number, n: number, col: string) => { for (let i = 0; i < n; i++) r(c, x, y - i * 2, 6, 2, i % 2 ? '#ffffff' : col); r(c, x, y - n * 2 + 1, 6, 1, mix(col, '#ffffff', 0.5)); };
const tinyCard = (c: Ctx, x: number, y: number, red: boolean) => { box(c, x, y, 6, 8, '#fff8ea'); r(c, x + 2, y + 3, 2, 2, red ? '#e0283a' : '#2a2038'); };
export const table = (k: number): Painter => outlined(66, 46, (c) => {
  legs(c, 66, 30, 14);
  const felt = ['#1a8a4e', '#1a8a4e', '#a81e3a', '#2450b8'][k], f = ramp(felt), wood = ramp('#8a4a20');
  vol(c, 1, 1, 64, 32, wood[4], 7); vol(c, 1, 0, 64, 31, '#9a5426', 7); vol(c, 5, 3, 56, 24, f[3], 7);
  for (let y = 5; y < 26; y++) for (let x = 7; x < 59; x++) r(c, x, y, 1, 1, (x + y) % 2 ? f[2] : mix(f[2], '#000000', 0.05));
  if (k === 0) { // roulette
    vol(c, 8, 4, 21, 21, '#8a4a20', 2); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; disc(c, 18.5 + Math.cos(a) * 7, 14.5 + Math.sin(a) * 7, 1.6, i === 0 ? '#2fd06a' : i % 2 ? '#e0283a' : '#1a1424'); } disc(c, 18.5, 14.5, 4, '#ffc83e'); disc(c, 18.5, 14.5, 2, '#fff4c0'); r(c, 23, 9, 2, 2, '#ffffff');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) r(c, 33 + i * 4, 8 + j * 5, 3, 4, (i + j) % 2 ? '#e0283a' : '#1a1424'); chipsOn(c, 46, 15, 2, '#ffc83e'); chipsOn(c, 37, 20, 3, '#5a8aff');
  } else if (k === 1) { // craps
    r(c, 10, 8, 44, 1, '#e8fff0'); r(c, 10, 14, 44, 1, '#e8fff0'); r(c, 10, 22, 44, 1, '#e8fff0'); for (const x of [10, 21, 32, 43, 53]) r(c, x, 8, 1, 14, '#e8fff0'); r(c, 24, 16, 5, 5, '#ff4a4a'); r(c, 31, 17, 5, 5, '#ff4a4a'); r(c, 26, 18, 1, 1, '#ffffff'); r(c, 32, 18, 1, 1, '#ffffff'); r(c, 34, 20, 1, 1, '#ffffff'); chipsOn(c, 13, 19, 3, '#e0283a'); chipsOn(c, 46, 12, 2, '#8a3fd6'); chipsOn(c, 46, 20, 4, '#ffc83e');
  } else { // poker, baccarat
    r(c, 14, 7, 38, 1, f[1]); r(c, 14, 23, 38, 1, f[1]); r(c, 12, 9, 1, 13, f[1]); r(c, 53, 9, 1, 13, f[1]); for (let i = 0; i < 5; i++) if (k === 2 || i !== 2) tinyCard(c, 17 + i * 7, 11, i % 2 === 0); chipsOn(c, 9, 14, 3, '#e0283a'); chipsOn(c, 53, 20, 4, '#ffc83e'); chipsOn(c, 30, 25, 2, '#2fae4f');
  }
  r(c, 6, 29, 54, 1, '#ffc83e');
});
export const tableBanquet: Painter = outlined(66, 50, (c) => {
  vol(c, 1, 12, 64, 36, '#e8d8e8', 9); for (let x = 5; x < 62; x += 6) r(c, x, 34, 2, 13, '#b8a0c4'); vol(c, 1, 8, 64, 27, '#fff8fc', 7); r(c, 4, 33, 58, 1, '#ff9ac8');
  // cake, champagne tower, roses
  box(c, 25, 14, 17, 9, '#ffffff'); r(c, 25, 17, 17, 2, '#ff9ac8'); box(c, 28, 7, 11, 8, '#ffffff'); r(c, 28, 10, 11, 1, '#ff9ac8'); r(c, 31, 2, 2, 5, '#2a2038'); r(c, 34, 2, 2, 5, '#ffffff');
  for (const [x, y] of [[8, 22], [13, 22], [18, 22], [10, 16], [15, 16], [13, 10]]) { r(c, x, y, 4, 3, '#ffe27a'); r(c, x + 1, y + 3, 2, 2, '#c8c0d8'); r(c, x, y, 1, 1, '#ffffff'); }
  vol(c, 48, 15, 10, 9, '#3a8a4a', 2); for (const [x, y] of [[48, 13], [53, 12], [51, 17], [56, 16]]) disc(c, x, y, 2.4, '#f0304e'); r(c, 50, 23, 6, 5, '#c8d8f0');
});
export const tableLounge: Painter = outlined(66, 46, (c) => {
  legs(c, 66, 30, 14); vol(c, 1, 3, 64, 30, '#5a2c14', 6); vol(c, 1, 1, 64, 28, '#a8622e', 6); for (const y of [8, 14, 20]) r(c, 6, y, 54, 1, '#8a4c20');
  for (const [x, col] of [[10, '#ff8ad8'], [48, '#5af0ff']] as [number, string][]) { line(c, x, 7, x + 5, 12, col, 2); line(c, x + 10, 7, x + 5, 12, col, 2); r(c, x + 5, 12, 1, 7, '#e8f0ff'); r(c, x + 2, 19, 7, 1, '#e8f0ff'); r(c, x + 2, 6, 3, 3, '#6ad84a'); }
  vol(c, 27, 12, 12, 9, '#e8e0f0', 2); for (const [x, y] of [[29, 13], [32, 12], [35, 14], [31, 15]]) disc(c, x, y, 1.6, '#e8b05a');
});
export const blackjackTable: Painter = outlined(100, 58, (c) => {
  box(c, 40, 40, 20, 16, '#5a2c14'); r(c, 34, 53, 32, 4, '#3a1a0a');
  const half = (y0: number, inset: number, col: string) => { for (let y = 0; y < 44 - inset * 2; y++) { const u = y / (44 - inset * 2), h = (43 - inset) * Math.sqrt(1 - u * u * 0.72); r(c, Math.round(50 - h), y0 + y, Math.round(h * 2), 1, col); } };
  half(4, 0, '#4a2410'); half(1, 0, '#a8622e'); half(4, 4, '#0e5a30'); half(5, 5, '#1a9a56');
  for (let i = 0; i < 24; i++) { const a = Math.PI * (0.12 + (0.76 * i) / 23); r(c, Math.round(50 + Math.cos(a) * 30), Math.round(9 + Math.sin(a) * 19), 2, 1, '#ffe27a'); }
  for (const x of [27, 45, 63]) { tinyCard(c, x, 14, x !== 45); tinyCard(c, x + 4, 15, x === 45); }
  box(c, 73, 7, 12, 8, '#2a2038'); r(c, 75, 9, 7, 3, '#fff8ea'); for (let i = 0; i < 5; i++) chipsOn(c, 16 + i * 7, 11, 1 + (i % 3), ['#e0283a', '#2fae4f', '#8a3fd6', '#f0b62e', '#4a4a68'][i]);
  chipsOn(c, 34, 33, 3, '#e0283a'); chipsOn(c, 58, 34, 5, '#ffc83e');
});

// ------------------------------------------------------------------ signs and fittings

export const bossSign: Painter = outlined(30, 30, (c) => {
  vol(c, 1, 1, 28, 28, '#c81e34', 5); vol(c, 4, 4, 22, 22, '#4a0818', 5); vol(c, 7, 6, 16, 13, '#fff4ec', 3); r(c, 10, 18, 10, 5, '#fff4ec'); for (const x of [12, 15, 18]) r(c, x, 19, 1, 4, '#4a0818');
  for (const x of [9, 17]) { r(c, x, 11, 5, 4, '#1a0610'); r(c, x + 1, 12, 2, 2, '#ff3b3b'); } r(c, 14, 15, 2, 2, '#1a0610');
});
export const bathSign: Painter = outlined(34, 28, (c) => {
  box(c, 1, 1, 32, 26, '#2a6cff'); r(c, 3, 3, 28, 22, '#1a4ac8'); const w = '#ffffff';
  disc(c, 10, 7, 2.6, w); r(c, 7, 11, 6, 7, w); r(c, 7, 18, 2, 5, w); r(c, 11, 18, 2, 5, w); r(c, 16, 4, 1, 20, '#8ab4ff');
  disc(c, 24, 7, 2.6, w); for (let i = 0; i < 9; i++) r(c, 23 - Math.floor(i / 2), 11 + i, 3 + Math.floor(i / 2) * 2, 1, w); r(c, 22, 20, 2, 3, w); r(c, 25, 20, 2, 3, w);
});
export const sink: Painter = outlined(40, 56, (c) => {
  vol(c, 5, 1, 30, 26, '#e8b030', 5); vol(c, 8, 4, 24, 20, '#8ad8f0', 5); line(c, 13, 19, 23, 7, '#e8fbff', 2); line(c, 19, 21, 27, 11, '#c8f4ff', 1);
  vol(c, 2, 32, 36, 17, '#f8fbff', 5); vol(c, 7, 34, 26, 9, '#7ab8d0', 3); r(c, 18, 28, 4, 8, '#d8d8e8'); r(c, 16, 28, 8, 2, '#ffffff'); r(c, 15, 48, 10, 7, '#c8d4e4'); r(c, 11, 31, 4, 3, '#ff8ad8');
});

// ------------------------------------------------------------------ outside: the city, far below

/** Las Vegas at night from high up, seen past the edge of the floor. Repeats. */
export const city: Painter = (c) => {
  r(c, 0, 0, 256, 256, '#07040f');
  for (let by = 0; by < 256; by += 32) for (let bx = 0; bx < 256; bx += 32) {
    const v = hash(bx, by, 1);
    r(c, bx + 4, by + 4, 26, 26, mix('#0c0818', '#160e28', v));
    for (let i = 0; i < 4; i++) { const x = bx + 6 + Math.floor(hash(bx, by, i + 2) * 14), y = by + 6 + Math.floor(hash(bx, by, i + 9) * 14), w = 5 + Math.floor(hash(bx, by, i + 20) * 7); r(c, x, y, w, w, mix('#140c26', '#241a40', hash(bx, by, i + 30))); for (let k = 0; k < 3; k++) if (hash(x, y, k) > 0.5) r(c, x + 1 + ((k * 3) % w), y + 1 + ((k * 5) % w), 1, 1, ['#8a6a3a', '#5a4a8a', '#8a3a6a', '#3a7a8a'][Math.floor(hash(x, y, k + 5) * 4)]); }
  }
  // streets full of headlights, and one bright strip
  for (let i = 0; i < 256; i++) for (let s = 0; s < 256; s += 32) { if (hash(i, s, 40) > 0.8) r(c, i, s + 1, 1, 1, '#6a4a2a'); if (hash(i, s, 41) > 0.86) r(c, i, s + 2, 1, 1, '#6a1c2c'); if (hash(s, i, 42) > 0.82) r(c, s + 1, i, 1, 1, '#5a4634'); }
  for (let i = 0; i < 256; i++) { if (hash(i, 7, 50) > 0.35) r(c, 129 + (i % 2), i, 1, 1, ['#b8842e', '#a83a78', '#2a8a98', '#8a7a5a'][Math.floor(hash(i, 3, 51) * 4)]); }
};

/** A slice of the skyline for the title and end screens. */
export const skyline: Painter = (c) => {
  const W = 640, H = 200;
  for (let layer = 0; layer < 3; layer++) {
    let x = -10;
    while (x < W) {
      const w = 18 + Math.floor(hash(x, layer, 1) * 34), h = 40 + layer * -8 + Math.floor(hash(x, layer, 2) * (110 - layer * 28)), y = H - h, body = ['#1a1038', '#150b2c', '#0e071e'][layer];
      r(c, x, y, w, h, body); r(c, x, y, w, 1, mix(body, '#ff5ad1', 0.35));
      const neonCol = ['#ff5ad1', '#5af0ff', '#ffd23e', '#b07aff'][Math.floor(hash(x, layer, 3) * 4)];
      for (let wy = y + 5; wy < H - 4; wy += 5) for (let wx = x + 3; wx < x + w - 3; wx += 4) if (hash(wx, wy, layer) > 0.62) r(c, wx, wy, 2, 2, mix(body, hash(wx, wy, 9) > 0.75 ? neonCol : '#ffc86a', 0.3 + layer * 0.12));
      if (hash(x, layer, 4) > 0.55) { r(c, x + 1, y + 1, 1, h, mix(body, neonCol, 0.7)); r(c, x + w - 2, y + 1, 1, h, mix(body, neonCol, 0.7)); r(c, x + Math.floor(w / 2), y - 10, 1, 10, body); r(c, x + Math.floor(w / 2), y - 11, 1, 1, '#ff4a4a'); }
      x += w + Math.floor(hash(x, layer, 5) * 6);
    }
  }
};
