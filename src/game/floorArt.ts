// Paints one whole floor of the building into a single picture: carpets, walls, trims and shadows.
// This only decides how a floor LOOKS. Where the walls and furniture are comes from src/sim/map.ts.

import type Phaser from 'phaser';
import { assetImage } from '../assets/loader';
import { hash } from '../assets/paint';
import { CARPET_COUNT } from '../assets/manifest';
import { TILE } from '../data/balance';
import { THEMES } from '../data/floors';
import { T_BATH, T_BOSS, T_TABLE, T_WALL, T_WRAP, type Floor } from '../sim/types';

/** Art pixels per floor tile. */
export const ART = 32;

export interface Stand { key: string; x: number; y: number } // furniture that stands up from the floor, in world pixels (bottom middle)
export interface FloorArt { canvas: HTMLCanvasElement; stands: Stand[] }

const BOARDS = ['deco_neon_0', 'deco_neon_1', 'deco_neon_2', 'deco_neon_3'];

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
  const stands: Stand[] = [];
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

  // ---- a clean line and one crisp shadow round the walls
  const LINE = '#1e0a5a', GOLD = '#ffc81e', SHADE = 'rgba(60,20,160,0.24)';
  const pillars = new Set(stands.map((q) => Math.round(q.y / TILE - 1) * f.w + Math.floor(q.x / TILE)));
  const side = (ax: number, ay: number) => ax >= 0 && ay >= 0 && ax < f.w && ay < f.h && wall(ax, ay) && !pillars.has(ay * f.w + ax);
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const x = tx * ART, y = ty * ART;
    if (side(tx, ty)) {
      const open = (ax: number, ay: number) => ax >= 0 && ay >= 0 && ax < f.w && ay < f.h && !side(ax, ay);
      const front = face(tx, ty);
      const strip = (px: number, py: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(px, py, w, h); };
      if (open(tx - 1, ty)) { if (!front) strip(x + 2, y, 3, ART, GOLD); strip(x, y, 2, ART, LINE); }
      if (open(tx + 1, ty)) { if (!front) strip(x + ART - 5, y, 3, ART, GOLD); strip(x + ART - 2, y, 2, ART, LINE); }
      if (open(tx, ty - 1)) { if (!front) strip(x + (open(tx - 1, ty) ? 2 : 0), y + 2, ART - (open(tx - 1, ty) ? 2 : 0) - (open(tx + 1, ty) ? 2 : 0), 3, GOLD); strip(x, y, ART, 2, LINE); }
      continue;
    }
    c.fillStyle = SHADE;
    const n = side(tx, ty - 1), w = side(tx - 1, ty);
    if (n) c.fillRect(x, y, ART, 9);
    if (w) c.fillRect(x, y + (n ? 9 : 0), 6, ART - (n ? 9 : 0));
    else if (!n && side(tx - 1, ty - 1)) c.fillRect(x, y, 6, 9);
  }

  // ---- things hung on the walls
  const taken = new Set<number>();
  for (const p of f.props) if (p.kind === 'elevator' || p.kind === 'clubSign' || p.kind === 'bossSign' || p.kind === 'bathSign') { const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), reach = p.kind === 'clubSign' ? 3 : p.kind === 'elevator' ? 2 : 0; for (let d = -reach; d <= reach; d++) taken.add(ty * f.w + tx + d); }
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    if (!face(tx, ty) || taken.has(ty * f.w + tx) || inBath(tx, ty + 1) || !wall(tx - 1, ty) || !wall(tx + 1, ty)) continue;
    const x = tx * ART, y = ty * ART, pick = (tx + ty * 3) % 6;
    if (pick === 0) { c.drawImage(assetImage(scene, 'deco_sconce'), x + 10, y + 2);  }
    else if (pick === 3 && face(tx + 1, ty)) {
      const roll = hash(tx, ty, f.index);
      if (roll < 0.45 && !inBoss(tx, ty)) {
        const img = assetImage(scene, BOARDS[Math.floor(roll * 100) % BOARDS.length]) as HTMLCanvasElement;
        c.drawImage(img, Math.round(x + ART - img.width / 2), y + 2);
      } else c.drawImage(assetImage(scene, `deco_painting_${Math.floor(roll * 97) % 3}`), x + ART - 15, y + 1);
    }
  }

  // ---- tables: two tiles wide, standing up from the floor
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    if (at(tx, ty) !== T_TABLE) continue;
    const boss = inBoss(tx, ty);
    const k = boss && f.def.boss === 'groom' ? 'table_banquet' : f.def.kind === 'rest' ? 'table_lounge' : `table_${Math.floor(hash(tx, ty, 9) * 4)}`;
    stands.push({ key: k, x: (tx + 1) * TILE, y: (ty + 1) * TILE });
    tx++;
  }

  return { canvas, stands };
}
