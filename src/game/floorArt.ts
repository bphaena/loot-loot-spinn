// Paints one whole floor of the building into a single picture: carpets, walls, trims, shadows and light.
// This only decides how a floor LOOKS. Where the walls and furniture are comes from src/sim/map.ts.

import type Phaser from 'phaser';
import { assetImage } from '../assets/loader';
import { hash } from '../assets/paint';
import { CARPET_COUNT } from '../assets/manifest';
import { TILE } from '../data/balance';
import { THEMES } from '../data/floors';
import { T_BATH, T_BOSS, T_FLOOR, T_TABLE, T_WALL, T_WRAP, type Floor } from '../sim/types';

/** Art pixels per floor tile. */
export const ART = 32;

export interface Lamp { x: number; y: number; r: number; color: string; power: number } // in art pixels
export interface Stand { key: string; x: number; y: number } // furniture that stands up from the floor, in world pixels (bottom middle)
export interface FloorArt { canvas: HTMLCanvasElement; stands: Stand[]; signs: { x: number; y: number; color: number }[] }

const NEONS: [string, number][] = [['deco_neon_0', 0xff5ad1], ['deco_neon_1', 0xffd23e], ['deco_neon_2', 0x5af0ff], ['deco_neon_3', 0x9a7aff]];

export function paintFloor(scene: Phaser.Scene, f: Floor): FloorArt {
  const theme = THEMES[f.def.theme], look = f.index % CARPET_COUNT;
  const key = (k: string) => k.replace('*', String(look));
  const canvas = document.createElement('canvas');
  canvas.width = f.w * ART; canvas.height = f.h * ART;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= f.w || y >= f.h ? T_WALL : f.tiles[y * f.w + x]);
  const wall = (x: number, y: number) => at(x, y) === T_WALL;
  const inBoss = (x: number, y: number) => !!f.bossRoom && x >= f.bossRoom.tx - 1 && x <= f.bossRoom.tx + f.bossRoom.tw && y >= f.bossRoom.ty - 1 && y <= f.bossRoom.ty + f.bossRoom.th;
  const inBath = (x: number, y: number) => f.bathrooms.some((b) => x >= b.tx && x < b.tx + b.tw && y >= b.ty && y < b.ty + b.th);
  const put = (k: string, tx: number, ty: number) => {
    const img = assetImage(scene, k) as HTMLCanvasElement, nx = Math.max(1, Math.floor(img.width / ART)), ny = Math.max(1, Math.floor(img.height / ART));
    c.drawImage(img, (tx % nx) * ART, (ty % ny) * ART, ART, ART, tx * ART, ty * ART, ART, ART);
  };
  const stands: Stand[] = [], signs: FloorArt['signs'] = [], lamps: Lamp[] = [];
  const midX = Math.floor(f.w / 2), fight = f.def.kind === 'fight';
  const lobby = (x: number, y: number) => fight && Math.abs(x - midX) <= 4 && (y <= 5 || y >= f.h - 6);
  const face = (x: number, y: number) => wall(x, y) && y + 1 < f.h && !wall(x, y + 1);

  // ---- the ground, the wall tops and the wall fronts
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const t = at(tx, ty), boss = inBoss(tx, ty);
    const ground = t === T_BATH || inBath(tx, ty) ? 'floor_bath' : boss && f.def.boss ? `floor_${f.def.boss}` : lobby(tx, ty) ? 'floor_lobby' : key(theme.floorTile);
    if (t === T_WRAP) { put('floor_wrap', tx, ty); continue; }
    if (t !== T_WALL) { put(ground, tx, ty); continue; }
    // a lone block of wall inside a boss room is a pillar standing on the room's floor
    if (boss && at(tx, ty - 1) === T_BOSS && at(tx - 1, ty) === T_BOSS && at(tx + 1, ty) === T_BOSS && at(tx, ty + 1) === T_BOSS) {
      put(ground, tx, ty);
      stands.push({ key: 'prop_pillar', x: (tx + 0.5) * TILE, y: (ty + 1) * TILE });
      continue;
    }
    put(face(tx, ty) ? (inBoss(tx, ty + 1) && at(tx, ty + 1) === T_BOSS ? 'wall_face_boss' : key(theme.wallFace)) : key(theme.wallTile), tx, ty);
  }

  // ---- gold trim round the tops of the walls, a border strip on the carpet beside them, and soft shadows
  const G = '#d8982a', G2 = '#7a4a14';
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const x = tx * ART, y = ty * ART, t = at(tx, ty);
    if (t === T_WALL) {
      if (face(tx, ty)) {
        // darker at the ends, where the wall turns a corner
        if (!wall(tx - 1, ty)) { c.fillStyle = G2; c.fillRect(x, y, 1, ART); }
        if (!wall(tx + 1, ty)) { c.fillStyle = G2; c.fillRect(x + ART - 1, y, 1, ART); }
        continue;
      }
      const open = (ax: number, ay: number) => ax >= 0 && ay >= 0 && ax < f.w && ay < f.h && !wall(ax, ay);
      const edge = (px: number, py: number, w: number, h: number, w2: number, h2: number, ox: number, oy: number) => { c.fillStyle = G; c.fillRect(px, py, w, h); c.fillStyle = G2; c.fillRect(px + ox, py + oy, w2, h2); };
      if (open(tx, ty - 1)) edge(x, y, ART, 2, ART, 1, 0, 2);
      if (open(tx - 1, ty)) edge(x, y, 2, ART, 1, ART, 2, 0);
      if (open(tx + 1, ty)) edge(x + ART - 2, y, 2, ART, 1, ART, -1, 0);
      continue;
    }
    if (t === T_WRAP) continue;
    const pillarNear = (ax: number, ay: number) => stands.some((s) => s.key === 'prop_pillar' && s.x === (ax + 0.5) * TILE && s.y === (ay + 1) * TILE);
    const side = (ax: number, ay: number) => wall(ax, ay) && !pillarNear(ax, ay);
    const n = side(tx, ty - 1), w = side(tx - 1, ty), e = side(tx + 1, ty), s = side(tx, ty + 1);
    if (t !== T_BATH && !inBath(tx, ty)) {
      c.fillStyle = 'rgba(255,190,80,0.34)';
      if (n) c.fillRect(x + (w ? 6 : 0), y + 6, ART - (w ? 6 : 0) - (e ? 6 : 0), 1); if (s) c.fillRect(x + (w ? 6 : 0), y + ART - 7, ART - (w ? 6 : 0) - (e ? 6 : 0), 1);
      if (w) c.fillRect(x + 6, y + (n ? 6 : 0), 1, ART - (n ? 6 : 0) - (s ? 6 : 0)); if (e) c.fillRect(x + ART - 7, y + (n ? 6 : 0), 1, ART - (n ? 6 : 0) - (s ? 6 : 0));
    }
    const shade = (x0: number, y0: number, x1: number, y1: number, a: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(8,0,22,${a})`); g.addColorStop(1, 'rgba(8,0,22,0)'); c.fillStyle = g; c.fillRect(x, y, ART, ART); };
    if (n) shade(0, y, 0, y + 22, 0.62);
    if (w) shade(x, 0, x + 14, 0, 0.4);
    if (e) shade(x + ART, 0, x + ART - 10, 0, 0.3);
    if (s) shade(0, y + ART, 0, y + ART - 8, 0.3);
  }

  // ---- things hung on the walls
  const taken = new Set<number>();
  for (const p of f.props) if (p.kind === 'elevator' || p.kind === 'clubSign' || p.kind === 'bossSign' || p.kind === 'bathSign') { const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), reach = p.kind === 'clubSign' ? 3 : p.kind === 'elevator' ? 2 : 0; for (let d = -reach; d <= reach; d++) taken.add(ty * f.w + tx + d); }
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    if (!face(tx, ty) || taken.has(ty * f.w + tx) || inBath(tx, ty + 1) || !wall(tx - 1, ty) || !wall(tx + 1, ty)) continue;
    const x = tx * ART, y = ty * ART, pick = (tx + ty * 3) % 6;
    if (pick === 0) { c.drawImage(assetImage(scene, 'deco_sconce'), x + 10, y + 2); lamps.push({ x: x + 16, y: y + 12, r: 96, color: '#ffc878', power: 0.75 }); }
    else if (pick === 3 && face(tx + 1, ty)) {
      const roll = hash(tx, ty, f.index);
      if (roll < 0.45 && !inBoss(tx, ty)) {
        const [k, col] = NEONS[Math.floor(roll * 100) % NEONS.length], img = assetImage(scene, k) as HTMLCanvasElement;
        c.drawImage(img, Math.round(x + ART - img.width / 2), y + 2);
        lamps.push({ x: x + ART, y: y + 26, r: 88, color: '#' + col.toString(16).padStart(6, '0'), power: 0.85 }); signs.push({ x: ((x + ART) / ART) * TILE, y: ((y + 9) / ART) * TILE, color: col });
      } else c.drawImage(assetImage(scene, `deco_painting_${Math.floor(roll * 97) % 3}`), x + ART - 15, y + 1);
    }
  }

  // ---- tables: two tiles wide, standing up from the floor
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    if (at(tx, ty) !== T_TABLE) continue;
    const boss = inBoss(tx, ty);
    const k = boss && f.def.boss === 'groom' ? 'table_banquet' : f.def.kind === 'rest' ? 'table_lounge' : `table_${Math.floor(hash(tx, ty, 9) * 4)}`;
    stands.push({ key: k, x: (tx + 1) * TILE, y: (ty + 1) * TILE });
    lamps.push({ x: (tx + 1) * ART, y: (ty + 0.5) * ART, r: 84, color: '#ffe0b0', power: 0.7 });
    tx++;
  }

  // ---- lost chips and cards on the carpet
  for (let ty = 1; ty < f.h - 1; ty++) for (let tx = 1; tx < f.w - 1; tx++) {
    if (at(tx, ty) !== T_FLOOR || hash(tx, ty, 21) > 0.035) continue;
    const kind = hash(tx, ty, 22), x = tx * ART + 8 + hash(tx, ty, 23) * 12, y = ty * ART + 8 + hash(tx, ty, 24) * 12;
    c.save(); c.translate(Math.round(x), Math.round(y)); c.globalAlpha = 0.5;
    // small and faded, so nobody mistakes them for pickups or shots
    c.fillStyle = kind < 0.5 ? '#c8b8b0' : '#8a7060'; c.rotate(kind * 6); c.fillRect(-3, -4, 6, kind < 0.5 ? 8 : 6); c.fillStyle = '#5a3040'; c.fillRect(-1, -1, 2, 2); c.restore();
  }

  // ---- lights
  for (const p of f.props) {
    const x = (p.x / TILE) * ART, y = (p.y / TILE) * ART;
    if (p.kind === 'slotDecor') lamps.push({ x, y: y + 22, r: 58, color: ['#8a7aff', '#ff6ac0', '#4ad8e8', '#ffa04a'][p.id % 4], power: 0.6 });
    else if (p.kind === 'slot') lamps.push({ x, y: y + 16, r: 120, color: '#ffc04a', power: 1 });
    else if (p.kind === 'elevator') lamps.push({ x, y: y + 40, r: 190, color: '#ffe0a0', power: 1 });
    else if (p.kind === 'arrival') lamps.push({ x, y, r: 170, color: '#ffd8b0', power: 0.9 });
    else if (p.kind === 'cashier' || p.kind === 'blackjack') lamps.push({ x, y: y + 20, r: 170, color: '#ffe0a0', power: 1 });
    else if (p.kind === 'bossSign') lamps.push({ x, y: y + 24, r: 90, color: '#ff4a4a', power: 0.9 });
    else if (p.kind === 'clubSign') lamps.push({ x, y: y + 40, r: 190, color: '#ff6ad8', power: 1 });
  }
  for (const w of f.wraps) lamps.push({ x: (w.tx + 0.5) * ART, y: (w.ty + 0.5) * ART, r: 110, color: '#5af0ff', power: 0.9 });
  for (const b of f.bathrooms) lamps.push({ x: (b.tx + b.tw / 2) * ART, y: (b.ty + b.th / 2) * ART, r: 150, color: '#e0f8ff', power: 1 });
  if (f.bossRoom) {
    const b = f.bossRoom, col = { groom: '#ffc0d8', speeddealer: '#ff8a6a', bigpharma: '#a0fff0', pitboss: '#ffd890' }[f.def.boss ?? ''] ?? '#ffd8a0';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) lamps.push({ x: (b.tx + (b.tw * (i + 0.5)) / 3) * ART, y: (b.ty + (b.th * (j + 0.5)) / 2) * ART, r: 230, color: col, power: 0.85 });
  }
  // chandeliers over the open floor: broad pools of light with darker gaps between
  const gap = fight ? 11 : 9;
  for (let gy = gap / 2; gy < f.h; gy += gap) for (let gx = gap / 2; gx < f.w; gx += gap) {
    const jx = (hash(gx * 2, gy * 2, 31) - 0.5) * 4, jy = (hash(gx * 2, gy * 2, 32) - 0.5) * 4;
    lamps.push({ x: (gx + jx) * ART, y: (gy + jy) * ART, r: 210, color: '#ffd0b0', power: 0.75 });
  }
  shine(c, canvas, lamps, fight ? '#7a6a9c' : '#9484ac');

  return { canvas, stands, signs };
}

/** Darken the whole floor, then add every lamp's light. Worked out small and stretched, so it is quick and soft. */
function shine(c: CanvasRenderingContext2D, canvas: HTMLCanvasElement, lamps: Lamp[], dark: string): void {
  const K = 8, l = document.createElement('canvas');
  l.width = Math.ceil(canvas.width / K); l.height = Math.ceil(canvas.height / K);
  const g = l.getContext('2d')!;
  g.fillStyle = dark; g.fillRect(0, 0, l.width, l.height);
  g.globalCompositeOperation = 'lighter';
  for (const p of lamps) {
    const x = p.x / K, y = p.y / K, rad = p.r / K, grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const n = parseInt(p.color.slice(1), 16), col = (a: number) => `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    grad.addColorStop(0, col(0.62 * p.power)); grad.addColorStop(0.5, col(0.26 * p.power)); grad.addColorStop(1, col(0));
    g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  c.save();
  c.imageSmoothingEnabled = true;
  c.globalCompositeOperation = 'multiply'; c.drawImage(l, 0, 0, canvas.width, canvas.height);
  c.restore();
}
