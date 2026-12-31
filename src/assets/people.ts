// Everyone in the game: one "person painter" that takes a description of who to paint.

import { box, INK, disc, line, mix, outlined, r, ramp, skinTone, stamp, vol, type Ctx, type Painter } from './paint';

export interface Look {
  skin: string; hair: string; top: string; pants: string; shoes: string;
  shirt?: string; // what shows at the front of an open jacket
  tie?: string;
  hairStyle: 'short' | 'bald' | 'curls' | 'messy' | 'slick' | 'ponytail' | 'wild';
  hat?: 'visor' | 'tophat' | 'partyhat' | 'stetson';
  outfit?: 'jacket' | 'vest' | 'tee' | 'coat' | 'dress' | 'cardigan' | 'aloha' | 'hoodie';
  extra?: ('walker' | 'bottle' | 'bowtie' | 'shades' | 'lei' | 'chain' | 'earpiece' | 'rednose' | 'glasses' | 'goggles' | 'cards' | 'tray' | 'cigar' | 'moustache' | 'baton' | 'flower' | 'pinstripe' | 'manic' | 'bags' | 'champagne' | 'clipboard' | 'bucket' | 'stubble')[];
  wide?: boolean;
  hunch?: boolean;
}

export const PERSON_W = 48, PERSON_H = 60;
/** Frames: 0 = standing, 1 to 4 = one full walk. */
export const PERSON_FRAMES = 5;

const EYE = '#1e0a5a';

export function person(look: Look, frame: number, back = false): Painter {
  return outlined(PERSON_W, PERSON_H, (c) => {
    skinTone(look.skin);
    const ex = new Set(look.extra ?? []);
    const cx = 24, wide = look.wide ? 3 : 0;
    const lift = frame === 1 ? [0, 4] : frame === 3 ? [4, 0] : [0, 0]; // how far each foot is off the ground
    const bob = frame === 2 || frame === 4 ? -1 : 0;
    const swing = frame === 1 ? 2 : frame === 3 ? -2 : 0;
    const hy = 16 + bob + (look.hunch ? 3 : 0); // top of the head
    const ty = hy + 15; // top of the body
    const outfit = look.outfit ?? 'jacket';
    const turn = back ? 0 : 1; // the face looks slightly to the right; the game flips it

    // legs and shoes
    const legW = 7, hip = 47;
    for (const side of [0, 1]) {
      const lx = side ? cx + 1 : cx - 1 - legW, up = lift[side];
      if (outfit === 'dress') { box(c, lx + 1, hip - 2, legW - 2, 9 - up, look.skin); }
      else box(c, lx, hip - 3, legW, 10 - up, look.pants);
      vol(c, lx - (side ? 0 : 1), 53 - up, legW + 1, 5, look.shoes, 4);
    }

    // arms sit behind the body, hands in front of it
    const bw = 18 + wide * 2, bx = cx - bw / 2;
    const sleeve = outfit === 'vest' ? look.shirt ?? '#ffffff' : outfit === 'dress' || outfit === 'tee' || outfit === 'aloha' ? look.top : look.top;
    const bare = outfit === 'dress' || outfit === 'tee' || outfit === 'aloha';
    const arm = (side: number, dy: number) => {
      const ax = side ? bx + bw - 3 : bx - 3;
      vol(c, ax, ty + 1 + dy, 6, bare ? 7 : 12, sleeve, 4);
      if (bare) box(c, ax + 1, ty + 7 + dy, 4, 6, look.skin);
      vol(c, ax, ty + 11 + dy, 6, 5, look.skin, 2.5);
    };
    arm(0, swing); arm(1, -swing);

    // body
    vol(c, bx, ty, bw, 18, look.top, 6);
    r(c, bx + 2, ty + 15, bw - 4, 2, ramp(look.top)[3]);
    if (!back) paintFront(c, look, ex, outfit, cx, ty, bx, bw);
    else {
      r(c, cx, ty + 3, 1, 13, ramp(look.top)[3]);
      if (outfit === 'vest') r(c, bx + 3, ty + 11, bw - 6, 1, ramp(look.top)[1]);
    }
    if (outfit === 'dress') { vol(c, bx - 1, ty + 11, bw + 2, 8, look.top, 5); if (!back) vol(c, cx - 5, ty + 10, 10, 7, '#fff4f8', 5); }
    if (outfit === 'coat') {
      const s = ramp(look.top);
      vol(c, bx - 1, ty + 12, bw + 2, 9, look.top, 8);
      if (!back) { r(c, cx - 1, ty + 12, 2, 9, s[4]); r(c, bx + 2, ty + 14, 4, 1, s[3]); r(c, bx + bw - 6, ty + 14, 4, 1, s[3]); }
    }

    paintHead(c, look, ex, cx, hy, turn, back);
    paintHeld(c, ex, cx, ty, bx, bw, swing, back);
  }, INK, INK);
}

function paintFront(c: Ctx, look: Look, ex: Set<string>, outfit: string, cx: number, ty: number, bx: number, bw: number): void {
  const s = ramp(look.top), shirt = look.shirt ?? '#ffffff', sh = ramp(shirt);
  if (outfit === 'jacket' || outfit === 'coat') {
    for (let i = 0; i < 11; i++) { const w = Math.max(1, 5 - Math.floor(i / 2)); r(c, cx - w + 1, ty + i, w * 2, 1, i < 2 ? sh[1] : shirt); r(c, cx - w - 1, ty + i, 2, 1, s[1]); r(c, cx + w + 1, ty + i, 2, 1, s[3]); }
    r(c, cx, ty + 12, 1, 1, '#ffd23e'); r(c, cx, ty + 15, 1, 1, s[4]);
    r(c, bx + bw - 6, ty + 6, 3, 1, sh[1]);
  } else if (outfit === 'vest') {
    for (let i = 0; i < 9; i++) { const w = Math.max(1, 5 - Math.floor(i / 2)); r(c, cx - w + 1, ty + i, w * 2, 1, shirt); }
    r(c, bx, ty + 1, 2, 9, sh[1]); r(c, bx + bw - 2, ty + 1, 2, 9, sh[3]);
    for (const y of [10, 13]) r(c, cx, ty + y, 1, 1, '#ffd23e');
  } else if (outfit === 'cardigan') {
    r(c, cx - 2, ty, 5, 17, shirt); r(c, cx - 3, ty, 1, 17, s[4]); r(c, cx + 3, ty, 1, 17, s[4]);
    for (const y of [4, 8, 12]) r(c, cx + 4, ty + y, 1, 1, '#ffe9a8');
    for (let i = 0; i < 5; i++) r(c, cx - 2 + i, ty + 2 + (i === 0 || i === 4 ? -1 : 0), 1, 1, '#e8f4ff');
  } else if (outfit === 'aloha') {
    r(c, cx, ty + 3, 1, 14, s[4]);
    for (const [x, y, k] of [[2, 4, 0], [6, 9, 1], [3, 13, 0], [12, 5, 1], [14, 10, 0], [11, 14, 1]]) {
      const col = k ? '#ffe14a' : '#ff7ac8', X = bx + x, Y = ty + y;
      r(c, X, Y - 1, 1, 3, col); r(c, X - 1, Y, 3, 1, col); r(c, X, Y, 1, 1, '#ffffff');
    }
  } else if (outfit === 'hoodie') {
    r(c, cx - 5, ty, 10, 2, s[4]); r(c, cx - 3, ty + 2, 1, 4, '#f0f0f0'); r(c, cx + 2, ty + 2, 1, 5, '#f0f0f0');
    box(c, cx - 5, ty + 10, 10, 5, s[3]); r(c, cx, ty + 2, 1, 8, s[4]);
  }
  if (look.tie) {
    const t = ramp(look.tie);
    r(c, cx - 1, ty + 1, 3, 2, t[3]); r(c, cx - 1, ty + 3, 3, 7, t[2]); r(c, cx - 1, ty + 3, 1, 7, t[1]); r(c, cx, ty + 10, 1, 1, t[3]);
  }
  if (ex.has('pinstripe')) for (let x = bx + 2; x < bx + bw - 1; x += 3) if (Math.abs(x - cx) > 5) r(c, x, ty + 3, 1, 13, s[1]);
  if (ex.has('bowtie')) stamp(c, cx - 3, ty, ['x  x  x', 'xxxxxxx', 'xx x xx'], { x: '#c8202e' });
  if (ex.has('flower')) { r(c, bx + bw - 6, ty + 4, 3, 3, '#ff5a7a'); r(c, bx + bw - 5, ty + 5, 1, 1, '#ffe0e8'); r(c, bx + bw - 6, ty + 7, 1, 2, '#3f9a4a'); }
  if (ex.has('chain')) { for (let i = 0; i < 5; i++) { r(c, cx - 5 + i, ty + 1 + i, 1, 2, '#ffd23e'); r(c, cx + 5 - i, ty + 1 + i, 1, 2, '#e0a020'); } vol(c, cx - 2, ty + 6, 5, 5, '#ffd23e', 2); }
  if (ex.has('lei')) for (let i = 0; i < 7; i++) { const a = Math.PI * (i / 6); disc(c, cx + 0.5 - Math.cos(a) * 7, ty + 1 + Math.sin(a) * 7, 1.6, ['#ff5ad1', '#ffe14a', '#ffffff', '#ff7a3a'][i % 4]); }
}

function paintHead(c: Ctx, look: Look, ex: Set<string>, cx: number, hy: number, turn: number, back: boolean): void {
  const h = ramp(look.hair), sk = ramp(look.skin), hx = cx - 9;
  // hair that shows behind the head
  if (look.hairStyle === 'curls') for (const [x, y, d] of [[-3, 1, 9], [2, -4, 9], [8, -4, 9], [13, 1, 8], [-3, 7, 7], [14, 7, 7]]) vol(c, hx + x, hy + y, d, d, look.hair, 2);
  if (look.hairStyle === 'ponytail') { vol(c, hx - 5, hy + 3, 7, 14, look.hair, 2.5); vol(c, hx - 1, hy - 1, 20, 14, look.hair, 3); }
  if (look.hairStyle === 'wild') for (const [x, y, d] of [[-5, 0, 7], [-3, -5, 8], [4, -8, 8], [10, -6, 8], [15, -1, 7], [-3, 6, 5], [16, 6, 5]]) vol(c, hx + x, hy + y, d, d, look.hair, 3);

  vol(c, hx, hy, 18, 16, look.skin, 3);
  if (!back) {
    const ex0 = cx - 5 + turn, ex1 = cx + 3 + turn, ey = hy + 7;
    r(c, hx - 1, hy + 8, 2, 3, sk[3]); r(c, hx + 17, hy + 8, 2, 3, sk[3]);
    if (ex.has('manic')) for (const x of [ex0 - 1, ex1 - 1]) { vol(c, x, ey - 1, 5, 6, '#ffffff', 3); r(c, x + 2, ey + 1, 2, 2, '#c8202e'); }
    else if (!ex.has('shades')) for (const x of [ex0, ex1]) { r(c, x - 1, ey - 1, 5, 6, '#ffffff'); r(c, x, ey - 2, 3, 1, '#ffffff'); r(c, x + 1, ey, 3, 4, EYE); r(c, x + 1, ey, 1, 2, '#ffffff'); }
    if (ex.has('bags')) for (const x of [ex0, ex1]) r(c, x, ey + 4, 3, 1, '#a07898');
    r(c, ex0 - 1, ey - 3, 5, 1, h[4]); r(c, ex1 - 1, ey - 3, 5, 1, h[4]);
    r(c, cx + turn, hy + 10, 2, 2, sk[3]);
    if (ex.has('rednose')) { vol(c, cx + turn - 1, hy + 9, 4, 4, '#f0584a', 2); r(c, ex0 - 1, hy + 11, 2, 1, '#f08878'); r(c, ex1 + 2, hy + 11, 2, 1, '#f08878'); }
    if (ex.has('stubble')) { for (let i = 0; i < 6; i++) r(c, cx - 5 + i * 2, hy + 13 + (i % 2), 1, 1, sk[3]); }
    if (ex.has('manic')) { r(c, cx - 3, hy + 13, 8, 2, EYE); for (let i = 0; i < 4; i++) r(c, cx - 3 + i * 2, hy + 13, 1, 1, '#ffffff'); }
    else if (ex.has('moustache')) { r(c, cx - 3, hy + 12, 9, 2, h[4]); r(c, cx - 4, hy + 13, 2, 1, h[4]); r(c, cx + 5, hy + 13, 2, 1, h[4]); }
    else r(c, cx - 1 + turn, hy + 13, 4, 1, mix(look.skin, '#7a1030', 0.6));
    if (ex.has('shades')) { r(c, hx + 1, ey, 17, 1, '#08060e'); r(c, ex0 - 2, ey, 6, 4, '#08060e'); r(c, ex1 - 1, ey, 6, 4, '#08060e'); r(c, ex0 - 1, ey + 1, 2, 1, '#7ab4ff'); r(c, ex1, ey + 1, 2, 1, '#7ab4ff'); }
    if (ex.has('glasses')) for (const x of [ex0 - 2, ex1 - 2]) { r(c, x, ey - 1, 7, 1, '#e8e0f8'); r(c, x, ey + 4, 7, 1, '#b8a8d0'); r(c, x, ey, 1, 4, '#e8e0f8'); r(c, x + 6, ey, 1, 4, '#b8a8d0'); }
    if (ex.has('goggles')) for (const x of [ex0 - 2, ex1 - 2]) { vol(c, x, ey - 2, 7, 7, '#2ee6d6', 2.6); r(c, x + 1, ey, 2, 1, '#ffffff'); r(c, x + 3, ey + 1, 2, 2, '#0a5a5a'); }
    if (ex.has('earpiece')) { r(c, hx + 17, hy + 8, 2, 3, '#e8e8f0'); r(c, hx + 18, hy + 11, 1, 5, '#b8b8c8'); }
    if (ex.has('cigar')) { r(c, cx + 5, hy + 13, 6, 2, '#7a4a20'); r(c, cx + 11, hy + 13, 2, 2, '#ff8a2e'); r(c, cx + 13, hy + 10, 1, 2, '#c8c0d8'); r(c, cx + 14, hy + 7, 1, 2, '#a098b8'); }
  }

  // hair on top
  const cap = (deep: number) => {
    for (let y = 0; y < deep; y++) {
      const u = y / 8, half = Math.min(10, 5 + Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)) * 5.4);
      for (let x = Math.ceil(-half); x < half; x++) r(c, cx + x, hy - 2 + y, 1, 1, h[x < -5 && y < 5 ? 1 : x < -1 && y < 2 ? 1 : x > 5 || y > deep - 2 ? 3 : 2]);
    }
  };
  if (back && look.hairStyle !== 'bald') { cap(14); r(c, cx - 7, hy + 11, 14, 1, h[4]); }
  else switch (look.hairStyle) {
    case 'short': cap(6); for (const x of [-7, -3, 2, 6]) r(c, cx + x, hy + 4, 2, 2, h[3]); r(c, hx - 1, hy + 3, 2, 5, h[2]); r(c, hx + 17, hy + 3, 2, 5, h[3]); break;
    case 'slick': cap(5); r(c, hx - 1, hy + 2, 2, 7, h[2]); r(c, hx + 17, hy + 2, 2, 7, h[3]); for (const x of [-5, -1, 3]) line(c, cx + x, hy - 1, cx + x + 2, hy + 2, h[0]); break;
    case 'messy': cap(6); for (const [x, y, w] of [[-10, 3, 3], [-7, -4, 4], [-1, -5, 4], [4, -4, 5], [8, 1, 3], [-6, 4, 3], [0, 4, 4], [5, 4, 2]]) { r(c, cx + x, hy + y, w, 3, h[2]); r(c, cx + x, hy + y, w, 1, h[1]); } break;
    case 'curls': for (const [x, y, d] of [[-1, -2, 7], [5, -3, 7], [11, -2, 7]]) vol(c, hx + x, hy + y, d, d, look.hair, 2); break;
    case 'ponytail': cap(5); r(c, cx - 8, hy + 3, 9, 3, h[2]); r(c, cx - 8, hy + 5, 5, 2, h[3]); r(c, hx - 1, hy + 2, 2, 8, h[2]); r(c, hx + 17, hy + 2, 2, 8, h[3]); r(c, hx - 3, hy + 3, 3, 3, '#ffe14a'); break;
    case 'wild': cap(5); for (const x of [-7, -2, 4]) { r(c, cx + x, hy + 3, 3, 3, h[2]); r(c, cx + x + 1, hy + 6, 1, 1, h[3]); } break;
    case 'bald': r(c, cx - 5, hy + 2, 4, 1, '#ffffff'); r(c, cx - 6, hy + 3, 2, 1, sk[0]); break;
  }

  switch (look.hat) {
    case 'visor': {
      r(c, hx - 1, hy + 2, 20, 3, '#157a38'); r(c, hx - 1, hy + 2, 20, 1, '#3ad868');
      if (!back) { vol(c, hx - 1, hy + 4, 22, 4, '#2ee06a', 3); r(c, hx + 2, hy + 4, 8, 1, '#c8ffd8'); }
      break;
    }
    case 'tophat': vol(c, cx - 8, hy - 13, 16, 16, '#2a2036', 9); r(c, cx - 8, hy - 1, 16, 3, '#d02a3a'); r(c, cx - 8, hy - 1, 16, 1, '#ff6a6a'); r(c, cx - 6, hy - 11, 2, 9, '#5a4a70'); vol(c, cx - 13, hy + 2, 26, 3, '#2a2036', 5); break;
    case 'partyhat':
      for (let y = 0; y < 13; y++) { const w = 1 + Math.floor(y * 0.55); r(c, cx + 1 - w, hy - 12 + y, w * 2, 1, Math.floor((y + 1) / 3) % 2 ? '#ff5ad1' : '#5af0ff'); r(c, cx + 1 + w - 1, hy - 12 + y, 1, 1, '#7a2a9a'); }
      disc(c, cx + 1, hy - 13, 2.2, '#ffe14a'); break;
    case 'stetson': vol(c, cx - 8, hy - 9, 16, 12, '#f8f0e0', 5); r(c, cx - 2, hy - 9, 4, 2, '#c8b8a8'); r(c, cx - 8, hy - 1, 16, 2, '#e0a020'); vol(c, cx - 15, hy + 1, 30, 4, '#f8f0e0', 3); r(c, cx - 12, hy + 4, 24, 1, '#a89888'); break;
  }
}

function paintHeld(c: Ctx, ex: Set<string>, cx: number, ty: number, bx: number, bw: number, swing: number, back: boolean): void {
  const rx = bx + bw, hy = ty + 11 - swing, lx = bx - 4, ly = ty + 11 + swing;
  if (ex.has('walker')) {
    const p = '#d8d8e4', d = '#8a8aa0';
    for (const x of [cx - 15, cx + 13]) { r(c, x, ty + 10, 2, 17, p); r(c, x + 1, ty + 10, 1, 17, d); vol(c, x - 1, ty + 25, 4, 4, '#8adf4a', 2); }
    r(c, cx - 15, ty + 10, 30, 2, p); r(c, cx - 13, ty + 18, 26, 1, d);
    vol(c, cx - 5, ty + 12, 11, 8, '#e8a02a', 7); r(c, cx - 4, ty + 12, 9, 2, '#fff0a0'); for (const x of [-3, 0, 3]) r(c, cx + x, ty + 11, 2, 2, '#ffd23e');
  }
  if (back) return;
  if (ex.has('bottle')) { box(c, rx + 1, hy - 3, 5, 9, '#2f9a4a'); r(c, rx + 2, hy - 8, 3, 5, '#2f9a4a'); r(c, rx + 2, hy - 9, 3, 1, '#ffd23e'); r(c, rx + 1, hy, 5, 3, '#fff0d0'); r(c, rx + 2, hy - 7, 1, 7, '#8af0a0'); }
  if (ex.has('champagne')) { box(c, rx + 1, hy - 3, 6, 10, '#1a5a34'); r(c, rx + 2, hy - 9, 4, 6, '#ffd23e'); r(c, rx + 2, hy - 9, 1, 6, '#fff4b0'); r(c, rx + 1, hy + 1, 6, 3, '#fff0d0'); r(c, rx + 3, hy - 12, 1, 2, '#ffffff'); r(c, rx + 5, hy - 13, 1, 1, '#ffffff'); }
  if (ex.has('cards')) for (let i = 0; i < 3; i++) { const x = rx - 1 + i * 3, y = hy - 6 + Math.abs(i - 1); box(c, x, y, 5, 8, '#fff8ea'); r(c, x + 1, y + 2, 2, 2, i % 2 ? EYE : '#d8202e'); }
  if (ex.has('tray')) { vol(c, rx - 3, hy - 4, 14, 4, '#d8d8e8', 3); r(c, rx - 1, hy - 10, 3, 6, '#ff8ad8'); r(c, rx - 1, hy - 10, 3, 1, '#ffffff'); r(c, rx + 4, hy - 9, 3, 5, '#5af0ff'); r(c, rx + 4, hy - 9, 3, 1, '#ffffff'); r(c, rx + 6, hy - 12, 1, 4, '#ffe14a'); }
  if (ex.has('baton')) { r(c, rx + 1, hy - 9, 3, 15, '#2a2438'); r(c, rx + 1, hy - 9, 1, 15, '#6a6080'); r(c, rx, hy + 2, 5, 1, '#8a80a0'); }
  if (ex.has('clipboard')) { box(c, lx - 1, ly - 5, 9, 11, '#c8803a'); r(c, lx, ly - 3, 7, 8, '#ffffff'); for (const y of [-1, 1, 3]) r(c, lx + 1, ly + y, 5, 1, '#8ab4d8'); r(c, lx + 2, ly - 6, 3, 2, '#d8d8e8'); vol(c, rx - 1, hy - 5, 8, 6, '#ff4a6a', 2.5); r(c, rx + 3, hy - 5, 4, 6, '#fff8ea'); }
}

