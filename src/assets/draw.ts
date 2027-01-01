// Pixel art drawn in code. Every function here paints one small picture.
// Nothing outside src/assets should care HOW a picture is made — see manifest.ts.

export type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx) => void;

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export function r(c: Ctx, x: number, y: number, w: number, h: number, color: string | number) {
  c.fillStyle = typeof color === 'number' ? hex(color) : color;
  c.fillRect(x, y, w, h);
}

/** Paint something, then wrap it in a 1-pixel dark outline so it reads at a glance. */
export function outlined(w: number, h: number, paint: Painter, outline = '#140c1c'): Painter {
  return (c) => {
    const a = document.createElement('canvas'); a.width = w; a.height = h;
    const ac = a.getContext('2d')!;
    paint(ac);
    const b = document.createElement('canvas'); b.width = w; b.height = h;
    const bc = b.getContext('2d')!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) bc.drawImage(a, dx, dy);
    bc.globalCompositeOperation = 'source-in';
    bc.fillStyle = outline; bc.fillRect(0, 0, w, h);
    c.drawImage(b, 0, 0);
    c.drawImage(a, 0, 0);
  };
}

// tiny 3x5 pixel font (capital letters used by signs)
const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '111100100100111', E: '111100110100111', H: '101101111101101', I: '111010010010111',
  D: '110101101101110', F: '111100110100100', G: '011100101101011', K: '101101110101101', T: '111010010010010',
  L: '100100100100111', O: '111101101101111', R: '110101110101101', S: '111100111001111', U: '101101101101111', ' ': '000000000000000',
};
export function pixelText(c: Ctx, text: string, x: number, y: number, color: string) {
  c.fillStyle = color;
  [...text].forEach((ch, i) => { const g = GLYPHS[ch] ?? GLYPHS[' ']; for (let k = 0; k < 15; k++) if (g[k] === '1') c.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1); });
}

// ------------------------------------------------------------------ people

export interface Look {
  skin: string; hair: string; top: string; top2?: string; pants: string; shoes: string;
  hairStyle: 'short' | 'bald' | 'bun' | 'messy' | 'slick' | 'visor' | 'tophat' | 'partyhat' | 'long' | 'beehive' | 'pompadour' | 'cap' | 'veil' | 'towel' | 'crown' | 'headset';
  extra?: ('walker' | 'bottle' | 'bowtie' | 'tie' | 'shades' | 'lei' | 'chain' | 'earpiece' | 'rednose' | 'glasses' | 'vest'
    | 'camera' | 'ring' | 'towel' | 'gown' | 'boa' | 'cape' | 'case' | 'mustache' | 'cigar' | 'sash' | 'knives' | 'collar' | 'cane' | 'tan')[];
  wide?: boolean;
  only?: 'top' | 'bottom'; // sawn in half
  hunch?: boolean;
}

export const PERSON_W = 20, PERSON_H = 26;

/** frame 0 = standing, 1 and 2 = the two steps of a walk */
export function person(look: Look, frame: number): Painter {
  return outlined(PERSON_W, PERSON_H, (c) => {
    const ox = 2, oy = 2 + (look.hunch ? 1 : 0);
    const ex = look.extra ?? [];
    const bw = look.wide ? 10 : 8, bx = ox + (look.wide ? 3 : 4);
    const bob = frame === 0 ? 0 : -1;
    if (ex.includes('cape')) { r(c, bx - 3, oy + 8 + bob, bw + 6, 12, '#3a1060'); r(c, bx - 3, oy + 8 + bob, 1, 12, '#c8202e'); r(c, bx + bw + 2, oy + 8 + bob, 1, 12, '#c8202e'); }
    // legs
    const l1 = frame === 1 ? 4 : 5, l2 = frame === 2 ? 4 : 5;
    if (look.only !== 'top') { r(c, ox + 5, oy + 15, 3, l1, look.pants); r(c, ox + 4, oy + 15 + l1, 4, 1, look.shoes);
    r(c, ox + 8, oy + 15, 3, l2, look.pants); r(c, ox + 8, oy + 15 + l2, 4, 1, look.shoes); }
    if (look.only === 'bottom') { r(c, ox + 4, oy + 13, 8, 3, look.pants); r(c, ox + 5, oy + 12, 6, 1, '#c8202e'); r(c, ox + 7, oy + 11, 2, 1, '#f2f2f2'); return; }
    if (ex.includes('gown')) { r(c, ox + 4, oy + 14, 8, 3, look.top); r(c, ox + 3, oy + 16, 10, 3 - (frame ? 1 : 0), look.top); r(c, ox + 5, oy + 15, 1, 3, look.top2 ?? '#fff'); r(c, ox + 10, oy + 16, 1, 2, look.top2 ?? '#fff'); }
    // body + arms
    r(c, bx, oy + 8 + bob, bw, 7 - bob, look.top);
    r(c, bx - 1, oy + 9 + bob, 1, 4, look.top); r(c, bx + bw, oy + 9 + bob, 1, 4, look.top);
    r(c, bx - 1, oy + 13 + bob, 1, 1, look.skin); r(c, bx + bw, oy + 13 + bob, 1, 1, look.skin);
    if (look.top2) r(c, ox + 7, oy + 8 + bob, 2, 6, look.top2);
    if (ex.includes('vest')) { r(c, bx, oy + 8 + bob, 2, 6, look.top2 ?? '#222'); r(c, bx + bw - 2, oy + 8 + bob, 2, 6, look.top2 ?? '#222'); }
    if (ex.includes('tie')) r(c, ox + 7, oy + 9 + bob, 2, 4, '#c22');
    if (ex.includes('bowtie')) { r(c, ox + 6, oy + 8 + bob, 4, 1, '#111'); r(c, ox + 7, oy + 9 + bob, 2, 1, '#111'); }
    if (ex.includes('lei')) for (let i = 0; i < 4; i++) r(c, ox + 5 + i * 2, oy + 9 + bob + (i % 2), 1, 1, ['#ff5ad1', '#ffe14a', '#5af0ff', '#ff5ad1'][i]);
    if (ex.includes('chain')) { r(c, ox + 6, oy + 9 + bob, 4, 1, '#ffd23e'); r(c, ox + 7, oy + 10 + bob, 2, 1, '#ffd23e'); }
    // head
    const hy = oy + 2 + bob;
    r(c, ox + 5, hy, 6, 6, look.skin);
    r(c, ox + 6, hy + 3, 1, 1, '#1a1020'); r(c, ox + 9, hy + 3, 1, 1, '#1a1020');
    if (ex.includes('shades')) r(c, ox + 5, hy + 3, 6, 1, '#0a0a10');
    if (ex.includes('glasses')) { r(c, ox + 5, hy + 2, 6, 1, '#ddd'); r(c, ox + 5, hy + 3, 1, 1, '#ddd'); r(c, ox + 10, hy + 3, 1, 1, '#ddd'); }
    if (ex.includes('rednose')) r(c, ox + 7, hy + 4, 2, 1, '#e0453a');
    if (ex.includes('earpiece')) r(c, ox + 11, hy + 3, 1, 3, '#ddd');
    switch (look.hairStyle) {
      case 'short': r(c, ox + 5, hy - 1, 6, 2, look.hair); break;
      case 'slick': r(c, ox + 5, hy - 1, 6, 2, look.hair); r(c, ox + 4, hy, 1, 3, look.hair); r(c, ox + 11, hy, 1, 3, look.hair); break;
      case 'messy': r(c, ox + 4, hy - 1, 8, 2, look.hair); r(c, ox + 6, hy - 2, 1, 1, look.hair); r(c, ox + 9, hy - 2, 2, 1, look.hair); r(c, ox + 4, hy + 1, 1, 2, look.hair); break;
      case 'bun': r(c, ox + 5, hy - 1, 6, 2, look.hair); r(c, ox + 4, hy, 1, 4, look.hair); r(c, ox + 11, hy, 1, 4, look.hair); r(c, ox + 7, hy - 3, 2, 2, look.hair); break;
      case 'visor': r(c, ox + 5, hy - 1, 6, 1, look.hair); r(c, ox + 4, hy, 8, 1, '#1fa34a'); r(c, ox + 4, hy + 1, 8, 1, '#35d455'); break;
      case 'tophat': r(c, ox + 4, hy, 8, 1, '#111'); r(c, ox + 5, hy - 4, 6, 4, '#111'); r(c, ox + 5, hy - 1, 6, 1, '#c22'); break;
      case 'partyhat': r(c, ox + 5, hy - 1, 6, 1, look.hair); r(c, ox + 6, hy - 2, 4, 1, '#ff5ad1'); r(c, ox + 7, hy - 3, 2, 1, '#5af0ff'); r(c, ox + 7, hy - 4, 1, 1, '#ffe14a'); break;
      case 'long': r(c, ox + 5, hy - 1, 6, 2, look.hair); r(c, ox + 3, hy, 2, 8, look.hair); r(c, ox + 11, hy, 2, 8, look.hair); break;
      case 'beehive': r(c, ox + 4, hy - 2, 8, 3, look.hair); r(c, ox + 5, hy - 4, 6, 3, look.hair); r(c, ox + 3, hy, 2, 7, look.hair); r(c, ox + 11, hy, 2, 7, look.hair); r(c, ox + 6, hy - 4, 1, 2, '#ffffff'); break;
      case 'pompadour': r(c, ox + 4, hy - 2, 8, 3, look.hair); r(c, ox + 8, hy - 4, 5, 3, look.hair); r(c, ox + 4, hy, 1, 5, look.hair); r(c, ox + 11, hy, 1, 5, look.hair); r(c, ox + 10, hy - 3, 2, 1, '#6a6a9a'); break;
      case 'cap': r(c, ox + 4, hy - 1, 8, 2, look.hair); r(c, ox + 9, hy + 1, 5, 1, look.hair); r(c, ox + 6, hy - 2, 4, 1, look.hair); break;
      case 'veil': r(c, ox + 5, hy - 1, 6, 2, look.hair); r(c, ox + 3, hy - 2, 10, 1, '#ffffff'); r(c, ox + 2, hy - 1, 2, 9, 'rgba(255,255,255,0.85)'); r(c, ox + 12, hy - 1, 2, 9, 'rgba(255,255,255,0.85)'); break;
      case 'towel': r(c, ox + 4, hy - 2, 8, 3, look.hair); r(c, ox + 5, hy - 4, 6, 2, look.hair); r(c, ox + 6, hy - 3, 5, 1, '#c8d8e8'); break;
      case 'crown': r(c, ox + 4, hy - 1, 8, 2, '#ffd23e'); r(c, ox + 4, hy - 3, 2, 2, '#ffd23e'); r(c, ox + 7, hy - 3, 2, 2, '#ffd23e'); r(c, ox + 10, hy - 3, 2, 2, '#ffd23e'); r(c, ox + 7, hy - 1, 2, 1, '#ff3b3b'); break;
      case 'headset': r(c, ox + 5, hy - 1, 6, 2, look.hair); r(c, ox + 4, hy + 1, 1, 3, '#222'); r(c, ox + 5, hy + 5, 2, 1, '#222'); break;
      case 'bald': break;
    }
    if (ex.includes('mustache')) { r(c, ox + 6, hy + 4, 4, 1, look.hair); r(c, ox + 5, hy + 5, 1, 1, look.hair); r(c, ox + 10, hy + 5, 1, 1, look.hair); }
    if (ex.includes('cigar')) { r(c, ox + 10, hy + 4, 4, 1, '#7a4a22'); r(c, ox + 14, hy + 4, 1, 1, '#ff6a2e'); r(c, ox + 15, hy + 2, 1, 1, '#c8c8d0'); }
    if (ex.includes('collar')) { r(c, ox + 4, oy + 7 + bob, 2, 3, '#ffffff'); r(c, ox + 10, oy + 7 + bob, 2, 3, '#ffffff'); r(c, ox + 6, oy + 12 + bob, 4, 1, '#ffd23e'); }
    if (ex.includes('sash')) for (let i = 0; i < 6; i++) r(c, bx + i + 1, oy + 8 + bob + i, 2, 1, '#ff5ad1');
    if (ex.includes('boa')) { for (let i = 0; i < 5; i++) r(c, ox + 3 + i * 2, oy + 7 + bob + (i % 2), 2, 2, look.top2 ?? '#ff5ad1'); r(c, ox + 3, oy + 8 + bob, 2, 7, look.top2 ?? '#ff5ad1'); r(c, ox + 11, oy + 8 + bob, 2, 5, look.top2 ?? '#ff5ad1'); }
    if (ex.includes('camera')) { r(c, ox + 6, oy + 10 + bob, 5, 3, '#2a2a33'); r(c, ox + 8, oy + 11 + bob, 2, 1, '#9ae8ff'); r(c, ox + 6, oy + 9 + bob, 1, 1, '#ffe14a'); r(c, bx + bw, oy + 9 + bob, 2, 3, '#c8202e'); }
    if (ex.includes('ring')) { const o = oy + 13 + bob; r(c, ox, o, 16, 4, '#ffe14a'); r(c, ox + 1, o - 1, 14, 1, '#fff2a0'); r(c, ox + 1, o + 4, 14, 1, '#d89a1c'); for (let i = 0; i < 4; i++) r(c, ox + 1 + i * 4, o, 2, 4, '#ff5a5a'); }
    if (ex.includes('towel')) { r(c, bx + bw, oy + 10 + bob, 3, 8, '#ffffff'); r(c, bx + bw, oy + 16 + bob, 3, 1, '#5ab4ff'); }
    if (ex.includes('case')) { r(c, bx + bw, oy + 14 + bob, 4, 4, '#6a3a1c'); r(c, bx + bw + 1, oy + 13 + bob, 2, 1, '#c9a23a'); r(c, bx + bw + 1, oy + 15 + bob, 2, 2, '#ff3b3b'); }
    if (ex.includes('knives')) { r(c, bx - 3, oy + 11 + bob, 2, 4, '#e8e8f0'); r(c, bx + bw + 1, oy + 11 + bob, 2, 4, '#e8e8f0'); r(c, bx - 3, oy + 14 + bob, 2, 1, '#7a4a22'); r(c, bx + bw + 1, oy + 14 + bob, 2, 1, '#7a4a22'); }
    if (ex.includes('cane')) { r(c, bx + bw + 1, oy + 11 + bob, 1, 10, '#1a1a1a'); r(c, bx + bw, oy + 10 + bob, 3, 2, '#ffd23e'); }
    if (look.only === 'top') { r(c, bx, oy + 14, bw, 2, '#c8202e'); r(c, ox + 7, oy + 16, 2, 1, '#f2f2f2'); }
    if (ex.includes('walker')) { r(c, ox + 1, oy + 11, 1, 10, '#c8c8d0'); r(c, ox + 14, oy + 11, 1, 10, '#c8c8d0'); r(c, ox + 1, oy + 11, 14, 1, '#c8c8d0'); r(c, ox + 1, oy + 15, 14, 1, '#9a9aa8'); }
    if (ex.includes('bottle')) { r(c, bx + bw + 1, oy + 9 + bob, 2, 5, '#3f9a4a'); r(c, bx + bw + 1, oy + 7 + bob, 1, 2, '#3f9a4a'); r(c, bx + bw + 1, oy + 11 + bob, 2, 1, '#eee'); }
  });
}

// ------------------------------------------------------------------ tiles (16x16)

export const tileCasinoFloor: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#4a1228');
  for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) {
    r(c, x + 3, y + 1, 2, 1, '#5c1a34'); r(c, x + 2, y + 2, 4, 2, '#5c1a34'); r(c, x + 3, y + 4, 2, 1, '#5c1a34');
    r(c, x + 3, y + 2, 1, 1, '#7a5a26');
  }
  r(c, 7, 7, 2, 2, '#3a0e20'); r(c, 15, 15, 1, 1, '#3a0e20'); r(c, 0, 15, 1, 1, '#3a0e20'); r(c, 15, 0, 1, 1, '#3a0e20'); r(c, 0, 0, 1, 1, '#3a0e20');
};
export const tileRestFloor: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#6b4a2e');
  for (let y = 0; y < 16; y += 4) { r(c, 0, y + 3, 16, 1, '#523621'); r(c, (y * 3 + 5) % 16, y, 1, 3, '#523621'); }
};
export const tileBossFloor: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#1c1420'); r(c, 0, 0, 8, 8, '#2a1c30'); r(c, 8, 8, 8, 8, '#2a1c30');
  r(c, 0, 0, 16, 1, '#3a2a14'); r(c, 0, 0, 1, 16, '#3a2a14'); r(c, 3, 3, 1, 1, '#c9a23a'); r(c, 11, 11, 1, 1, '#c9a23a');
};
export const tileClubFloor: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#1a0f2e'); r(c, 0, 0, 8, 8, '#21133a'); r(c, 8, 8, 8, 8, '#21133a');
  r(c, 0, 0, 16, 1, '#2e1c4c'); r(c, 0, 0, 1, 16, '#2e1c4c'); r(c, 0, 0, 1, 1, '#8a6a1c'); r(c, 8, 8, 1, 1, '#5a3a7c');
};
export const tileClubWallFace: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#3a0a4a'); r(c, 0, 0, 16, 2, '#ffd23e'); r(c, 0, 2, 16, 1, '#8a6a1c');
  for (let x = 0; x < 16; x += 4) { r(c, x + 1, 5, 2, 8, '#5a1470'); r(c, x + 1, 5, 2, 1, '#ff5ad1'); }
  r(c, 0, 14, 16, 2, '#24062f');
};
export const tileWall: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#2b1d3a'); r(c, 0, 0, 16, 1, '#3d2b52'); r(c, 0, 0, 1, 16, '#3d2b52'); r(c, 15, 0, 1, 16, '#1d1228'); r(c, 0, 15, 16, 1, '#1d1228');
};
export const tileWallFace: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#4a2f66'); r(c, 0, 0, 16, 2, '#c9a23a'); r(c, 0, 2, 16, 1, '#8a6a1c');
  for (let x = 1; x < 16; x += 5) r(c, x, 5, 3, 8, '#5a3a7c');
  r(c, 0, 14, 16, 2, '#24162f');
};
export const tileBath: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#d6e6ee'); r(c, 0, 0, 8, 8, '#9fc4d6'); r(c, 8, 8, 8, 8, '#9fc4d6');
  r(c, 0, 7, 16, 1, '#86a8b8'); r(c, 7, 0, 1, 16, '#86a8b8'); r(c, 0, 15, 16, 1, '#86a8b8'); r(c, 15, 0, 1, 16, '#86a8b8');
};
export const tileWrap: Painter = (c) => {
  r(c, 0, 0, 16, 16, '#05030a'); r(c, 1, 1, 14, 14, '#0e2a3a'); r(c, 3, 3, 10, 10, '#12506a'); r(c, 5, 5, 6, 6, '#2ee6d6'); r(c, 7, 7, 2, 2, '#ffffff');
};
export const tileTable: Painter = (c) => {
  r(c, 0, 1, 16, 12, '#5a3516'); r(c, 1, 2, 14, 10, '#1f7a43'); r(c, 2, 3, 12, 8, '#2a9a57');
  r(c, 4, 5, 2, 3, '#f2f2f2'); r(c, 7, 6, 2, 2, '#e03a3a'); r(c, 10, 5, 2, 2, '#2a2a33');
  r(c, 0, 13, 16, 3, '#3a210c');
};

// ------------------------------------------------------------------ props

export const slotGear: Painter = outlined(20, 34, (c) => {
  r(c, 2, 6, 16, 26, '#b8232f'); r(c, 2, 6, 16, 2, '#ffd23e'); r(c, 2, 30, 16, 2, '#6a1018');
  r(c, 4, 1, 12, 5, '#ffd23e'); r(c, 5, 2, 10, 3, '#2a0a10'); r(c, 6, 3, 2, 1, '#ff5a5a'); r(c, 9, 3, 2, 1, '#ffe14a'); r(c, 12, 3, 2, 1, '#5af0ff');
  r(c, 4, 10, 12, 9, '#0c0810'); r(c, 5, 11, 3, 7, '#f6f0e0'); r(c, 9, 11, 3, 7, '#f6f0e0'); r(c, 13, 11, 2, 7, '#f6f0e0');
  r(c, 6, 13, 1, 3, '#c22'); r(c, 10, 13, 1, 3, '#c22'); r(c, 13, 13, 1, 3, '#c22');
  r(c, 4, 21, 12, 3, '#ffd23e'); r(c, 6, 22, 8, 1, '#8a6a1c'); r(c, 5, 26, 10, 3, '#2a0a10');
  r(c, 18, 10, 1, 8, '#c8c8d0'); r(c, 17, 8, 3, 3, '#ff3b3b');
});
export const slotDecor: Painter = outlined(18, 28, (c) => {
  r(c, 1, 3, 16, 24, '#3b2f8a'); r(c, 1, 3, 16, 2, '#7d6cff'); r(c, 3, 7, 12, 8, '#0c0810');
  r(c, 4, 8, 3, 6, '#5af0ff'); r(c, 8, 8, 3, 6, '#ff5ad1'); r(c, 12, 8, 2, 6, '#ffe14a');
  r(c, 3, 17, 12, 2, '#7d6cff'); r(c, 4, 21, 10, 4, '#1c1640'); r(c, 5, 1, 8, 2, '#ff5ad1');
});
export const cashierBooth: Painter = outlined(66, 40, (c) => {
  r(c, 1, 14, 64, 24, '#5a3516'); r(c, 1, 14, 64, 3, '#c9a23a'); r(c, 3, 20, 60, 16, '#3a210c');
  r(c, 1, 1, 64, 13, '#1c1420');
  // sign
  r(c, 12, 2, 42, 9, '#ffd23e'); r(c, 13, 3, 40, 7, '#2a0a10');
  pixelText(c, 'CASHIER', 20, 4, '#ffe14a');
  // bars + cashier
  r(c, 26, 16, 14, 4, '#f0c8a0'); r(c, 25, 15, 16, 2, '#35d455'); r(c, 29, 18, 1, 1, '#1a1020'); r(c, 36, 18, 1, 1, '#1a1020');
  r(c, 22, 20, 22, 6, '#f2f2f2'); r(c, 30, 20, 6, 6, '#111');
  for (let x = 20; x <= 46; x += 4) r(c, x, 14, 1, 12, '#c9a23a');
  r(c, 18, 26, 30, 2, '#c9a23a');
  // chip stacks on the counter
  r(c, 6, 22, 4, 4, '#e03a3a'); r(c, 6, 23, 4, 1, '#fff'); r(c, 11, 21, 4, 5, '#2fae4f'); r(c, 11, 23, 4, 1, '#fff');
  r(c, 52, 22, 4, 4, '#2a2a33'); r(c, 52, 23, 4, 1, '#fff'); r(c, 57, 20, 4, 6, '#8a3fd6'); r(c, 57, 22, 4, 1, '#fff');
});
export const elevator = (open: boolean): Painter => (c) => {
  r(c, 0, 0, 16, 16, '#c9a23a'); r(c, 1, 1, 14, 15, '#8a6a1c');
  if (open) { r(c, 2, 3, 12, 13, '#fff4c2'); r(c, 4, 5, 8, 11, '#ffe14a'); r(c, 7, 1, 2, 1, '#35d455'); }
  else { r(c, 2, 3, 6, 13, '#b0b0c0'); r(c, 8, 3, 6, 13, '#9a9aac'); r(c, 7, 3, 1, 13, '#3a3a4a'); r(c, 7, 1, 2, 1, '#ff3b3b'); }
};
export const arrivalPad: Painter = (c) => {
  r(c, 1, 1, 14, 14, '#3d0f22'); r(c, 2, 2, 12, 12, '#c9a23a'); r(c, 3, 3, 10, 10, '#5a1730');
  r(c, 7, 4, 2, 8, '#c9a23a'); r(c, 5, 6, 6, 1, '#c9a23a'); r(c, 6, 5, 4, 1, '#c9a23a');
};
export const blackjackTable: Painter = outlined(36, 24, (c) => {
  // half-moon green felt table with cards and chips
  r(c, 3, 3, 30, 3, '#5a3516'); r(c, 2, 6, 32, 9, '#5a3516'); r(c, 4, 15, 28, 3, '#5a3516'); r(c, 8, 18, 20, 2, '#5a3516');
  r(c, 4, 5, 28, 9, '#1f7a43'); r(c, 6, 14, 24, 3, '#1f7a43'); r(c, 10, 17, 16, 1, '#1f7a43');
  r(c, 5, 6, 26, 1, '#2a9a57');
  for (const x of [8, 15, 22]) { r(c, x, 8, 4, 5, '#f6f0e0'); r(c, x + 1, 9, 1, 1, x === 15 ? '#111' : '#c22'); r(c, x + 2, 11, 1, 1, x === 15 ? '#111' : '#c22'); }
  r(c, 27, 9, 3, 3, '#e03a3a'); r(c, 27, 10, 3, 1, '#fff'); r(c, 5, 9, 2, 3, '#2a2a33');
  r(c, 12, 20, 12, 3, '#3a210c');
});
export const bossSign: Painter = outlined(14, 14, (c) => {
  r(c, 1, 1, 12, 12, '#7a0f1c'); r(c, 4, 3, 6, 5, '#f2f2f2'); r(c, 3, 4, 8, 3, '#f2f2f2'); r(c, 5, 8, 4, 2, '#f2f2f2');
  r(c, 4, 5, 2, 2, '#111'); r(c, 8, 5, 2, 2, '#111'); r(c, 6, 9, 1, 1, '#111'); r(c, 8, 9, 1, 1, '#111'); r(c, 5, 11, 4, 1, '#ffd23e');
});
export const clubSign: Painter = outlined(54, 11, (c) => {
  r(c, 1, 1, 52, 9, '#1a0f2e'); r(c, 1, 1, 52, 1, '#ff5ad1'); r(c, 1, 9, 52, 1, '#ff5ad1');
  pixelText(c, 'BALLERS CLUB', 4, 3, '#ffd23e');
});
export const bathSign: Painter = outlined(14, 12, (c) => {
  r(c, 1, 1, 12, 10, '#2a6cff'); r(c, 3, 2, 2, 2, '#fff'); r(c, 3, 5, 2, 5, '#fff'); r(c, 9, 2, 2, 2, '#fff'); r(c, 8, 5, 4, 3, '#fff'); r(c, 9, 8, 2, 2, '#fff'); r(c, 6, 2, 1, 8, '#fff');
});
export const sink: Painter = outlined(18, 18, (c) => {
  r(c, 1, 6, 16, 10, '#f2f2f2'); r(c, 3, 8, 12, 5, '#9fc4d6'); r(c, 8, 3, 2, 4, '#c8c8d0'); r(c, 7, 3, 4, 1, '#c8c8d0'); r(c, 1, 14, 16, 2, '#c8c8d0');
});

// ------------------------------------------------------------------ small things

export const chip = (color: number): Painter => outlined(9, 9, (c) => {
  r(c, 2, 1, 5, 7, color); r(c, 1, 2, 7, 5, color);
  r(c, 4, 1, 1, 1, '#fff'); r(c, 4, 7, 1, 1, '#fff'); r(c, 1, 4, 1, 1, '#fff'); r(c, 7, 4, 1, 1, '#fff');
  r(c, 3, 3, 3, 3, 'rgba(255,255,255,0.35)');
}, '#0a0610');
export const bullet: Painter = (c) => { r(c, 0, 0, 6, 3, '#ffe14a'); r(c, 4, 0, 2, 3, '#fff'); r(c, 0, 1, 2, 1, '#ff9a2e'); };
export const coin: Painter = outlined(7, 7, (c) => { r(c, 2, 1, 3, 5, '#ffd23e'); r(c, 1, 2, 5, 3, '#ffd23e'); r(c, 3, 2, 1, 3, '#8a6a1c'); });
export const dice: Painter = outlined(9, 9, (c) => { r(c, 1, 1, 7, 7, '#f6f0e0'); r(c, 2, 2, 1, 1, '#c22'); r(c, 6, 6, 1, 1, '#c22'); r(c, 4, 4, 1, 1, '#c22'); r(c, 6, 2, 1, 1, '#c22'); r(c, 2, 6, 1, 1, '#c22'); });
export const champagne: Painter = (c) => { r(c, 1, 0, 4, 6, 'rgba(255,240,170,0.9)'); r(c, 0, 1, 6, 4, 'rgba(255,240,170,0.9)'); r(c, 2, 2, 1, 1, '#fff'); };
export const card: Painter = outlined(7, 9, (c) => { r(c, 1, 1, 5, 7, '#f6f0e0'); r(c, 2, 2, 1, 1, '#c8202e'); r(c, 4, 6, 1, 1, '#c8202e'); r(c, 3, 4, 1, 1, '#c8202e'); });
export const cork: Painter = outlined(8, 8, (c) => { r(c, 2, 1, 4, 6, '#c8a070'); r(c, 1, 2, 6, 4, '#c8a070'); r(c, 2, 2, 2, 1, '#e8c8a0'); r(c, 2, 5, 4, 1, '#8a6a40'); });
export const pill: Painter = outlined(9, 6, (c) => { r(c, 1, 1, 4, 4, '#ff5a7a'); r(c, 5, 1, 3, 4, '#f6f0e0'); r(c, 2, 1, 2, 1, '#ffa0b4'); });
export const curse: Painter = (c) => { r(c, 3, 0, 5, 11, '#b04dff'); r(c, 0, 3, 11, 5, '#b04dff'); r(c, 2, 2, 7, 7, '#8a2be0'); r(c, 4, 4, 3, 3, '#f0d0ff'); };
export const shell: Painter = outlined(9, 9, (c) => { r(c, 2, 1, 5, 7, '#35d455'); r(c, 1, 2, 7, 5, '#35d455'); r(c, 3, 3, 3, 3, '#f2f2f2'); r(c, 4, 1, 1, 1, '#f2f2f2'); r(c, 4, 7, 1, 1, '#f2f2f2'); r(c, 1, 4, 1, 1, '#f2f2f2'); r(c, 7, 4, 1, 1, '#f2f2f2'); });
export const rail: Painter = (c) => { r(c, 0, 1, 16, 3, '#2ee6d6'); r(c, 2, 0, 12, 5, 'rgba(46,230,214,0.5)'); r(c, 4, 2, 12, 1, '#ffffff'); };
export const playerCard: Painter = outlined(8, 6, (c) => { r(c, 1, 1, 6, 4, '#f6f0e0'); r(c, 2, 2, 1, 1, '#2a2a33'); r(c, 5, 3, 1, 1, '#2a2a33'); });
export const reflectOrb: Painter = (c) => { r(c, 2, 0, 6, 10, '#ffd23e'); r(c, 0, 2, 10, 6, '#ffd23e'); r(c, 3, 3, 4, 4, '#fff'); };
export const ammoBox: Painter = outlined(12, 10, (c) => { r(c, 1, 2, 10, 7, '#4a6a2e'); r(c, 1, 2, 10, 2, '#6a8f42'); r(c, 3, 5, 1, 3, '#ffe14a'); r(c, 5, 5, 1, 3, '#ffe14a'); r(c, 7, 5, 1, 3, '#ffe14a'); });
export const heart: Painter = outlined(11, 10, (c) => { r(c, 1, 2, 4, 3, '#ff4a6a'); r(c, 6, 2, 4, 3, '#ff4a6a'); r(c, 2, 1, 2, 1, '#ff4a6a'); r(c, 7, 1, 2, 1, '#ff4a6a'); r(c, 2, 5, 7, 1, '#ff4a6a'); r(c, 3, 6, 5, 1, '#ff4a6a'); r(c, 4, 7, 3, 1, '#ff4a6a'); r(c, 5, 8, 1, 1, '#ff4a6a'); r(c, 2, 2, 1, 1, '#fff'); });

/** Guns are drawn in light grey so the game can tint them with the rarity colour. */
export const gun = (base: string, chippy = false): Painter => outlined(18, 11, (c) => {
  const body = '#e8e8e8', dark = '#a8a8a8';
  if (base === 'pistol') { r(c, 3, 2, 10, 3, body); r(c, 3, 5, 3, 4, dark); r(c, 7, 5, 2, 1, dark); }
  else if (base === 'revolver') { r(c, 3, 2, 12, 2, body); r(c, 5, 2, 4, 4, dark); r(c, 3, 4, 3, 5, dark); r(c, 14, 1, 1, 1, body); }
  else if (base === 'smg') { r(c, 2, 2, 13, 3, body); r(c, 3, 5, 2, 4, dark); r(c, 8, 5, 2, 5, dark); r(c, 1, 3, 2, 3, dark); }
  else if (base === 'rifle') { r(c, 1, 3, 16, 2, body); r(c, 1, 3, 4, 4, dark); r(c, 7, 5, 2, 4, dark); r(c, 11, 5, 1, 3, dark); r(c, 9, 1, 4, 1, dark); r(c, 16, 2, 1, 4, dark); }
  else if (base === 'launcher') { r(c, 2, 1, 13, 5, body); r(c, 13, 0, 3, 7, dark); r(c, 4, 6, 2, 4, dark); r(c, 8, 6, 2, 3, dark); r(c, 3, 2, 8, 1, dark); }
  else if (base === 'cards') { r(c, 3, 3, 9, 3, body); r(c, 3, 6, 3, 4, dark); r(c, 11, 1, 5, 7, body); r(c, 12, 2, 3, 5, dark); r(c, 13, 3, 1, 3, body); }
  else if (base === 'rail') { r(c, 1, 2, 16, 1, body); r(c, 1, 6, 16, 1, body); r(c, 1, 3, 6, 3, dark); r(c, 8, 4, 8, 1, body); r(c, 3, 7, 2, 3, dark); r(c, 7, 3, 1, 3, body); r(c, 11, 3, 1, 3, dark); r(c, 14, 3, 1, 3, dark); }
  else if (base === 'saw') { r(c, 1, 5, 8, 3, body); r(c, 2, 8, 2, 2, dark); r(c, 9, 1, 7, 9, body); r(c, 8, 3, 9, 5, body); r(c, 10, 3, 5, 5, dark); r(c, 12, 5, 1, 1, body); r(c, 9, 1, 1, 1, dark); r(c, 15, 9, 1, 1, dark); }
  else if (base === 'bubbly') { r(c, 1, 4, 9, 5, body); r(c, 2, 6, 5, 2, dark); r(c, 10, 5, 3, 3, body); r(c, 13, 4, 4, 5, dark); r(c, 14, 5, 3, 3, body); r(c, 4, 9, 2, 1, dark); }
  else if (base === 'mic') { r(c, 1, 5, 9, 2, dark); r(c, 1, 6, 9, 1, body); r(c, 10, 3, 6, 6, body); r(c, 11, 2, 4, 8, body); r(c, 11, 4, 1, 1, dark); r(c, 13, 4, 1, 1, dark); r(c, 12, 6, 1, 1, dark); r(c, 14, 6, 1, 1, dark); r(c, 11, 8, 3, 1, dark); }
  else if (base === 'blaster') { r(c, 1, 3, 12, 5, body); r(c, 13, 2, 2, 7, dark); r(c, 15, 4, 2, 3, body); r(c, 3, 8, 3, 2, dark); r(c, 4, 1, 5, 2, dark); r(c, 5, 5, 5, 1, dark); }
  else { r(c, 1, 3, 16, 2, body); r(c, 1, 5, 5, 2, dark); r(c, 1, 3, 3, 5, '#c8a070'); r(c, 9, 5, 4, 1, dark); }
  if (chippy) {
    // "made of chips": poker chip edge marks all over it
    const img = c.getImageData(0, 0, 18, 11);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 18; x++) {
      const i = (y * 18 + x) * 4;
      if (img.data[i + 3] === 0) continue;
      const green = (x + y * 2) % 4 < 2;
      img.data[i] = green ? 0x35 : 0xff; img.data[i + 1] = green ? 0xd4 : 0xff; img.data[i + 2] = green ? 0x55 : 0xff;
    }
    c.putImageData(img, 0, 0);
  }
});

export const shadow: Painter = (c) => { c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.ellipse(8, 4, 8, 4, 0, 0, Math.PI * 2); c.fill(); };
export const glow: Painter = (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
};
export const pixel: Painter = (c) => r(c, 0, 0, 2, 2, '#fff');
