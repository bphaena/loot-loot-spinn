// Set dressing: which floors come in their second palette, and the one big painted centrepiece each theme has.
// All of it is flat paint on the floor or colour. None of it changes where you can walk or what hits you.

import type { Lamp } from './floorPaint';
import { TILE } from '../data/balance';
import type { World } from '../sim/types';

type C = CanvasRenderingContext2D;

/** Themes that have a second set of colours. The name of each is the theme's name plus a 2. */
const SECOND = ['casino', 'spa', 'magic', 'vault'];
/** The colours this floor wears: half the time a theme with a second palette puts it on. Same run, same colours. */
export function paletteOf(w: World): string {
  const t = w.floor.def.theme, n = Math.imul((w.seed ^ (w.floorIndex * 7919 + 31)) >>> 0, 2654435761) >>> 0;
  return SECOND.includes(t) && n >>> 31 ? `${t}2` : t;
}

/** Furniture that gives off a little light. */
export const GLOWS: Record<string, number> = { lantern: 0xffd890, fishtank: 0x6ad0ff, mirrorball: 0xff9ae0 };

// ------------------------------------------------------------------ the centrepieces, each painted in a box w by h, in art pixels of size q
const disc = (c: C, x: number, y: number, r: number, ink: string) => { c.fillStyle = ink; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const words = (c: C, s: string, x: number, y: number, size: number, ink: string) => { c.font = `${size}px Anton, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(s, x, y); };
type Piece = (c: C, w: number, h: number, q: number) => void;
const PIECES: Record<string, Piece> = {
  // a roulette wheel you could park a car on
  casino: (c, w, h, q) => {
    const x = w / 2, y = h / 2, R = h / 2 - q;
    disc(c, x, y, R, '#d8a838'); disc(c, x, y, R - 3 * q, '#5a2c12');
    for (let i = 0; i < 24; i++) { c.fillStyle = i === 0 ? '#1f9a52' : i % 2 ? '#b01c30' : '#1c1422'; c.beginPath(); c.arc(x, y, R - 6 * q, (i / 24) * 6.2832, ((i + 1) / 24) * 6.2832); c.arc(x, y, R * 0.62, ((i + 1) / 24) * 6.2832, (i / 24) * 6.2832, true); c.fill(); }
    for (let i = 0; i < 24; i++) { c.save(); c.translate(x, y); c.rotate(((i + 0.5) / 24) * 6.2832 + Math.PI / 2); words(c, String(i * 7 % 37), 0, -R * 0.76, 8 * q, '#fff2d0'); c.restore(); }
    disc(c, x, y, R * 0.6, '#d8a838'); disc(c, x, y, R * 0.57, '#7a3e1a'); disc(c, x, y, R * 0.2, '#d8a838');
    c.strokeStyle = '#d8a838'; c.lineWidth = 3 * q; for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832 + 0.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * R * 0.45, y + Math.sin(a) * R * 0.45); c.stroke(); disc(c, x + Math.cos(a) * R * 0.45, y + Math.sin(a) * R * 0.45, 3 * q, '#ffe88a'); }
  },
  // the rug with roads on it that every toy shop has
  gift: (c, w, h, q) => {
    c.fillStyle = '#4a9a54'; c.beginPath(); c.roundRect(0, 0, w, h, 6 * q); c.fill();
    c.lineJoin = 'round'; const road = (wide: number, ink: string, dash: number[]) => { c.strokeStyle = ink; c.lineWidth = wide * q; c.setLineDash(dash.map((d) => d * q)); c.beginPath(); c.roundRect(w * 0.13, h * 0.18, w * 0.74, h * 0.64, 14 * q); c.moveTo(w * 0.5, h * 0.18); c.lineTo(w * 0.5, h * 0.82); c.stroke(); c.setLineDash([]); };
    road(15, '#4a5060', []); road(1.2, '#ffe88a', [5, 4]);
    for (const [x, y, k, top] of [[0.24, 0.36, '#e86a5a', '#a83a34'], [0.36, 0.55, '#ffd06a', '#c88a2a'], [0.62, 0.36, '#7ab8f0', '#3a78b8'], [0.74, 0.55, '#ff9ac8', '#c85a90']] as [number, number, string, string][]) { c.fillStyle = k; c.fillRect(x * w, y * h, 15 * q, 12 * q); c.fillStyle = top; c.fillRect(x * w, y * h, 15 * q, 4 * q); c.fillStyle = '#fff2d0'; c.fillRect(x * w + 6 * q, y * h + 7 * q, 3 * q, 5 * q); }
    disc(c, w * 0.27, h * 0.67, 7 * q, '#5ab8e8'); for (const [x, y] of [[0.42, 0.34], [0.66, 0.66], [0.8, 0.36]]) disc(c, x * w, y * h, 4 * q, '#2f7a3c');
    for (const [x, y, k] of [[0.3, 0.18, '#ff3b4b'], [0.7, 0.82, '#ffe14a']] as [number, number, string][]) { c.fillStyle = k; c.fillRect(x * w, y * h - 6 * q, 9 * q, 5 * q); }
  },
  // raked sand
  spa: (c, w, h, q) => {
    c.fillStyle = '#7a6a54'; c.beginPath(); c.roundRect(0, 0, w, h, 5 * q); c.fill(); c.beginPath(); c.roundRect(3 * q, 3 * q, w - 6 * q, h - 6 * q, 4 * q); c.fillStyle = '#e0d0a8'; c.fill();
    c.save(); c.clip(); c.strokeStyle = '#c4b288'; c.lineWidth = q;
    for (let y = 6 * q; y < h; y += 5 * q) { c.beginPath(); for (let x = 0; x <= w; x += 4 * q) c.lineTo(x, y + Math.sin(x / (22 * q)) * 2.5 * q); c.stroke(); }
    for (const [x, y, s] of [[0.28, 0.4, 1], [0.68, 0.62, 1.25]]) { disc(c, x * w, y * h, 34 * q * s, '#e0d0a8'); for (let k = 1; k < 6; k++) { c.beginPath(); c.arc(x * w, y * h, (8 + k * 5) * q * s, 0, 7); c.stroke(); } disc(c, x * w, y * h, 9 * q * s, '#7aa85a'); disc(c, x * w - 2 * q, y * h - 2 * q, 5 * q * s, '#96c070'); }
    c.restore();
  },
  // the floor that lights up
  drag: (c, w, h, q) => {
    c.fillStyle = '#ffd23e'; c.beginPath(); c.roundRect(0, 0, w, h, 4 * q); c.fill(); c.fillStyle = '#1a0a24'; c.fillRect(3 * q, 3 * q, w - 6 * q, h - 6 * q);
    const n = 10, m = Math.max(1, Math.round((h / w) * n)), a = (w - 8 * q) / n, b = (h - 8 * q) / m, inks = ['#e0309a', '#3a9ae0', '#8a4ae0', '#e0a02a', '#2ab88a'];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = 4 * q + i * a, y = 4 * q + j * b, g = c.createRadialGradient(x + a / 2, y + b / 2, 0, x + a / 2, y + b / 2, a * 0.75), k = inks[(i + j * 2) % 5]; g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, k); g.addColorStop(1, k); c.globalAlpha = (i + j) % 2 ? 0.85 : 0.5; c.fillStyle = g; c.fillRect(x + q, y + q, a - 2 * q, b - 2 * q); } c.globalAlpha = 1;
  },
  // a royal flush, in marble
  highlimit: (c, w, h, q) => {
    ['10', 'J', 'Q', 'K', 'A'].forEach((s, i) => {
      const cw = w * 0.24, ch = h * 0.74, k = i - 2; c.save(); c.translate(w / 2 + k * w * 0.165, h * 0.52 + k * k * 4 * q); c.rotate(k * 0.13);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(-cw / 2 + 2 * q, -ch / 2 + 3 * q, cw, ch, 5 * q); c.fill(); c.fillStyle = '#c9a23a'; c.beginPath(); c.roundRect(-cw / 2, -ch / 2, cw, ch, 5 * q); c.fill(); c.fillStyle = '#efe6d0'; c.beginPath(); c.roundRect(-cw / 2 + 1.5 * q, -ch / 2 + 1.5 * q, cw - 3 * q, ch - 3 * q, 4 * q); c.fill();
      words(c, s, -cw * 0.27, -ch * 0.35, 13 * q, '#a81c30'); const m = cw * 0.24, y = ch * 0.08; c.beginPath(); c.moveTo(0, y + m * 1.2); c.bezierCurveTo(-m * 2, y - m * 0.2, -m, y - m * 1.5, 0, y - m * 0.5); c.bezierCurveTo(m, y - m * 1.5, m * 2, y - m * 0.2, 0, y + m * 1.2); c.fill(); c.restore();
    });
  },
  // an eye test, for people who owe money
  clinic: (c, w, h, q) => {
    c.fillStyle = '#4ab8a0'; c.beginPath(); c.roundRect(0, 0, w, h, 5 * q); c.fill(); c.fillStyle = '#f6fbfa'; c.beginPath(); c.roundRect(3 * q, 3 * q, w - 6 * q, h - 6 * q, 3 * q); c.fill();
    const rows: [string, number][] = [['Y', 0.27], ['O U', 0.2], ['O W E', 0.15], ['U S   A   L O T', 0.1]]; let y = h * 0.07;
    for (const [s, k] of rows) { y += (h * k) / 2 + h * 0.015; words(c, s, w / 2, y, h * k, '#3a4450'); y += (h * k) / 2 + h * 0.015; }
    c.fillStyle = '#ff6a7a'; c.fillRect(w * 0.12, h * 0.84, w * 0.34, 2 * q); c.fillStyle = '#35b878'; c.fillRect(w * 0.54, h * 0.84, w * 0.34, 2 * q);
  },
  // a star with the moon going round it
  magic: (c, w, h, q) => {
    const x = w / 2, y = h / 2, R = h / 2 - q; disc(c, x, y, R, '#ffd23e'); disc(c, x, y, R - 2 * q, '#2a1a70'); disc(c, x, y, R - 13 * q, '#ffd23e'); disc(c, x, y, R - 14 * q, '#3a2694');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, mx = x + Math.cos(a) * (R - 7.5 * q), my = y + Math.sin(a) * (R - 7.5 * q), g = Math.cos(a); disc(c, mx, my, 4 * q, '#f4ecd0'); if (Math.abs(g) < 0.95) disc(c, mx + g * 5 * q + 1.5 * q, my, 4 * q, '#2a1a70'); }
    const star = (r1: number, r2: number, n: number, ink: string) => { c.fillStyle = ink; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.2832 - Math.PI / 2, d = i % 2 ? r2 : r1; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); };
    star(R * 0.72, R * 0.3, 8, '#8a6af0'); star(R * 0.56, R * 0.22, 5, '#ffd23e'); disc(c, x, y, R * 0.12, '#2a1a70');
  },
  // the house prints its own
  vault: (c, w, h, q) => {
    c.fillStyle = '#3a6a4a'; c.beginPath(); c.roundRect(0, 0, w, h, 3 * q); c.fill(); c.fillStyle = '#b8d8a8'; c.fillRect(3 * q, 3 * q, w - 6 * q, h - 6 * q); c.strokeStyle = '#3a6a4a'; c.lineWidth = q; c.strokeRect(8 * q, 8 * q, w - 16 * q, h - 16 * q); c.strokeRect(10 * q, 10 * q, w - 20 * q, h - 20 * q);
    const x = w / 2, y = h * 0.52; c.fillStyle = '#8ab87e'; c.beginPath(); c.ellipse(x, y, h * 0.25, h * 0.33, 0, 0, 7); c.fill(); c.stroke();
const ink = '#2a4a34'; c.fillStyle = ink; c.fillRect(x - h * 0.15, y + h * 0.1, h * 0.3, h * 0.18); disc(c, x, y, h * 0.13, ink); disc(c, x, y, h * 0.115, '#eef6dc');
    c.fillStyle = ink; c.fillRect(x - h * 0.12, y - h * 0.25, h * 0.24, h * 0.14); c.fillRect(x - h * 0.2, y - h * 0.12, h * 0.4, h * 0.035); c.fillRect(x - h * 0.06, y - h * 0.04, h * 0.03, h * 0.04); c.fillRect(x + h * 0.03, y - h * 0.04, h * 0.03, h * 0.04); c.fillRect(x - h * 0.04, y + h * 0.05, h * 0.18, h * 0.025);
    for (const k of [0.17, 0.83]) { words(c, '1,000,000', w * k, h * 0.26, h * 0.1, '#2a4a34'); words(c, 'MINE', w * k, h * 0.58, h * 0.17, '#2a4a34'); }
  },
  // a picnic indoors
  rest: (c, w, h, q) => {
    c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 3 * q); c.clip(); c.fillStyle = '#f6ead8'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(208,48,44,.5)'; const s = 11 * q; for (let x = 0; x < w; x += s * 2) c.fillRect(x, 0, s, h); for (let y = 0; y < h; y += s * 2) c.fillRect(0, y, w, s); c.restore();
  },
};

/** Mostly white ones are let sink into the floor, so pale shots still show up on them. */
const PALE = ['spa', 'highlimit', 'clinic', 'vault', 'rest'];

/** Paint this floor's centrepieces wherever a big enough bit of open floor turns up. Bigger floors get more of them. */
export function paintSets(w: World, c: C, B: number, open: (x: number, y: number, a: number, b: number) => boolean, used: [number, number][], lamps: Lamp[]): void {
  const f = w.floor, paint = PIECES[f.def.theme], q = B / 16;
  if (!paint) return;
  let s = (w.seed ^ (w.floorIndex * 104729 + 17)) >>> 0 || 1;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const most = Math.max(1, Math.round((f.w * f.h) / 2600)), done: [number, number][] = [];
  for (const [a, b] of [[11, 8], [10, 7], [9, 6], [8, 5]]) for (let k = 0; k < 900 && done.length < most; k++) {
    const x = 1 + Math.floor(rnd() * (f.w - a - 2)), y = 2 + Math.floor(rnd() * (f.h - b - 3));
    if (!open(x, y, a, b) || (f.def.theme !== 'drag' && f.spots.some((o) => o.x / TILE > x - 3 && o.x / TILE < x + a + 3 && o.y / TILE > y - 3 && o.y / TILE < y + b + 3)) || done.some(([u, v]) => Math.hypot(u - x, v - y) < 26)) continue;
    done.push([x, y]); used.push([x, y]);
    c.save(); c.globalAlpha = PALE.includes(f.def.theme) ? 0.76 : 1; c.translate((x + 0.3) * B, (y + 0.3) * B); paint(c, (a - 0.6) * B, (b - 0.6) * B, q);
    c.restore();
    if (f.def.theme === 'drag') [0xff5ad1, 0x5ab4ff, 0xffd23e].forEach((ink, i) => lamps.push({ x: (x + a * (0.2 + i * 0.3)) * TILE, y: (y + b / 2) * TILE, r: 190, color: ink, wobble: i * 2 }));
  }
}
