// Turns the manifest into things Phaser and the speakers can use.

import Phaser from 'phaser';
import { finish, finishFor } from './finish';
import { IMAGES, SOUNDS, type SynthNote } from './manifest';

/** Call in a scene's preload(): queues any file-based images. */
export function preloadAssets(scene: Phaser.Scene): void {
  for (const [key, a] of Object.entries(IMAGES)) if (a.kind === 'file') scene.load.image(key, a.url);
  for (const [key, a] of Object.entries(SOUNDS)) if (a.kind === 'file') scene.load.audio(key, a.url);
}

/** Call in a scene's create(): paints every generated image into a texture. */
export function createAssets(scene: Phaser.Scene): void {
  for (const [key, a] of Object.entries(IMAGES)) {
    if (a.kind !== 'generated' || scene.textures.exists(key)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = a.w; canvas.height = a.h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    a.draw(ctx);
    const how = finishFor(key);
    if (how === 'none' || scene.game.renderer.type !== Phaser.WEBGL) { scene.textures.addCanvas(key, canvas); continue; }
    const tex = scene.textures.addCanvas(key, finish(canvas, how))!;
    // the picture is finer now, but everything else in the game still thinks of it as its old size
    tex.source[0].width = a.w; tex.source[0].height = a.h; tex.get().setSize(a.w, a.h);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR); tex.setWrap(Phaser.Textures.WrapMode.CLAMP_TO_EDGE);
  }
}

/** The raw picture behind an asset key (used to paint the floor). */
export function assetImage(scene: Phaser.Scene, key: string): CanvasImageSource {
  return scene.textures.get(key).getSourceImage() as CanvasImageSource;
}

// ---------------------------------------------------------------- sound

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
const lastPlayed: Record<string, number> = {};

export function unlockAudio(): void {
  try {
    if (!ac) {
      ac = new AudioContext();
      master = ac.createGain();
      master.gain.value = 0.6;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') void ac.resume();
  } catch { /* no sound available: the game still works */ }
}
/** Everything on -> music off -> everything off -> ... Returns 0, 1 or 2. */
let soundMode = 0;
export function cycleSound(): number { soundMode = (soundMode + 1) % 3; muted = soundMode === 2; return soundMode; }
/** For the band (music.ts). */
export const audio = (): { ac: AudioContext; master: GainNode; noise: AudioBuffer } | null => (ac && master && noiseBuf ? { ac, master, noise: noiseBuf } : null);

export function playSound(scene: Phaser.Scene, key: string): void {
  const a = SOUNDS[key];
  if (!a || muted) return;
  if (a.kind === 'file') { scene.sound.play(key); return; }
  if (!ac || !master || ac.state !== 'running') return;
  // don't stack the same sound many times in one instant
  const now = ac.currentTime;
  if (lastPlayed[key] !== undefined && now - lastPlayed[key] < 0.03) return;
  lastPlayed[key] = now;
  for (const note of a.notes) playNote(note, now);
}

function playNote(nt: SynthNote, now: number): void {
  if (!ac || !master) return;
  const t0 = now + (nt.at ?? 0);
  const g = ac.createGain();
  const vol = nt.vol ?? 0.2;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + nt.dur);
  g.connect(master);
  if (nt.wave === 'noise') {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.connect(g); src.start(t0); src.stop(t0 + nt.dur);
  } else {
    const o = ac.createOscillator();
    o.type = nt.wave;
    o.frequency.setValueAtTime(Math.max(1, nt.from), t0);
    if (nt.to && nt.to !== nt.from) o.frequency.exponentialRampToValueAtTime(Math.max(1, nt.to), t0 + nt.dur);
    o.connect(g); o.start(t0); o.stop(t0 + nt.dur + 0.02);
  }
}
