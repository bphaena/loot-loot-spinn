// The paintbox: small helpers every picture in src/assets is painted with.
// The art is pixel art at 32 pixels to a floor tile.

export type Ctx = CanvasRenderingContext2D;
export type Painter = (c: Ctx) => void;

type RGB = [number, number, number];

export const hexOf = (n: number) => '#' + n.toString(16).padStart(6, '0');
function rgb(h: string): RGB {
  const s = h.length === 4 ? h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.slice(1);
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Blend two colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const ramps = new Map<string, string[]>();
/** Five shades of one colour. Light leans warm and shadow leans purple, so everything looks lit by the same neon. */
export function ramp(base: string): string[] {
  const known = ramps.get(base);
  if (known) return known;
  return [mix(base, '#fff4d8', 0.55), mix(base, '#fff0d0', 0.24), base, mix(base, '#1c0a3a', 0.27), mix(base, '#14062c', 0.56)];
}
/** Skin shades towards rose instead of purple, or faces look grey. */
export function skinTone(base: string): void { ramps.set(base, [mix(base, '#fff4e0', 0.5), mix(base, '#fff0d8', 0.22), base, mix(base, '#8a2a3a', 0.26), mix(base, '#5a1a3a', 0.45)]); }
const shades = (base: string) => { let r = ramps.get(base); if (!r) ramps.set(base, (r = ramp(base))); return r; };

export function r(c: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = color; c.fillRect(x, y, w, h);
}

/** A solid, shaded lump. round 2 = ball, 4 = soft box, 10 = nearly square. Lit from the top left. */
export function vol(c: Ctx, x: number, y: number, w: number, h: number, base: string, round = 4): void {
  const s = shades(base);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const u = ((px + 0.5) / w) * 2 - 1, v = ((py + 0.5) / h) * 2 - 1;
    if (Math.abs(u) ** round + Math.abs(v) ** round > 1) continue;
    const l = -0.6 * u - 0.75 * v;
    r(c, x + px, y + py, 1, 1, s[l > 0.95 ? 0 : l > 0.4 ? 1 : l > -0.4 ? 2 : l > -0.9 ? 3 : 4]);
  }
}
/** A box with a lit top edge and a dark bottom and right edge. */
export function box(c: Ctx, x: number, y: number, w: number, h: number, base: string): void {
  const s = shades(base);
  r(c, x, y, w, h, s[2]); r(c, x, y + h - 1, w, 1, s[4]); r(c, x + w - 1, y, 1, h, s[3]); r(c, x, y, 1, h, s[1]); r(c, x, y, w, 1, s[1]);
}
/** Flat round shape. */
export function disc(c: Ctx, cx: number, cy: number, rad: number, color: string): void {
  for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
    if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) r(c, x, y, 1, 1, color);
}
export function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, thick = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) r(c, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), thick, thick, color);
}
/** Paint from text: each letter is one pixel, looked up in the palette. Spaces are see-through. */
export function stamp(c: Ctx, x: number, y: number, rows: string[], pal: Record<string, string>): void {
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) r(c, x + i, y + j, 1, 1, pal[ch]); }));
}

export function sheet(w: number, h: number): Ctx {
  const a = document.createElement('canvas'); a.width = w; a.height = h;
  return a.getContext('2d', { willReadFrequently: true })!;
}

/** Paint something, then wrap it in a 1-pixel outline: a very dark version of whatever colour it touches. */
export function outlined(w: number, h: number, paint: Painter, fixed?: string): Painter {
  return (c) => {
    const ac = sheet(w, h);
    paint(ac);
    const src = ac.getImageData(0, 0, w, h), out = ac.createImageData(w, h), d = src.data, o = out.data;
    const f = fixed ? rgb(fixed) : null;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 127) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = 255; continue; }
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = (ny * w + nx) * 4;
        if (d[k + 3] <= 127) continue;
        o[i] = f ? f[0] : 12 + d[k] * 0.12; o[i + 1] = f ? f[1] : 6 + d[k + 1] * 0.08; o[i + 2] = f ? f[2] : 20 + d[k + 2] * 0.14; o[i + 3] = 255;
        break;
      }
    }
    ac.putImageData(out, 0, 0);
    c.drawImage(ac.canvas, 0, 0);
  };
}

/** Paint a picture pixel by pixel from a rule. */
export function perPixel(w: number, h: number, rule: (x: number, y: number) => string): Painter {
  return (c) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) r(c, x, y, 1, 1, rule(x, y)); };
}
/** The same "random" number (0 to 1) every time for the same spot. */
export function hash(x: number, y: number, k = 0): number {
  let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** Soft cloudy noise (0 to 1) that repeats every `period` cells, so tiles join up. */
export function cloud(x: number, y: number, cell: number, period: number, k = 0): number {
  const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
  const p = (a: number, b: number) => hash(((a % period) + period) % period, ((b % period) + period) % period, k);
  const s = (t: number) => t * t * (3 - 2 * t), sx = s(fx), sy = s(fy);
  const top = p(x0, y0) + (p(x0 + 1, y0) - p(x0, y0)) * sx, bot = p(x0, y0 + 1) + (p(x0 + 1, y0 + 1) - p(x0, y0 + 1)) * sx;
  return top + (bot - top) * sy;
}

// 5x7 pixel letters for signs
const G: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', G: '01111100001000010011100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001010100010000100001000101010001',
  M: '10001110111010110101100011000110001',
  J: '00111000100001000010000101001001100', '7': '11111000010001000100010000100001000', '$': '00100011111010001110001011111000100', '!': '00100001000010000100001000000000100',
};
export function sign(c: Ctx, text: string, x: number, y: number, color: string, scale = 1): void {
  [...text].forEach((ch, i) => { const g = G[ch]; if (g) for (let k = 0; k < g.length; k++) if (g[k] === '1') r(c, x + (i * 6 + (k % 5)) * scale, y + Math.floor(k / 5) * scale, scale, scale, color); });
}
export const signWidth = (text: string, scale = 1) => (text.length * 6 - 1) * scale;

const SUITS: Record<string, string[]> = {
  heart: [' xx xx ', 'xxxxxxx', 'xxxxxxx', ' xxxxx ', '  xxx  ', '   x   '],
  diamond: ['   x   ', '  xxx  ', ' xxxxx ', ' xxxxx ', '  xxx  ', '   x   '],
  spade: ['   x   ', '  xxx  ', ' xxxxx ', 'xxxxxxx', ' x x x ', '  xxx  '],
  club: ['  xxx  ', '  xxx  ', 'xxxxxxx', 'xxxxxxx', ' x x x ', '  xxx  '],
};
export const suit = (c: Ctx, which: string, x: number, y: number, color: string) => stamp(c, x, y, SUITS[which], { x: color });
