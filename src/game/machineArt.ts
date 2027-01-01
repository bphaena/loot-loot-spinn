// Paints the full-screen slot machines: for each one a BACK picture (the room behind the glass) and a FRONT
// picture (the cabinet, with holes cut where the reels show through). The moving parts are in machineView.ts.

import { MACHINES, PLINKO, WHEEL, type MachineKind } from '../data/machines';

type C = CanvasRenderingContext2D;
export const DECK_Y = 604; // the button deck along the bottom, the same on every machine

// where the glass is on each machine, in 1280 x 720 units
export const GLASS = {
  sevens: { x: 368, y: 158, w: 178, h: 372, gap: 14, n: 3 },
  gunsmith: { y: 246, h: 292, w: 168, gap: 12 },
  buffet: { x: 390, y: 112, cw: 84, ch: 92, cols: 6, rows: 5 },
  bells: { x: 402, y: 318, w: 150, h: 162, gap: 13, n: 3 },
  plinko: { x: 299, y: 96, w: 682, h: 494, slot: 62, row: 37, top: 146 },
  wheel: { x: 640, y: 352, r: 236 },
  vault: { x: 312, y: 118, cw: 131, ch: 150, cols: 5, rows: 3 },
  dumpster: { x: 320, y: 122, cw: 128, ch: 110, cols: 5, rows: 4 },
  getaway: { x: 296, y: 116, w: 688, h: 444, road: 392 },
  rats: { x: 296, y: 116, w: 688, h: 444, lane: 84, top: 140, x0: 386, x1: 920 },
};

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
function lin(c: C, x0: number, y0: number, x1: number, y1: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function rad(c: C, x: number, y: number, r: number, ...stops: string[]): CanvasGradient {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function box(c: C, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 4): void {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function glowing(c: C, color: string, blur: number, fn: () => void): void { c.save(); c.shadowColor = color; c.shadowBlur = blur; fn(); c.restore(); }
function disc(c: C, x: number, y: number, r: number, fill: string | CanvasGradient): void { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); }
/** Cut a window in the cabinet, with a dark inner edge so it looks deep. */
function hole(c: C, x: number, y: number, w: number, h: number, r: number, rim: string, drum = true): void {
  box(c, x - 9, y - 9, w + 18, h + 18, r + 7, lin(c, x, y, x, y + h, '#fff6cc', rim, '#3a2408'));
  c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = '#000'; c.fill(); c.restore();
  if (!drum) return;
  // shade at the top and bottom of the drum
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  c.fillStyle = lin(c, 0, y, 0, y + h, 'rgba(0,0,0,.72)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.72)'); c.fillRect(x, y, w, h);
  c.fillStyle = lin(c, x, 0, x + w, 0, 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)'); c.fillRect(x, y, w, h);
  c.restore();
}
function noise(c: C, n: number, color: string, max: number): void { c.fillStyle = color; for (let i = 0; i < n; i++) { const s = Math.random() * max; c.fillRect(Math.random() * 1280, Math.random() * 720, s, s); } }

/** The button deck every machine shares, in its own colours. */
function deck(c: C, a: string, b: string, trim: string): void {
  c.fillStyle = lin(c, 0, DECK_Y, 0, 720, a, b); c.fillRect(0, DECK_Y, 1280, 720 - DECK_Y);
  c.fillStyle = trim; c.fillRect(0, DECK_Y, 1280, 5);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, DECK_Y + 5, 1280, 3);
}

// ------------------------------------------------------------------ BACK

const BACK: Record<MachineKind, (c: C) => void> = {
  sevens: (c) => {
    c.fillStyle = rad(c, 640, 330, 800, '#d81c34', '#7a0a1c', '#1c0208'); c.fillRect(0, 0, 1280, 720);
    c.save(); c.translate(640, 340);
    for (let i = 0; i < 36; i++) { c.rotate(Math.PI / 18); c.fillStyle = i % 2 ? 'rgba(255,210,62,.13)' : 'rgba(255,255,255,0)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(1000, -88); c.lineTo(1000, 88); c.fill(); }
    c.restore();
    const g = GLASS.sevens;
    for (let i = 0; i < 3; i++) { const x = g.x + i * (g.w + g.gap); c.fillStyle = lin(c, x, 0, x + g.w, 0, '#c8b898', '#fffdf4', '#fffdf4', '#c8b898'); c.fillRect(x, g.y, g.w, g.h); }
  },
  gunsmith: (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 720, '#0c1420', '#1c2a3a', '#0a0e16'); c.fillRect(0, 0, 1280, 720);
    c.strokeStyle = 'rgba(106,200,255,.10)'; c.lineWidth = 1;
    for (let x = 0; x < 1280; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 720); c.stroke(); }
    for (let y = 0; y < 720; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); }
    // a forge glowing behind the bench
    c.fillStyle = rad(c, 640, 640, 620, 'rgba(255,140,40,.55)', 'rgba(255,90,20,.16)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1280, 720);
    // tools on the wall
    c.strokeStyle = 'rgba(160,190,220,.16)'; c.lineWidth = 10; c.lineCap = 'round';
    for (const [x, y] of [[70, 130], [120, 120], [170, 135], [1110, 130], [1160, 118], [1210, 134]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 90); c.stroke(); c.beginPath(); c.arc(x, y - 8, 12, 0.6, 5.6); c.stroke(); }
  },
  buffet: (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 720, '#5a1c08', '#c8501a', '#3a1206'); c.fillRect(0, 0, 1280, 720);
    c.fillStyle = 'rgba(255,220,140,.10)'; for (let y = 0; y < 720; y += 48) for (let x = (y / 48) % 2 ? 0 : 48; x < 1280; x += 96) c.fillRect(x, y, 48, 48);
    c.fillStyle = rad(c, 640, 330, 560, 'rgba(255,230,150,.55)', 'rgba(255,170,60,.12)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1280, 720);
    const g = GLASS.buffet;
    for (let x = 0; x < g.cols; x++) for (let y = 0; y < g.rows; y++) box(c, g.x + x * g.cw + 3, g.y + y * g.ch + 3, g.cw - 6, g.ch - 6, 14, (x + y) % 2 ? '#3a1a10' : '#47221a', 'rgba(255,200,120,.14)', 2);
  },
  bells: (c) => {
    c.fillStyle = rad(c, 640, 420, 760, '#7a0a08', '#34040a', '#080104'); c.fillRect(0, 0, 1280, 720);
    // cracks of lava
    glowing(c, '#ff4a10', 18, () => {
      c.strokeStyle = '#ff7a2a'; c.lineWidth = 3;
      for (let k = 0; k < 14; k++) { let x = (k * 97) % 1280, y = 720; c.beginPath(); c.moveTo(x, y); for (let i = 0; i < 7; i++) { x += Math.sin(k * 9 + i * 4) * 34; y -= 26 + (k % 3) * 14; c.lineTo(x, y); } c.stroke(); }
    });
    const g = GLASS.bells;
    for (let i = 0; i < 3; i++) { const x = g.x + i * (g.w + g.gap); c.fillStyle = lin(c, x, 0, x + g.w, 0, '#5a4030', '#f0dcb8', '#f0dcb8', '#5a4030'); c.fillRect(x, g.y, g.w, g.h); }
  },
  plinko: (c) => {
    c.fillStyle = lin(c, 0, 0, 1280, 720, '#2a0a4a', '#0a3a5a', '#3a0a4a'); c.fillRect(0, 0, 1280, 720);
    c.strokeStyle = 'rgba(46,230,214,.18)'; c.lineWidth = 2;
    for (let i = 0; i < 22; i++) { c.beginPath(); c.moveTo(640, 300); c.lineTo(i * 128 - 760, 720); c.stroke(); }
    for (let i = 0; i < 9; i++) { const y = 330 + i * i * 5.4; c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); }
    c.fillStyle = rad(c, 640, 250, 420, 'rgba(255,90,209,.35)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1280, 720);
    const g = GLASS.plinko;
    box(c, g.x - 14, g.y - 10, g.w + 28, g.h + 12, 22, lin(c, 0, g.y, 0, g.y + g.h, 'rgba(6,24,44,.94)', 'rgba(10,50,70,.94)'), '#ff5ad1', 6);
    glowing(c, '#2ee6d6', 14, () => { c.strokeStyle = '#2ee6d6'; c.lineWidth = 3; c.beginPath(); c.roundRect(g.x - 5, g.y - 2, g.w + 10, g.h - 6, 16); c.stroke(); });
    for (let row = 0; row < PLINKO.rows; row++) for (let i = -6; i <= 16; i++) {
      const x = 640 + (i - row / 2) * g.slot, y = g.top + row * g.row;
      if (x < g.x + 8 || x > g.x + g.w - 8) continue;
      glowing(c, '#ff9af0', 8, () => disc(c, x, y, 5.5, rad(c, x - 2, y - 2, 6, '#ffffff', '#ffb0f0')));
    }
  },
  wheel: (c) => {
    c.fillStyle = rad(c, 640, 360, 820, '#4a1a8a', '#1c0a44', '#06020e'); c.fillRect(0, 0, 1280, 720);
    noise(c, 260, 'rgba(255,240,180,.6)', 3);
    // curtains
    for (const s of [0, 1]) for (let i = 0; i < 7; i++) { const x = s ? 1280 - i * 34 : i * 34; c.fillStyle = lin(c, x, 0, x + (s ? -34 : 34), 0, '#7a0a3a', '#d8246a', '#5a0828'); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (s ? -36 : 36), 0); c.lineTo(x + (s ? -30 : 30), 610); c.lineTo(x, 610); c.fill(); }
    c.fillStyle = 'rgba(255,240,190,.09)'; for (const a of [-1, 1]) { c.beginPath(); c.moveTo(640 + a * 520, 0); c.lineTo(640 - 250, 640); c.lineTo(640 + 250, 640); c.fill(); }
  },
  vault: (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 720, '#0e1c18', '#1c3a30', '#06100c'); c.fillRect(0, 0, 1280, 720);
    c.fillStyle = rad(c, 640, 330, 600, 'rgba(110,255,150,.28)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1280, 720);
    // walls of little deposit boxes
    for (let y = 80; y < 600; y += 40) for (let x = 0; x < 1280; x += 62) if (x < 280 || x > 980) { box(c, x + 2, y + 2, 58, 36, 4, lin(c, 0, y, 0, y + 40, '#53626a', '#2c363c'), 'rgba(0,0,0,.5)', 2); disc(c, x + 30, y + 20, 4, '#c9a23a'); }
    const g = GLASS.vault;
    for (let x = 0; x < g.cols; x++) for (let y = 0; y < g.rows; y++) { box(c, g.x + x * g.cw + 5, g.y + y * g.ch + 5, g.cw - 10, g.ch - 10, 10, lin(c, 0, g.y + y * g.ch, 0, g.y + (y + 1) * g.ch, '#0a1210', '#1a2c26'), '#4a5a54', 3); }
  },
  dumpster: (c) => {
    // the alley you started in: wet brick and one bad lamp
    c.fillStyle = lin(c, 0, 0, 0, 720, '#241a3a', '#3a2a4a', '#120c1c'); c.fillRect(0, 0, 1280, 720);
    for (let y = 84; y < 604; y += 26) for (let x = (y / 26) % 2 < 1 ? -30 : 0; x < 1280; x += 60) { c.fillStyle = ['rgba(150,80,90,.20)', 'rgba(110,60,90,.22)', 'rgba(170,96,90,.16)'][Math.floor((x * 7 + y * 3) / 13) % 3]; c.fillRect(x + 2, y + 2, 56, 22); }
    c.fillStyle = rad(c, 640, 90, 620, 'rgba(255,214,120,.42)', 'rgba(255,170,60,.10)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 1280, 720);
    const g = GLASS.dumpster, W = g.cols * g.cw, H = g.rows * g.ch;
    box(c, g.x - 10, g.y - 8, W + 20, H + 16, 14, lin(c, 0, g.y, 0, g.y + H, '#0c1a14', '#16281e'));
    for (let x = 0; x < g.cols; x++) for (let y = 0; y < g.rows; y++) box(c, g.x + x * g.cw + 5, g.y + y * g.ch + 5, g.cw - 10, g.ch - 10, 12, 'rgba(120,200,150,.10)', 'rgba(150,230,180,.20)', 2);
  },
  getaway: (c) => {
    const g = GLASS.getaway;
    c.fillStyle = lin(c, 0, g.y, 0, g.road, '#0c0a2e', '#3a1a5e', '#c8446a', '#ff9a5a'); c.fillRect(0, 0, 1280, 720);
    // the city you are leaving
    for (let i = 0; i < 24; i++) {
      const x = g.x - 20 + i * 32, h = 50 + ((i * 53) % 90); c.fillStyle = i % 2 ? '#1c1238' : '#261848'; c.fillRect(x, g.road - 24 - h, 34, h + 30);
      c.fillStyle = 'rgba(255,214,110,.75)'; for (let k = 0; k < 9; k++) if ((i * 7 + k * 5) % 3) c.fillRect(x + 5 + (k % 3) * 9, g.road - 16 - h + Math.floor(k / 3) * 15, 4, 6);
    }
    c.fillStyle = lin(c, 0, g.road - 24, 0, g.road, '#5a3a2a', '#3a2418'); c.fillRect(g.x, g.road - 24, g.w, 24);
    c.fillStyle = lin(c, 0, g.road, 0, g.y + g.h, '#3c3a4a', '#22202c'); c.fillRect(g.x, g.road, g.w, 200);
    c.fillStyle = '#d8d0e0'; c.fillRect(g.x, g.road + 5, g.w, 4);
  },
  rats: (c) => {
    const g = GLASS.rats;
    c.fillStyle = lin(c, 0, 0, 0, 720, '#3a2a1a', '#5a3e22', '#1c1208'); c.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 5; i++) {
      const y = g.top + i * g.lane; c.fillStyle = lin(c, 0, y, 0, y + g.lane, i % 2 ? '#9a6c3c' : '#a87844', i % 2 ? '#7c5228' : '#8a5e30'); c.fillRect(g.x, y, g.w, g.lane);
      c.fillStyle = 'rgba(60,30,10,.22)'; for (let k = 0; k < 60; k++) c.fillRect(g.x + ((k * 97 + i * 41) % g.w), y + 8 + ((k * 31) % (g.lane - 16)), 3, 2);
      c.fillStyle = '#f4e8cc'; c.fillRect(g.x, y - 2, g.w, 4);
    }
    c.fillStyle = '#f4e8cc'; c.fillRect(g.x, g.top + 5 * g.lane - 2, g.w, 4); c.fillRect(g.x0 + 34, g.top, 4, 5 * g.lane);
    for (let y = 0; y < 42; y++) for (let x = 0; x < 3; x++) { c.fillStyle = (x + y) % 2 ? '#15101c' : '#ffffff'; c.fillRect(g.x1 + 30 + x * 10, g.top + y * 10, 10, 10); }
  },
};

// ------------------------------------------------------------------ FRONT

function gold(c: C, y0: number, y1: number): CanvasGradient { return lin(c, 0, y0, 0, y1, '#fff6c0', '#ffd23e', '#b06f0c', '#ffd860', '#7a4a06'); }

const FRONT: Record<MachineKind, (c: C) => void> = {
  sevens: (c) => {
    const g = GLASS.sevens, W = g.n * g.w + (g.n - 1) * g.gap;
    glowing(c, '#000', 40, () => box(c, g.x - 46, g.y - 48, W + 92, g.h + 96, 40, gold(c, g.y - 48, g.y + g.h + 48)));
    box(c, g.x - 30, g.y - 32, W + 60, g.h + 64, 28, lin(c, 0, g.y, 0, g.y + g.h, '#ff4a4a', '#9a0a1c', '#5a0410'), '#ffe88a', 4);
    for (let i = 0; i < 3; i++) hole(c, g.x + i * (g.w + g.gap), g.y, g.w, g.h, 12, '#d8a020');
    const y = g.y + g.h / 2;
    c.fillStyle = 'rgba(120,20,20,.28)'; for (let i = 0; i < 3; i++) for (const k of [1, 2]) c.fillRect(g.x + i * (g.w + g.gap), g.y + (g.h / 3) * k - 1, g.w, 2);
    // lever housing
    box(c, g.x + W + 62, y - 26, 66, 152, 20, lin(c, g.x + W + 62, 0, g.x + W + 128, 0, '#8a8a9c', '#f4f4ff', '#6a6a7c'), '#3a3a4a');
    box(c, g.x + W + 88, y - 8, 14, 116, 7, '#15101c');
    deck(c, '#c81c30', '#4a0410', '#ffd23e');
  },
  gunsmith: (c) => {
    // a steel bench under the reels
    c.fillStyle = lin(c, 0, 224, 0, 604, 'rgba(60,78,98,.85)', 'rgba(24,34,46,.9)'); c.fillRect(0, 224, 1280, 380);
    c.fillStyle = '#ff9a2e'; c.fillRect(0, 224, 1280, 4);
    for (let x = 0; x < 1280; x += 40) { c.fillStyle = (x / 40) % 2 ? '#1a1a1a' : '#ffb02e'; c.beginPath(); c.moveTo(x, 590); c.lineTo(x + 40, 590); c.lineTo(x + 26, 604); c.lineTo(x - 14, 604); c.fill(); }
    for (let x = 24; x < 1280; x += 154) { disc(c, x, 240, 5, '#8aa0b4'); disc(c, x, 576, 5, '#8aa0b4'); }
    deck(c, '#3a4a5c', '#121a24', '#ff9a2e');
  },
  buffet: (c) => {
    const g = GLASS.buffet, W = g.cols * g.cw, H = g.rows * g.ch;
    // a gingham awning over the table
    c.save(); c.beginPath(); c.rect(g.x - 30, g.y - 24, W + 60, H + 44); c.rect(g.x, g.y, W, H); c.clip('evenodd');
    box(c, g.x - 26, g.y - 22, W + 52, H + 40, 20, lin(c, 0, g.y, 0, g.y + H, '#ffe8b0', '#c87a2a', '#7a3a10'), '#fff2c8', 4);
    c.restore();
    for (let i = 0; i < 15; i++) { const x = g.x - 28 + i * 37.4; c.fillStyle = i % 2 ? '#ffffff' : '#ff4a3a'; c.beginPath(); c.moveTo(x, g.y - 28); c.lineTo(x + 37.4, g.y - 28); c.lineTo(x + 37.4, g.y - 10); c.arc(x + 18.7, g.y - 10, 18.7, 0, Math.PI); c.fill(); }
    deck(c, '#d86a1e', '#4a1c06', '#fff2c8');
  },
  bells: (c) => {
    const g = GLASS.bells, W = g.n * g.w + (g.n - 1) * g.gap, cx = 640;
    // horns
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(cx + s * 150, 150); c.bezierCurveTo(cx + s * 260, 120, cx + s * 330, 60, cx + s * 300, -16); c.bezierCurveTo(cx + s * 380, 60, cx + s * 380, 180, cx + s * 220, 226); c.closePath();
      c.fillStyle = lin(c, cx + s * 150, 0, cx + s * 380, 0, '#3a2018', '#e8d0a8', '#8a6a4a'); c.fill(); c.strokeStyle = '#180806'; c.lineWidth = 5; c.stroke();
    }
    // the head
    glowing(c, '#ff3a10', 46, () => {
      c.beginPath(); c.moveTo(cx - 250, 150); c.quadraticCurveTo(cx, 60, cx + 250, 150); c.quadraticCurveTo(cx + 330, 330, cx + 292, 470); c.quadraticCurveTo(cx + 210, 612, cx, 612); c.quadraticCurveTo(cx - 210, 612, cx - 292, 470); c.quadraticCurveTo(cx - 330, 330, cx - 250, 150); c.closePath();
      c.fillStyle = lin(c, 0, 90, 0, 600, '#c8141c', '#7a0610', '#2a0206'); c.fill();
    });
    c.strokeStyle = '#ff7a3a'; c.lineWidth = 3; c.stroke();
    // brows and eye sockets
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(cx + s * 40, 232); c.quadraticCurveTo(cx + s * 60, 176, cx + s * 200, 168); c.quadraticCurveTo(cx + s * 210, 250, cx + s * 120, 262); c.quadraticCurveTo(cx + s * 60, 262, cx + s * 40, 232); c.fillStyle = '#120204'; c.fill();
      c.beginPath(); c.moveTo(cx + s * 24, 226); c.quadraticCurveTo(cx + s * 90, 150, cx + s * 222, 146); c.lineTo(cx + s * 214, 172); c.quadraticCurveTo(cx + s * 100, 178, cx + s * 40, 240); c.fillStyle = '#3a0408'; c.fill();
    }
    c.fillStyle = '#4a040a'; c.beginPath(); c.moveTo(cx - 22, 286); c.lineTo(cx, 262); c.lineTo(cx + 22, 286); c.fill();
    // the mouth is the machine
    box(c, g.x - 20, g.y - 26, W + 40, g.h + 52, 30, '#0c0204', '#ff6a2e', 3);
    for (let i = 0; i < 3; i++) hole(c, g.x + i * (g.w + g.gap), g.y, g.w, g.h, 8, '#8a5a2a');
    for (let i = 0; i < 12; i++) {
      const x = g.x - 6 + i * ((W + 12) / 11.6);
      c.fillStyle = lin(c, 0, g.y - 26, 0, g.y + 22, '#fff8e0', '#d8c090');
      c.beginPath(); c.moveTo(x, g.y - 26); c.lineTo(x + 34, g.y - 26); c.lineTo(x + 17, g.y + 12 + (i % 3) * 5); c.fill();
      c.beginPath(); c.moveTo(x, g.y + g.h + 26); c.lineTo(x + 34, g.y + g.h + 26); c.lineTo(x + 17, g.y + g.h - 10 - (i % 2) * 6); c.fill();
    }
    deck(c, '#5a0a0c', '#120204', '#ff6a2e');
  },
  plinko: (c) => {
    const g = GLASS.plinko;
    c.fillStyle = rad(c, 640, g.top - 34, 60, '#ffffff', 'rgba(46,230,214,.5)', 'rgba(0,0,0,0)'); c.fillRect(560, g.y - 6, 160, 80);
    deck(c, '#c8349a', '#2a0a3a', '#2ee6d6');
  },
  wheel: (c) => {
    const g = GLASS.wheel;
    c.beginPath(); c.arc(g.x, g.y, g.r + 13, 0, 7); c.lineWidth = 24; c.strokeStyle = lin(c, 0, g.y - g.r, 0, g.y + g.r, '#fff6c0', '#ffc22e', '#8a5208', '#ffd860', '#6a3a04'); c.stroke();
    c.lineWidth = 2; c.strokeStyle = '#3a1c04'; c.beginPath(); c.arc(g.x, g.y, g.r + 1, 0, 7); c.stroke(); c.beginPath(); c.arc(g.x, g.y, g.r + 25, 0, 7); c.stroke();
    deck(c, '#4a1a8a', '#12062a', '#ffd23e');
  },
  vault: (c) => {
    const g = GLASS.vault, W = g.cols * g.cw, H = g.rows * g.ch;
    c.save(); c.beginPath(); c.rect(g.x - 40, g.y - 40, W + 80, H + 80); c.rect(g.x, g.y, W, H); c.clip('evenodd');
    box(c, g.x - 30, g.y - 26, W + 60, H + 50, 26, lin(c, 0, g.y - 30, 0, g.y + H + 30, '#d8e4ec', '#7a8a98', '#3a4650', '#8a9aa8'), '#1a242a', 4);
    c.restore();
    for (let i = 0; i < 9; i++) for (const y of [g.y - 13, g.y + H + 12]) disc(c, g.x + 10 + i * 79, y, 6, rad(c, g.x + 8 + i * 79, y - 2, 8, '#ffffff', '#6a7884'));
    for (let i = 0; i < 6; i++) for (const x of [g.x - 15, g.x + W + 15]) disc(c, x, g.y + 24 + i * 80, 6, rad(c, x - 2, g.y + 22 + i * 80, 8, '#ffffff', '#6a7884'));
    deck(c, '#2a5a44', '#081410', '#ffd23e');
  },
  dumpster: (c) => {
    // the rim of the dumpster
    const g = GLASS.dumpster, W = g.cols * g.cw, H = g.rows * g.ch;
    c.save(); c.beginPath(); c.rect(g.x - 40, g.y - 40, W + 80, H + 80); c.rect(g.x, g.y, W, H); c.clip('evenodd');
    box(c, g.x - 24, g.y - 20, W + 48, H + 38, 16, lin(c, 0, g.y - 20, 0, g.y + H + 20, '#7ae0a0', '#2a8a54', '#1a5a38', '#2a7a4c'), '#0c2416', 5);
    c.restore();
    for (let i = 0; i < 9; i++) for (const y of [g.y - 10, g.y + H + 9]) disc(c, g.x + 6 + i * 78, y, 5, rad(c, g.x + 4 + i * 78, y - 2, 7, '#e8fff0', '#2a6a44'));
    deck(c, '#2a7a4c', '#0a1c12', '#ffa02e');
  },
  getaway: (c) => {
    // a wall of dashboard with the windscreen cut out of it
    const g = GLASS.getaway;
    c.fillStyle = lin(c, 0, 0, 0, 604, '#1a2448', '#26346a', '#121a38'); c.fillRect(0, 0, 1280, 604);
    for (let x = 0; x < 1280; x += 40) { c.fillStyle = (x / 40) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 40, 604); }
    hole(c, g.x, g.y, g.w, g.h, 26, '#8aa0c8', false);
    deck(c, '#24409a', '#0a1030', '#ff3b3b');
  },
  rats: (c) => {
    // planks, with a track in the middle
    const g = GLASS.rats;
    for (let y = 0; y < 604; y += 44) { c.fillStyle = lin(c, 0, y, 0, y + 44, '#8a3a4a', '#6a2438'); c.fillRect(0, y, 1280, 43); c.fillStyle = 'rgba(20,4,10,.6)'; c.fillRect(0, y + 42, 1280, 2); }
    hole(c, g.x, g.y, g.w, g.h, 14, '#ffd23e', false);
    deck(c, '#a83a5a', '#2a0a18', '#ffd23e');
  },
};

export const WHEEL_INK: Record<string, string> = { charm: '#35d455', chips: '#ff9a2e', chips2: '#ffd23e', heal: '#ff5a7a', gun: '#4a8cff', tax: '#5a5a6e', mob: '#a01830', skull: '#0c0812', maxhp: '#ff3b8a', again: '#2ee6d6', feature: '#a35cff' };
/** The wheel itself, drawn once and then turned. */
export function paintWheel(c: C, size: number, picture: (name: string) => CanvasImageSource): void {
  const R = size / 2, n = WHEEL.slices.length, step = (Math.PI * 2) / n;
  const pics: Record<string, string> = { charm: 'icon_clover', chips: 'icon_chip', chips2: 'icon_coin', heal: 'icon_heart', gun: 'icon_gun', tax: 'icon_tax', mob: 'icon_mob', skull: 'icon_skull', maxhp: 'icon_heart', again: 'icon_again', feature: 'icon_star' };
  c.translate(R, R); c.imageSmoothingEnabled = false;
  WHEEL.slices.forEach((s, i) => {
    const a = i * step - Math.PI / 2, ink = WHEEL_INK[s];
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 2, a, a + step); c.closePath();
    const g = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, '#fff'); g.addColorStop(0.22, ink); g.addColorStop(1, ink); c.fillStyle = s === 'skull' ? '#0c0812' : g; c.fill();
    c.strokeStyle = '#fff2c0'; c.lineWidth = 3; c.stroke();
    c.save(); c.rotate(a + step / 2 + Math.PI / 2);
    const k = Math.round(R / 7.4);
    c.drawImage(picture(pics[s]), -k / 2, -R + R * 0.07, k, k);
    c.rotate(Math.PI / 2); c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `${Math.round(R * 0.072)}px Anton, Impact, sans-serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(10,4,16,.85)';
    const label = WHEEL.labels[s];
    c.strokeText(label, -R * 0.76, 0); c.fillStyle = s === 'skull' ? '#ff3b3b' : '#ffffff'; c.fillText(label, -R * 0.76, 0);
    c.restore();
  });
  c.beginPath(); c.arc(0, 0, R * 0.16, 0, 7); c.fillStyle = rad(c, -6, -6, R * 0.18, '#fffbe0', '#ffc22e', '#7a4406'); c.fill(); c.strokeStyle = '#3a1c04'; c.lineWidth = 4; c.stroke();
}

/** Which way up everything goes: paints a machine's two pictures onto canvases drawn at `k` times 1280 x 720. */
export function paintMachine(kind: MachineKind, part: 'back' | 'front', k: number): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = 1280 * k; el.height = 720 * k;
  const c = el.getContext('2d')!;
  c.scale(k, k);
  if (part === 'back') BACK[kind](c);
  else {
    FRONT[kind](c);
    // marquee behind the name
    const m = MACHINES[kind], w = kind === 'wheel' ? 0 : 620;
    if (w) { glowing(c, hex(m.color), 30, () => box(c, 640 - w / 2, 8, w, 72, 24, lin(c, 0, 8, 0, 80, '#2a1034', '#0c0414'), hex(m.color2), 5)); }
  }
  return el;
}
