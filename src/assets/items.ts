// Guns, chips, shots, pickups and the little effect pictures.

import { INK, box, disc, line, mix, outlined, r, ramp, sheet, suit, vol, type Ctx, type Painter } from './paint';

// ------------------------------------------------------------------ guns

export const GUN_W = 40, GUN_H = 26;

interface GunPaint { main: string; metal: string; grip: string; accent: string; finish?: 'shine' | 'prism' | 'void' | 'chips' }
// every rarity has its own finish, so a good gun looks like a good gun (keys are the ids in src/data/rarities.ts)
const FINISH: Record<string, GunPaint> = {
  grey: { main: '#a4a4b4', metal: '#5c5a70', grip: '#6a4a34', accent: '#d8d8e4' },
  blue: { main: '#3e84ff', metal: '#4a5478', grip: '#24305e', accent: '#a8d4ff' },
  orange: { main: '#ff8a1e', metal: '#5a4a50', grip: '#5a2c18', accent: '#ffe08a' },
  red: { main: '#f0283a', metal: '#54405a', grip: '#2e1a2a', accent: '#ffb0a0' },
  gold: { main: '#ffc21e', metal: '#a86a18', grip: '#6a1626', accent: '#fff6b0', finish: 'shine' },
  heavenly: { main: '#fff6e6', metal: '#e8b84a', grip: '#e8dcff', accent: '#ffe27a', finish: 'shine' },
  prismatic: { main: '#2ee6d6', metal: '#2a7ac8', grip: '#1c4a7a', accent: '#ffffff', finish: 'prism' },
  darkmatter: { main: '#2c1a48', metal: '#180e2c', grip: '#120a20', accent: '#b06aff', finish: 'void' },
  chippy: { main: '#35d455', metal: '#1d8a3a', grip: '#f4fff4', accent: '#ffffff', finish: 'chips' },
};

export const gun = (base: string, rarity: string): Painter => outlined(GUN_W, GUN_H, (c) => {
  const p = FINISH[rarity] ?? FINISH.grey, { main: m, metal: k, grip: g, accent: a } = p;
  const M = ramp(m), K = ramp(k);
  const grip = (x: number, y: number, h = 9) => { for (let i = 0; i < h; i++) r(c, x - Math.floor(i / 3), y + i, 6, 1, i % 3 === 2 ? ramp(g)[3] : g); r(c, x, y, 1, 3, ramp(g)[1]); };
  const guard = (x: number, y: number) => { r(c, x, y, 6, 1, K[2]); r(c, x + 5, y - 3, 1, 4, K[2]); r(c, x + 2, y - 3, 1, 2, K[4]); };
  switch (base) {
    case 'pistol':
      box(c, 7, 6, 23, 6, m); r(c, 8, 11, 20, 2, K[2]); r(c, 28, 8, 4, 3, K[1]); r(c, 8, 5, 2, 1, a); r(c, 27, 5, 2, 1, a);
      for (const x of [9, 11, 13]) r(c, x, 7, 1, 4, M[4]); r(c, 18, 7, 6, 2, K[4]); r(c, 17, 9, 8, 1, a);
      grip(8, 13, 9); guard(14, 16); break;
    case 'revolver':
      box(c, 16, 6, 20, 5, m); r(c, 16, 12, 16, 2, K[2]); r(c, 33, 4, 2, 2, a); vol(c, 12, 5, 10, 10, k, 5);
      for (const y of [6, 9, 12]) r(c, 13, y, 8, 1, K[4]); box(c, 7, 6, 6, 8, m); r(c, 6, 4, 3, 3, K[1]); r(c, 18, 7, 14, 1, a);
      grip(8, 13, 10); r(c, 8, 13, 3, 3, a); guard(14, 17); break;
    case 'smg':
      box(c, 7, 5, 22, 8, m); r(c, 29, 7, 6, 3, K[1]); r(c, 34, 6, 2, 5, K[2]); r(c, 2, 7, 5, 2, K[2]); r(c, 2, 7, 2, 8, K[2]);
      r(c, 10, 6, 14, 1, a); for (const x of [20, 22, 24, 26]) r(c, x, 9, 1, 3, M[4]); r(c, 11, 3, 8, 2, K[2]);
      grip(10, 13, 8); box(c, 19, 13, 5, 11, k); r(c, 20, 15, 1, 8, a); guard(13, 16); break;
    case 'rifle':
      box(c, 10, 6, 18, 7, m); box(c, 1, 8, 9, 6, g); r(c, 1, 8, 2, 7, K[4]); r(c, 28, 8, 10, 2, K[1]); r(c, 36, 6, 2, 5, K[2]);
      box(c, 24, 10, 8, 4, k); r(c, 13, 2, 9, 3, K[2]); r(c, 21, 2, 2, 3, '#5af0ff'); r(c, 15, 5, 2, 1, K[3]); r(c, 12, 7, 14, 1, a);
      grip(12, 13, 8); for (let i = 0; i < 9; i++) r(c, 19 + Math.floor(i / 3), 13 + i, 5, 1, i % 3 ? K[2] : K[3]); break;
    case 'launcher':
      vol(c, 4, 4, 26, 12, m, 7); vol(c, 28, 2, 8, 16, k, 7); r(c, 34, 5, 2, 10, '#0c0814'); disc(c, 15, 10, 5, '#ffffff'); disc(c, 15, 10, 4, '#e0283a'); disc(c, 15, 10, 2, '#fff4d0');
      r(c, 6, 5, 20, 1, a); r(c, 24, 6, 2, 9, a); grip(10, 16, 8); grip(22, 16, 6); break;
    case 'cards':
      box(c, 7, 7, 14, 7, m); for (let i = 0; i < 4; i++) { box(c, 20 + i * 3, 3 + i, 7, 13, '#fff8ea'); } suit(c, 'spade', 29, 9, '#2a2038'); r(c, 9, 8, 10, 1, a);
      box(c, 6, 5, 16, 3, k); vol(c, 9, 9, 5, 5, a, 2); grip(8, 14, 9); guard(14, 17); break;
    case 'rail':
      box(c, 3, 4, 12, 13, m); r(c, 15, 4, 23, 3, M[1]); r(c, 15, 6, 23, 1, M[3]); r(c, 15, 14, 23, 3, M[2]); r(c, 15, 16, 23, 1, M[4]);
      r(c, 14, 9, 24, 3, '#2ee6d6'); r(c, 14, 10, 24, 1, '#ffffff'); for (const x of [19, 25, 31]) box(c, x, 4, 3, 13, k); r(c, 5, 6, 7, 2, a); vol(c, 5, 9, 7, 6, '#2ee6d6', 2.4);
      grip(7, 17, 8); break;
    default: // shotgun
      r(c, 14, 6, 24, 3, K[1]); r(c, 14, 9, 24, 3, K[2]); r(c, 14, 8, 24, 1, K[4]); r(c, 36, 5, 2, 8, K[3]); box(c, 9, 5, 10, 9, m); r(c, 11, 7, 6, 1, a);
      box(c, 22, 11, 11, 5, g === '#120a20' ? k : g); for (const x of [24, 27, 30]) r(c, x, 12, 1, 3, ramp(g)[3]);
      for (let i = 0; i < 10; i++) r(c, 9 - i, 7 + Math.floor(i * 0.7), 1, 7, i > 7 ? K[4] : g); guard(12, 17); break;
  }
  finish(c, p);
});

function finish(c: Ctx, p: GunPaint): void {
  if (!p.finish) return;
  const img = c.getImageData(0, 0, GUN_W, GUN_H), d = img.data;
  for (let y = 0; y < GUN_H; y++) for (let x = 0; x < GUN_W; x++) {
    const i = (y * GUN_W + x) * 4;
    if (d[i + 3] < 128) continue;
    const lum = (d[i] * 0.4 + d[i + 1] * 0.4 + d[i + 2] * 0.2) / 255;
    const set = (h: string, t: number) => { const n = parseInt(h.slice(1), 16); d[i] += (((n >> 16) & 255) - d[i]) * t; d[i + 1] += (((n >> 8) & 255) - d[i + 1]) * t; d[i + 2] += ((n & 255) - d[i + 2]) * t; };
    if (p.finish === 'shine') { if ((x + y) % 17 < 2) set('#ffffff', 0.6); }
    else if (p.finish === 'prism') { const hue = ['#2ee6d6', '#5ab0ff', '#b07aff', '#ff7ae0', '#5af0ff'][Math.floor((x + y) / 6) % 5]; set(mix('#0a2440', hue, Math.min(1, lum * 1.6 + 0.1)), 0.75); if ((x + y) % 19 === 0) set('#ffffff', 0.8); }
    else if (p.finish === 'void') { const edge = y === 0 || d[i - GUN_W * 4 + 3] < 128; if (edge) set('#c07aff', 1); else if ((x * 7 + y * 13) % 41 === 0) set('#f0d8ff', 1); }
    else if (p.finish === 'chips') {
      // made of poker chips: rows of little green chips with white edge marks
      const row = Math.floor(y / 6), cx = ((x + (row % 2) * 3) % 6) - 2.5, cy = (y % 6) - 2.5, q = Math.hypot(cx, cy);
      const white = q < 1 || q > 3 || (q > 1.9 && Math.abs(Math.abs(cx) - Math.abs(cy)) > 1.9);
      set(white ? mix('#a8d8b4', '#ffffff', Math.min(1, lum + 0.5)) : mix('#0c6a2a', '#4af070', Math.min(1, lum + 0.3)), 1);
    }
  }
  c.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ chips and shots

/** Everything thrown AT you is a sticker: its own colour, then a white edge, then a dark line. It shows up on any floor. */
const danger = (w: number, h: number, paint: Painter): Painter => outlined(w + 4, h + 4, (c) => { const t = sheet(w, h); paint(t); c.drawImage(t.canvas, 2, 2); }, '#ffffff', INK);
export const chip = (color: string): Painter => outlined(20, 20, (c) => {
  const s = ramp(color), spot = color === '#f2f2f2' ? '#5a8aff' : '#ffffff';
  disc(c, 10, 10, 9, s[4]); disc(c, 10, 9.4, 8.6, s[2]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; disc(c, 10 + Math.cos(a) * 7.2, 9.5 + Math.sin(a) * 7.2, 1.7, spot); }
  disc(c, 10, 9.5, 5.4, s[4]); disc(c, 10, 9.5, 4.6, s[1]); r(c, 8, 6, 3, 1, s[0]); r(c, 7, 7, 1, 2, s[0]);
  r(c, 10, 8, 1, 4, s[4]); r(c, 9, 9, 3, 2, s[4]);
});
export const bullet: Painter = outlined(17, 10, (c) => { r(c, 2, 3, 13, 4, '#ffd21a'); r(c, 4, 2, 10, 6, '#ffd21a'); r(c, 8, 3, 6, 3, '#ffffff'); r(c, 2, 4, 3, 2, '#ff7a1a'); });
export const coin: Painter = danger(15, 15, (c) => { disc(c, 7.5, 7.5, 6.5, '#ffb81e'); disc(c, 7.5, 7, 5, '#ffe66a'); r(c, 7, 4, 2, 7, '#b87008'); r(c, 4, 4, 2, 2, '#ffffff'); });
export const dice: Painter = danger(19, 19, (c) => {
  vol(c, 1, 1, 17, 17, '#ff2a3a', 7);
  for (const [x, y] of [[4, 4], [12, 4], [8, 8], [4, 12], [12, 12]]) { r(c, x, y, 3, 3, '#ffffff'); }
});
export const champagne: Painter = danger(13, 13, (c) => { disc(c, 6.5, 6.5, 5.5, '#ffd86a'); disc(c, 6.5, 6.5, 3.6, '#fff6c8'); r(c, 4, 3, 2, 2, '#ffffff'); });
export const card: Painter = danger(15, 19, (c) => { box(c, 1, 1, 13, 17, '#fff8ea'); suit(c, 'heart', 4, 6, '#e8202e'); r(c, 2, 2, 2, 2, '#e8202e'); r(c, 11, 15, 2, 2, '#e8202e'); });
export const cork: Painter = danger(17, 17, (c) => { vol(c, 3, 1, 11, 9, '#e0a868', 4); box(c, 5, 9, 7, 7, '#c88a4a'); r(c, 5, 10, 7, 1, '#8a5a2a'); r(c, 5, 3, 3, 2, '#fff0d0'); });
export const pill: Painter = danger(20, 12, (c) => { vol(c, 1, 1, 18, 10, '#ffffff', 5); for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) if (c.getImageData(1 + x, 1 + y, 1, 1).data[3]) r(c, 1 + x, 1 + y, 1, 1, y < 3 ? '#ffa0c0' : y < 8 ? '#ff3a78' : '#b01a58'); r(c, 4, 3, 5, 1, '#ffffff'); });
export const curse: Painter = danger(23, 23, (c) => {
  disc(c, 11.5, 11.5, 11, '#6a1ab8'); disc(c, 11.5, 11.5, 9, '#a03aff'); disc(c, 11.5, 11.5, 6.5, '#d88aff'); disc(c, 11.5, 11.5, 4, '#ffffff');
  for (let i = 0; i < 3; i++) { const a = i * 2.1; line(c, 11 + Math.cos(a) * 4, 11 + Math.sin(a) * 4, 11 + Math.cos(a + 1) * 9, 11 + Math.sin(a + 1) * 9, '#ffd8ff'); }
});
/** Chips thrown AT you: hot pink, so they never blend into a dark carpet or look like loot. */
export const enemyChip: Painter = danger(20, 20, chip('#ff2a6a'));
export const shell: Painter = chip('#35d455');
export const rail: Painter = (c) => { r(c, 0, 4, 34, 3, '#1ab8c8'); r(c, 4, 2, 28, 7, '#2ee6d6'); r(c, 8, 1, 20, 9, '#7afff0'); r(c, 6, 4, 28, 3, '#ffffff'); };
export const playerCard: Painter = outlined(17, 13, (c) => { box(c, 1, 1, 15, 11, '#f0fbff'); suit(c, 'spade', 5, 4, '#2a4ac8'); }, '#103a6a');
export const reflectOrb: Painter = danger(21, 21, (c) => { disc(c, 10.5, 10.5, 10, '#ff8a1e'); disc(c, 10.5, 10.5, 8, '#ffd23e'); disc(c, 10.5, 10.5, 5, '#ffffff'); });

// ------------------------------------------------------------------ pickups

export const ammoBox: Painter = outlined(26, 22, (c) => {
  box(c, 1, 8, 24, 13, '#5a8a3a'); r(c, 1, 12, 24, 2, '#ffe14a'); r(c, 10, 15, 6, 4, '#2a4a1c'); r(c, 12, 16, 2, 2, '#ffe14a');
  for (let i = 0; i < 5; i++) { r(c, 3 + i * 4, 3, 3, 6, '#ffc21e'); r(c, 3 + i * 4, 3, 1, 6, '#fff2a0'); r(c, 4 + i * 4, 1, 1, 2, '#e06a2e'); r(c, 3 + i * 4, 2, 3, 1, '#e06a2e'); }
});
export const heart: Painter = outlined(23, 21, (c) => {
  const s = ramp('#ff3a5e');
  for (let y = 0; y < 19; y++) for (let x = 0; x < 21; x++) {
    const u = (x + 0.5 - 10.5) / 9, v = (9 - y) / 9, q = u * u + v * v - 1;
    if (q * q * q - u * u * v * v * v <= 0) r(c, x + 1, y + 2, 1, 1, u * -0.6 + v * 0.7 > 0.55 ? s[1] : u * -0.6 + v * 0.7 < -0.35 ? s[3] : s[2]);
  }
  r(c, 5, 5, 4, 2, '#ffffff'); r(c, 4, 7, 2, 2, '#ffffff'); r(c, 10, 8, 3, 8, '#ffffff'); r(c, 8, 10, 7, 3, '#ffffff');
});

// ------------------------------------------------------------------ effects (these are drawn smooth, not blocky)

const radial = (w: number, h: number, stops: [number, string][]): Painter => (c) => {
  c.save(); c.translate(w / 2, h / 2); c.scale(w / 2, h / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
};
export const shadow = radial(32, 14, [[0, 'rgba(60,20,160,0.42)'], [0.85, 'rgba(60,20,160,0.4)'], [1, 'rgba(60,20,160,0)']]);
export const glow = radial(64, 64, [[0, 'rgba(255,255,255,0.85)'], [0.3, 'rgba(255,255,255,0.38)'], [0.65, 'rgba(255,255,255,0.1)'], [1, 'rgba(255,255,255,0)']]);
export const smoke = radial(48, 48, [[0, 'rgba(255,255,255,1)'], [0.86, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
export const ring = radial(128, 128, [[0, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.88, 'rgba(255,255,255,0.9)'], [0.94, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
export const edge = radial(256, 144, [[0, 'rgba(255,255,255,0)'], [0.68, 'rgba(255,255,255,0.02)'], [1, 'rgba(255,255,255,0.8)']]);
export const muzzle: Painter = (c) => {
  for (const [a, len] of [[0, 30], [0.5, 17], [-0.5, 17], [1.1, 9], [-1.1, 9]]) line(c, 2, 14, 2 + Math.cos(a) * len, 14 + Math.sin(a) * len, '#ff9a2e', 4);
  for (const [a, len] of [[0, 24], [0.45, 12], [-0.45, 12]]) line(c, 2, 14, 2 + Math.cos(a) * len, 14 + Math.sin(a) * len, '#ffe87a', 3);
  disc(c, 6, 15, 5, '#ffffff'); line(c, 4, 15, 18, 15, '#ffffff', 2);
};
export const spark: Painter = (c) => { r(c, 6, 0, 1, 13, '#ffffff'); r(c, 0, 6, 13, 1, '#ffffff'); r(c, 5, 3, 3, 7, '#ffffff'); r(c, 3, 5, 7, 3, '#ffffff'); };
export const pixel: Painter = (c) => r(c, 0, 0, 2, 2, '#ffffff');

/** The mouse pointer in a fight: a neon crosshair. */
export function crosshairUrl(): string {
  const c = sheet(33, 33);
  for (const [w, col] of [[5, '#1e0a5a'], [3, '#ffffff']] as [number, string][]) {
    const o = (w - 1) / 2, e = w === 5 ? 1 : 0;
    for (const [x, y, dx, dy] of [[16, 3, 0, 1], [16, 22, 0, 1], [3, 16, 1, 0], [22, 16, 1, 0]]) r(c, x - (dx ? e : o), y - (dy ? e : o), dx ? 8 + e * 2 : w, dy ? 8 + e * 2 : w, col);
  }
  disc(c, 16.5, 16.5, 2.4, '#1e0a5a'); r(c, 15, 15, 3, 3, '#ff3045');
  return c.canvas.toDataURL();
}
