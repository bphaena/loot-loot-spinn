// The finishing pass. Every picture in the manifest is drawn small and chunky; this redraws it four times finer:
// stair-step edges become clean curves, and light from the top left gives everything a round, solid look.

type Px = Uint32Array;

/** Twice the detail: rounds off corners without inventing new colours (the old "Scale2x" rule). `wrap` = a tile that repeats. */
function twice(src: Px, w: number, h: number, wrap: boolean): Px {
  const out = new Uint32Array(w * h * 4), W = w * 2;
  const at = (x: number, y: number) => (wrap ? src[((y + h) % h) * w + ((x + w) % w)] : x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = src[y * w + x], a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), i = y * 2 * W + x * 2;
    const go = a !== d && c !== b;
    out[i] = go && c === a ? a : p; out[i + 1] = go && a === b ? b : p; out[i + W] = go && d === c ? c : p; out[i + W + 1] = go && b === d ? d : p;
  }
  return out;
}

/** How far inside the shape each pixel is, softly: a cheap stand-in for how much it bulges towards you. */
function bulge(a: Float32Array, w: number, h: number, r: number): Float32Array {
  let from = a, to = new Float32Array(w * h);
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
    const n = dx ? w : h, m = dx ? h : w, sx = dx ? 1 : w, sy = dx ? w : 1;
    for (let j = 0; j < m; j++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += k >= 0 && k < n ? from[j * sy + k * sx] : 0;
      for (let k = 0; k < n; k++) {
        to[j * sy + k * sx] = sum / (2 * r + 1);
        sum += (k + r + 1 < n ? from[j * sy + (k + r + 1) * sx] : 0) - (k - r >= 0 ? from[j * sy + (k - r) * sx] : 0);
      }
    }
    from = to; to = new Float32Array(w * h);
  }
  return from;
}

export type Finish = 'solid' | 'icon' | 'tile' | 'none';
/** What kind of finish a picture gets, by its key. */
export function finishFor(key: string): Finish {
  if (/^fx_|^prop_arrival|^prop_elevator/.test(key)) return 'none';
  if (key.startsWith('tile_')) return 'tile';
  if (/^icon_|^proj_|^chip_|^pick_/.test(key)) return 'icon';
  return 'solid';
}

export const FINER = 4;
export function finish(small: HTMLCanvasElement, how: Finish): HTMLCanvasElement {
  const w0 = small.width, h0 = small.height, w = w0 * FINER, h = h0 * FINER;
  const img = small.getContext('2d')!.getImageData(0, 0, w0, h0);
  const fine = twice(twice(new Uint32Array(img.data.buffer), w0, h0, how === 'tile'), w0 * 2, h0 * 2, how === 'tile');
  const out = new ImageData(new Uint8ClampedArray(fine.buffer as ArrayBuffer), w, h), d = out.data;
  if (how !== 'tile') {
    const alpha = new Float32Array(w * h), lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { alpha[i] = d[i * 4 + 3] / 255; lum[i] = alpha[i] * (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11); }
    const big = bulge(alpha, w, h, how === 'icon' ? 5 : 7), soft = bulge(lum, w, h, 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] < 0.5) continue;
      const g = (f: Float32Array, dx: number, dy: number, s: number) => { const X = x + dx * s, Y = y + dy * s; return X < 0 || Y < 0 || X >= w || Y >= h ? 0 : f[Y * w + X]; };
      // light comes from the top left
      const lit = (g(big, 1, 0, 2) - g(big, -1, 0, 2)) * 0.8 + (g(big, 0, 1, 2) - g(big, 0, -1, 2)) * 1.25;
      // edges between two colours get a small shadow underneath, so clothes and faces look layered
      const fold = Math.max(-26, Math.min(20, (g(soft, 0, 1, 2) - g(soft, 0, -1, 2)) * -0.35));
      const dark = lum[i] < 34, fall = how === 'solid' ? 0.07 - 0.19 * (y / h) : 0.03 - 0.08 * (y / h);
      const k = 1 + (dark ? 0.2 : 1) * (Math.max(-0.42, Math.min(0.5, lit * 1.5)) + fall), add = (dark ? 0 : fold) + (lit > 0.16 && !dark ? (lit - 0.16) * 130 : 0);
      for (let c = 0; c < 3; c++) d[i * 4 + c] = d[i * 4 + c] * k + add + (k < 1 && c === 2 ? (1 - k) * 22 : 0); // shadows lean blue
    }
  }
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  el.getContext('2d')!.putImageData(out, 0, 0);
  return el;
}
