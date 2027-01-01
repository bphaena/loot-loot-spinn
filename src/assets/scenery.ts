// The building: floors, walls, machines, tables and signs. One floor tile is 32 x 32 pixels.
// Floor pictures may be any whole number of tiles in size: the game repeats them across the room.

import { box, disc, hash, line, mix, outlined, r, ramp, sheet, sign, signWidth, suit, vol, type Ctx, type Painter } from './paint';

// ------------------------------------------------------------------ floors

export interface FloorColours { a: string; b: string; mark: string }

/**
 * Bright, calm floors: big soft checks with one card suit in each. The two colours are kept close
 * together on purpose, so the floor does not flicker as you run and shots stand out on it. 8 x 8 tiles.
 */
export const carpet = (p: FloorColours): Painter => (c) => {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64, y = j * 64;
    r(c, x, y, 64, 64, (i + j) % 2 ? p.a : p.b);
    if ((i + j) % 2) bigSuit(c, ['heart', 'spade', 'diamond', 'club'][(i + j * 2) % 4], x + 18, y + 20, p.b, 4);
    else { disc(c, x + 32, y + 32, 5, p.mark); }
  }
};
function bigSuit(c: Ctx, which: string, x: number, y: number, color: string, k: number): void { const t = sheet(7, 6); suit(t, which, 0, 0, color); c.imageSmoothingEnabled = false; c.drawImage(t.canvas, x, y, 7 * k, 6 * k); }

/** Shiny tiles: two close colours with a light corner on each. */
const tiles = (a: string, b: string, size: number, joint: string): Painter => (c) => {
  for (let y = 0; y < 128; y += size) for (let x = 0; x < 128; x += size) {
    const col = (x + y) / size % 2 ? a : b;
    r(c, x, y, size, size, joint); r(c, x + 1, y + 1, size - 1, size - 1, col);
    r(c, x + 4, y + 4, 6, 2, mix(col, '#ffffff', 0.45)); r(c, x + 4, y + 4, 2, 6, mix(col, '#ffffff', 0.45));
  }
};
export const lobbyMarble = tiles('#fff1cf', '#ffe6b4', 32, '#ffd98e');
export const clubFloor = tiles('#ff9adf', '#ffa9e6', 64, '#ffc0ee');
export const pitFloor = tiles('#7fb4ff', '#8fbeff', 64, '#aacfff');
export const labFloor = tiles('#c4f5ec', '#b4eee4', 32, '#98dfd4');
export const speedFloor = tiles('#ffd36a', '#ffdb80', 64, '#ffe6a6');
export const ballroomFloor = tiles('#ffc2dc', '#ffcfe4', 64, '#ffdeed');
export const bathFloor = tiles('#d6f4ff', '#bfeaff', 16, '#9cd8f4');

/** Sunny wooden boards. */
export const restFloor: Painter = (c) => {
  for (let y = 0; y < 128; y += 16) { const off = (y / 16) % 2 ? 32 : 0; for (let x = 0; x < 128; x += 64) for (const dx of [0, 128]) { const X = x + off - dx; r(c, X, y, 64, 16, (x / 64 + y / 16) % 2 ? '#ffc878' : '#ffd08a'); r(c, X, y, 1, 16, '#f0a850'); } r(c, 0, y + 15, 128, 1, '#f0a850'); }
};
export const wrapDoor: Painter = (c) => {
  r(c, 0, 0, 32, 32, '#7a2cff');
  ['#a04cff', '#ff4ab8', '#ff9a3a', '#ffe14a', '#ffffff'].forEach((col, i) => vol(c, 2 + i * 3, 1 + i * 3, 28 - i * 6, 30 - i * 6, col, 3));
};
export const arrivalMat: Painter = outlined(60, 36, (c) => {
  box(c, 1, 1, 58, 34, '#ff3045'); r(c, 3, 3, 54, 30, '#ffe14a'); r(c, 5, 5, 50, 26, '#ff3a6a'); sign(c, 'WELCOME', 9, 10, '#ffd86a');
  suit(c, 'heart', 13, 21, '#ffffff'); suit(c, 'spade', 22, 21, '#ffd86a'); suit(c, 'diamond', 31, 21, '#ffffff'); suit(c, 'club', 40, 21, '#ffd86a');
});

// ------------------------------------------------------------------ walls

/** One flat colour, the same as everything outside the building: nothing out there moves or pulls the eye. */
export const WALL_TOP = '#5a35e8';
export const wallTop: Painter = (c) => r(c, 0, 0, 64, 64, WALL_TOP);

/** The front of a wall: circus stripes between a gold rail and a skirting board. 2 tiles wide, 1 tall. */
export const wallFace = (color: string, stripe: string): Painter => (c) => {
  const g = ramp('#ffc81e');
  for (let x = 0; x < 64; x += 16) { r(c, x, 0, 8, 32, color); r(c, x + 8, 0, 8, 32, stripe); }
  r(c, 0, 0, 64, 1, g[0]); r(c, 0, 1, 64, 3, g[2]); r(c, 0, 4, 64, 1, g[3]);
  r(c, 0, 5, 64, 2, 'rgba(60,12,150,0.25)');
  r(c, 0, 26, 64, 6, ramp(color)[3]); r(c, 0, 26, 64, 1, g[2]); r(c, 0, 31, 64, 1, '#1e0a5a');
};
export const sconce: Painter = outlined(12, 18, (c) => { vol(c, 2, 1, 8, 9, '#fff0b0', 3); r(c, 4, 3, 4, 5, '#ffffff'); r(c, 1, 9, 10, 2, '#ffd23e'); r(c, 5, 11, 2, 5, '#c88a20'); r(c, 4, 15, 4, 2, '#8a5a14'); });
export const painting = (k: number): Painter => outlined(30, 18, (c) => {
  box(c, 1, 1, 28, 16, '#e0a828'); r(c, 3, 3, 24, 12, ['#2a4a7a', '#7a2a4a', '#1c5a3e'][k]);
  if (k === 0) { r(c, 3, 11, 24, 4, '#d8a05a'); disc(c, 20, 7, 3, '#ffd86a'); r(c, 6, 7, 2, 7, '#3a8a4a'); r(c, 9, 9, 2, 5, '#3a8a4a'); r(c, 7, 10, 3, 1, '#3a8a4a'); }
  else if (k === 1) { suit(c, 'heart', 6, 6, '#ff6a8a'); suit(c, 'spade', 17, 6, '#ffe8c8'); }
  else { for (let i = 0; i < 3; i++) box(c, 7 + i * 5, 5 + (i % 2), 6, 8, '#fff8ea'); r(c, 9, 7, 2, 2, '#e0283a'); r(c, 14, 8, 2, 2, '#2a2038'); r(c, 19, 7, 2, 2, '#e0283a'); }
});
/** A painted sign board: white letters on a bright colour. */
export const neon = (text: string, color: string, w: number, h: number, scale = 1): Painter => (c) => {
  r(c, 0, 0, w, h, '#1e0a5a'); r(c, 1, 1, w - 2, h - 2, '#ffffff'); r(c, 2, 2, w - 4, h - 4, color);
  const x = Math.round((w - signWidth(text, scale)) / 2), y = Math.round((h - 7 * scale) / 2);
  sign(c, text, x + 1, y + 1, '#1e0a5a', scale); sign(c, text, x, y, '#ffffff', scale);
};
export const pillar: Painter = outlined(34, 58, (c) => {
  for (let y = 10; y < 50; y++) for (let x = 4; x < 30; x++) { const u = (x - 4) / 26, f = Math.sin(u * Math.PI * 7); r(c, x, y, 1, 1, mix(mix('#ffffff', '#b49aff', Math.max(0, u - 0.35) * 1.5), '#8a6af0', f < -0.4 ? 0.4 : 0)); }
  box(c, 1, 1, 32, 7, '#f0c04a'); r(c, 3, 8, 28, 3, '#a87418'); box(c, 2, 49, 30, 4, '#f0c04a'); box(c, 1, 52, 32, 5, '#ff4a8a'); suit(c, 'diamond', 14, 26, '#f0c04a');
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
  vol(c, 4, 1, 38, 20, '#ffb81e', 5); vol(c, 7, 4, 32, 14, '#c8104a', 6); sign(c, 'LOOT', 12, 8, frame ? '#ffffff' : '#ffe14a');
  bulbs(c, 9, 2, 7, 5, frame); bulbs(c, 9, 18, 7, 5, frame + 1);
  // cabinet
  box(c, 3, 20, 40, 56, '#ff2a45'); r(c, 5, 21, 36, 2, '#ff8a8a'); r(c, 3, 20, 3, 56, '#ffc83e'); r(c, 40, 20, 3, 56, '#c88a1e'); r(c, 3, 72, 40, 4, '#7a0a1e');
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

const CABS = [['#7a3cff', '#5af0ff'], ['#ff3ca8', '#ffe14a'], ['#0ab4d8', '#ff8ad8'], ['#ff8a1a', '#8af0ff']];
/** Ordinary slot machines. */
export const slotDecor = (k: number, frame: number): Painter => outlined(34, 58, (c) => {
  const [body, lit] = CABS[k], dim = mix(body, '#ffffff', 0.08);
  vol(c, 3, 1, 28, 13, lit, 5); r(c, 6, 4, 22, 7, '#160a24');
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
  box(c, 2, 3, 134, 24, '#18b85a'); r(c, 2, 24, 134, 3, '#ffc83e'); r(c, 2, 26, 134, 1, '#a86a14');
  box(c, 20, 2, 98, 23, '#ffc83e'); r(c, 22, 4, 94, 19, '#ff3045'); sign(c, 'CASHIER', 28, 7, '#1e0a5a', 2); sign(c, 'CASHIER', 27, 6, '#ffffff', 2);
  for (const x of [5, 124]) sign(c, '$', x + 2, 8, '#6af08a', 1);
  // window
  r(c, 6, 27, 126, 38, '#5ac8ff'); for (let x = 8; x < 130; x += 12) r(c, x, 27, 6, 38, '#74d4ff');
  for (const x of [12, 100]) { r(c, x, 32, 26, 18, '#c88a20'); r(c, x + 2, 34, 22, 14, '#1a0c28'); for (let i = 0; i < 5; i++) { r(c, x + 4, 36 + i * 2, 12, 1, ['#6af08a', '#ffe66a', '#ff8ad8', '#5af0ff', '#6af08a'][i]); r(c, x + 18, 36 + i * 2, 4, 1, '#ffffff'); } }
  // the cashier
  vol(c, 57, 47, 24, 20, '#2aa85a', 5); r(c, 66, 48, 6, 14, '#fff8f0'); r(c, 66, 49, 6, 2, '#d8202e'); vol(c, 60, 31, 18, 17, '#e8b890', 3); vol(c, 59, 28, 20, 8, '#d8d8e8', 3);
  r(c, 58, 34, 22, 3, '#1a9a44'); r(c, 58, 34, 22, 1, '#6af08a'); r(c, 64, 39, 3, 4, '#1a0f24'); r(c, 72, 39, 3, 4, '#1a0f24'); r(c, 64, 39, 1, 2, '#ffffff'); r(c, 72, 39, 1, 2, '#ffffff'); r(c, 67, 45, 5, 1, '#a84a4a');
  // brass bars
  for (let x = 44; x <= 94; x += 7) if (x < 56 || x > 80) { r(c, x, 27, 2, 38, '#ffd86a'); r(c, x + 1, 27, 1, 38, '#a86a14'); }
  // counter
  box(c, 2, 62, 134, 7, '#e8c8a0'); r(c, 2, 62, 134, 2, '#fff4dc'); box(c, 4, 69, 130, 28, '#ff8a2a');
  for (let x = 8; x < 130; x += 21) { r(c, x, 73, 17, 19, '#d85a10'); box(c, x + 1, 74, 15, 17, '#ffa040'); suit(c, ['heart', 'spade', 'diamond', 'club'][((x - 8) / 21) % 4], x + 5, 79, '#ffffff'); }
  r(c, 4, 93, 130, 4, '#b8400a');
  const stack = (x: number, n: number, col: string) => { for (let i = 0; i < n; i++) { r(c, x, 60 - i * 3, 9, 3, i % 2 ? '#ffffff' : col); r(c, x, 62 - i * 3, 9, 1, mix(col, '#000000', 0.4)); } vol(c, x, 57 - (n - 1) * 3, 9, 4, mix(col, '#ffffff', 0.25), 2); };
  stack(12, 4, '#e0283a'); stack(22, 6, '#2fae4f'); stack(32, 3, '#4a4a68'); stack(100, 3, '#e0283a'); stack(110, 5, '#8a3fd6'); stack(120, 7, '#f0b62e');
});

export const elevator = (open: boolean): Painter => outlined(80, 66, (c) => {
  box(c, 2, 2, 76, 63, '#e8b030'); r(c, 5, 5, 70, 60, '#ff5a3a'); r(c, 2, 2, 76, 2, '#fff0a0');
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

const legs = (c: Ctx, w: number, y: number, h: number) => { for (const x of [7, w - 13]) { box(c, x, y, 6, h, '#c8601a'); } r(c, 13, y, w - 26, h - 4, '#7a2a6a'); };
const chipsOn = (c: Ctx, x: number, y: number, n: number, col: string) => { for (let i = 0; i < n; i++) r(c, x, y - i * 2, 6, 2, i % 2 ? '#ffffff' : col); r(c, x, y - n * 2 + 1, 6, 1, mix(col, '#ffffff', 0.5)); };
const tinyCard = (c: Ctx, x: number, y: number, red: boolean) => { box(c, x, y, 6, 8, '#fff8ea'); r(c, x + 2, y + 3, 2, 2, red ? '#e0283a' : '#2a2038'); };
export const table = (k: number): Painter => outlined(66, 46, (c) => {
  legs(c, 66, 30, 14);
  const felt = ['#18b860', '#18b860', '#f0304e', '#2a78ff'][k], f = ramp(felt), wood = ramp('#e8782a');
  vol(c, 1, 1, 64, 32, wood[4], 7); vol(c, 1, 0, 64, 31, '#ff9a3c', 7); vol(c, 5, 3, 56, 24, f[3], 7);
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
  legs(c, 66, 30, 14); vol(c, 1, 3, 64, 30, '#c8601a', 6); vol(c, 1, 1, 64, 28, '#ff9a3c', 6); for (const y of [8, 14, 20]) r(c, 6, y, 54, 1, '#f08428');
  for (const [x, col] of [[10, '#ff8ad8'], [48, '#5af0ff']] as [number, string][]) { line(c, x, 7, x + 5, 12, col, 2); line(c, x + 10, 7, x + 5, 12, col, 2); r(c, x + 5, 12, 1, 7, '#e8f0ff'); r(c, x + 2, 19, 7, 1, '#e8f0ff'); r(c, x + 2, 6, 3, 3, '#6ad84a'); }
  vol(c, 27, 12, 12, 9, '#e8e0f0', 2); for (const [x, y] of [[29, 13], [32, 12], [35, 14], [31, 15]]) disc(c, x, y, 1.6, '#e8b05a');
});
export const blackjackTable: Painter = outlined(100, 58, (c) => {
  box(c, 40, 40, 20, 16, '#e8782a'); r(c, 34, 53, 32, 4, '#b84a10');
  const half = (y0: number, inset: number, col: string) => { for (let y = 0; y < 44 - inset * 2; y++) { const u = y / (44 - inset * 2), h = (43 - inset) * Math.sqrt(1 - u * u * 0.72); r(c, Math.round(50 - h), y0 + y, Math.round(h * 2), 1, col); } };
  half(4, 0, '#c8601a'); half(1, 0, '#ff9a3c'); half(4, 4, '#0e8a48'); half(5, 5, '#1cc46a');
  for (let i = 0; i < 24; i++) { const a = Math.PI * (0.12 + (0.76 * i) / 23); r(c, Math.round(50 + Math.cos(a) * 30), Math.round(9 + Math.sin(a) * 19), 2, 1, '#ffe27a'); }
  for (const x of [27, 45, 63]) { tinyCard(c, x, 14, x !== 45); tinyCard(c, x + 4, 15, x === 45); }
  box(c, 73, 7, 12, 8, '#2a2038'); r(c, 75, 9, 7, 3, '#fff8ea'); for (let i = 0; i < 5; i++) chipsOn(c, 16 + i * 7, 11, 1 + (i % 3), ['#e0283a', '#2fae4f', '#8a3fd6', '#f0b62e', '#4a4a68'][i]);
  chipsOn(c, 34, 33, 3, '#e0283a'); chipsOn(c, 58, 34, 5, '#ffc83e');
});

// ------------------------------------------------------------------ signs and fittings

export const bossSign: Painter = outlined(30, 30, (c) => {
  vol(c, 1, 1, 28, 28, '#c81e34', 5); vol(c, 4, 4, 22, 22, '#8a0a3a', 5); vol(c, 7, 6, 16, 13, '#fff4ec', 3); r(c, 10, 18, 10, 5, '#fff4ec'); for (const x of [12, 15, 18]) r(c, x, 19, 1, 4, '#4a0818');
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

/** Sunny toy-town Las Vegas for the title and end screens. */
export const skyline: Painter = (c) => {
  const W = 640, H = 200;
  for (let layer = 0; layer < 2; layer++) {
    let x = -10;
    while (x < W) {
      const w = 26 + Math.floor(hash(x, layer, 1) * 34), h = 46 - layer * 14 + Math.floor(hash(x, layer, 2) * (84 - layer * 34)), y = H - h;
      const body = [['#ffb0d8', '#a8d8ff', '#ffd8a0', '#c8b8ff'], ['#ff5aa8', '#3ab0ff', '#ff9a2a', '#8a5cff', '#2ad0a0']][layer], col = body[Math.floor(hash(x, layer, 3) * body.length)];
      r(c, x, y, w, h, col); r(c, x, y, w, 3, mix(col, '#ffffff', 0.5)); r(c, x + w - 4, y, 4, h, mix(col, '#6a14b8', 0.2));
      for (let wy = y + 8; wy < H - 6; wy += 9) for (let wx = x + 5; wx < x + w - 8; wx += 8) r(c, wx, wy, 4, 5, hash(wx, wy, layer) > 0.3 ? '#fffbe0' : mix(col, '#ffffff', 0.35));
      x += w + Math.floor(hash(x, layer, 5) * 4);
    }
  }
};
