// The band. Every tune is a few chords plus little patterns for bass, melody and drums, played live by the
// browser (no music files). A pattern is 16 steps long, one bar:
//   bass:  r = root, 5 = fifth, o = octave up, t = third, . = rest
//   lead:  0-6 = notes of the chord going up, . = rest
//   kick / snare / hat: x = hit

import { audio } from './loader';

interface Tune {
  bpm: number; swing?: number;
  root: number; // midi note
  chords: [number, string][]; // semitones above the root, and the kind of chord; one per bar
  bass: string[]; lead: string[]; // cycled bar by bar
  kick: string; snare: string; hat: string;
  bassWave?: OscillatorType; leadWave?: OscillatorType; pad?: number; leadVol?: number; bassVol?: number;
}
const KINDS: Record<string, number[]> = { M: [0, 4, 7, 12, 16, 19, 24], m: [0, 3, 7, 12, 15, 19, 24], '7': [0, 4, 7, 10, 12, 16, 22], m7: [0, 3, 7, 10, 12, 15, 22], d: [0, 3, 6, 9, 12, 15, 18], M7: [0, 4, 7, 11, 12, 16, 23] };

const TUNES: Record<string, Tune> = {
  // rain, neon, a sad little walk
  alley: { bpm: 74, swing: 0.2, root: 45, chords: [[0, 'm7'], [5, 'm7'], [8, 'M7'], [7, '7']], bass: ['r.....5...o.....'], lead: ['....4...3...2...', '......5.4.....2.', '....4...6.......', '..3...2...1.....'], kick: 'x.......x.......', snare: '............x...', hat: '....x...x...x..x', pad: 0.03, leadWave: 'triangle' },
  // casino lounge swing
  lounge: { bpm: 118, swing: 0.3, root: 43, chords: [[0, 'm7'], [5, '7'], [10, 'M7'], [3, 'M7'], [8, 'M7'], [2, 'd'], [7, '7'], [0, 'm7']], bass: ['r...t...5...o...', 'r...5...t...5...'], lead: ['..4...5.6...4...', '..3.4...2.......', '4...5.4...3.....', '......2.3.4.....'], kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x.x.x...x.x.', pad: 0.022, leadWave: 'triangle' },
  // shiny shop jingle
  gift: { bpm: 126, root: 48, chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], bass: ['r...5...r...5...'], lead: ['0.2.3.4.3.2.3...', '4.3.2.3.2.0.2...', '0.2.4.5.4.3.2...', '3.3.4.4.2.2.3...'], kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: '..x...x...x...x.', leadWave: 'square', leadVol: 0.035 },
  // pan pipes and suspicion
  spa: { bpm: 84, root: 45, chords: [[0, 'M7'], [2, 'm7'], [9, 'm7'], [5, 'M7']], bass: ['r.......5.......', 'r.....5.........'], lead: ['4.....5...6.....', '....3...4.......', '6...5...3.......', '..2...3...4.....'], kick: 'x.........x.....', snare: '........x.......', hat: '....x.......x...', pad: 0.04, leadWave: 'sine', leadVol: 0.09 },
  disco: { bpm: 122, root: 45, chords: [[0, 'm7'], [0, 'm7'], [5, 'm7'], [5, 'm7'], [8, 'M'], [10, 'M'], [0, 'm7'], [7, '7']], bass: ['r.o.r.o.r.o.r.o.', 'r.o.r.o.t.o.5.o.'], lead: ['4..4..5...4.3...', '....6..5..4.....', '4..4..5...6.5...', '..3...4...3.2...'], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bassWave: 'sawtooth', leadWave: 'sawtooth', leadVol: 0.03, pad: 0.02 },
  lounge2: { bpm: 104, swing: 0.28, root: 41, chords: [[0, 'm7'], [8, 'M7'], [5, 'm7'], [7, '7']], bass: ['r..r..5...o...5.', 'r..r..o...5...t.'], lead: ['......4.5.6.5...', '..4.....3.......', '......5.4.3.4...', '..6...5...4.2...'], kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', pad: 0.028, leadWave: 'triangle' },
  // a waiting room that is watching you
  clinic: { bpm: 110, root: 47, chords: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'd']], bass: ['r..r....r..r..5.'], lead: ['4...4...4...5...', '6.5.4.......3...', '4...4...5...4...', '2...3...6.......'], kick: 'x.......x..x....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bassWave: 'square', leadWave: 'sine', leadVol: 0.08, bassVol: 0.05 },
  magic: { bpm: 132, swing: 0.15, root: 44, chords: [[0, 'm'], [7, '7'], [0, 'm'], [5, 'm'], [0, 'm'], [6, 'd'], [7, '7'], [7, '7']], bass: ['r...5...r...5...'], lead: ['0.2.3.2.4.3.2...', '3.2.1.2.3.......', '4.5.4.3.2.3.2.0.', '......3.4.5.....'], kick: 'x.......x.......', snare: '....x..x....x...', hat: '..x...x...x...x.', leadWave: 'triangle', leadVol: 0.075, pad: 0.02 },
  vault: { bpm: 96, root: 38, chords: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M']], bass: ['r.r...r.r.r...5.', 'r.r...r.o.r...5.'], lead: ['........4.......', '....5.....4.....', '........6...5...', '4...............'], kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxxx', bassWave: 'sawtooth', leadWave: 'square', leadVol: 0.03 },
  rest: { bpm: 100, swing: 0.32, root: 48, chords: [[0, 'M7'], [9, 'm7'], [2, 'm7'], [7, '7']], bass: ['r...t...5...t...'], lead: ['..4...3...2.....', '......4.5.4.....', '..3...4...5.....', '....4...2.......'], kick: 'x.......x.......', snare: '....x.......x...', hat: 'x..xx..xx..xx..x', pad: 0.032, leadWave: 'sine', leadVol: 0.08 },
  // runaway cart
  coaster: { bpm: 156, root: 45, chords: [[0, 'm'], [10, 'M'], [8, 'M'], [7, '7']], bass: ['r.rr.r.rr.rr.5.5'], lead: ['4.4.5.4.3.4.....', '3.3.4.3.2.3.....', '4.4.5.6.5.4.3.4.', '5...4...3...4...'], kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bassWave: 'sawtooth', leadWave: 'square', leadVol: 0.04 },
  // somebody big has noticed you
  boss: { bpm: 148, root: 40, chords: [[0, 'm'], [0, 'm'], [1, 'M'], [0, 'm'], [0, 'm'], [6, 'd'], [8, 'M'], [7, '7']], bass: ['r.rr.r.rr.rr.r.r', 'r.rr.r.ro.rr.5.r'], lead: ['4.....5.4...3...', '......6.5.4.3.4.', '5...4...5...6...', '4.3.2...........'], kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bassWave: 'sawtooth', leadWave: 'sawtooth', leadVol: 0.035, pad: 0.015 },
  // him
  boss0: { bpm: 164, root: 38, chords: [[0, 'm'], [8, 'M'], [5, 'm'], [7, '7'], [0, 'm'], [3, 'M'], [6, 'd'], [7, '7']], bass: ['r.r.o.r.r.r.o.5.', 'r.r.o.r.5.5.t.5.'], lead: ['4.4.4.5.6.5.4.3.', '4...5...6...5...', '3.3.3.4.5.4.3.2.', '3.4.5.6.5.4.3.2.'], kick: 'x...x...x...x...', snare: '....x..x....x.xx', hat: 'xxxxxxxxxxxxxxxx', bassWave: 'sawtooth', leadWave: 'square', leadVol: 0.04, pad: 0.018 },
};

let on = true, id = '', bar = 0, stepI = 0, next = 0, timer = 0;
let bus: GainNode | null = null, soft: BiquadFilterNode | null = null, ducked = false;

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function blip(ac: AudioContext, wave: OscillatorType, midi: number, t: number, dur: number, vol: number): void {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = wave; o.frequency.value = freq(midi);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(soft!); o.start(t); o.stop(t + dur + 0.02);
}
function noise(ac: AudioContext, buf: AudioBuffer, t: number, dur: number, vol: number, high: number): void {
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = buf; f.type = 'highpass'; f.frequency.value = high;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(soft!); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}

function tick(): void {
  const a = audio();
  if (!a || !on || !id || a.ac.state !== 'running') return;
  const { ac, master, noise: buf } = a;
  if (!bus) {
    bus = ac.createGain(); soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 9000;
    soft.connect(bus); bus.connect(master); bus.gain.value = 0.8;
  }
  const tune = TUNES[id], s16 = 60 / tune.bpm / 4;
  if (next < ac.currentTime) next = ac.currentTime + 0.06;
  while (next < ac.currentTime + 0.25) {
    const [up, kind] = tune.chords[bar % tune.chords.length], notes = KINDS[kind], base = tune.root + up;
    const t = next + (stepI % 2 ? s16 * (tune.swing ?? 0) : 0);
    const b = tune.bass[bar % tune.bass.length][stepI], l = tune.lead[bar % tune.lead.length][stepI];
    if (b !== '.') blip(ac, tune.bassWave ?? 'triangle', base + (b === '5' ? 7 : b === 'o' ? 12 : b === 't' ? notes[1] : 0), t, s16 * 2.4, tune.bassVol ?? (tune.bassWave && tune.bassWave !== 'triangle' ? 0.055 : 0.14));
    if (l !== '.') blip(ac, tune.leadWave ?? 'square', base + 12 + notes[+l], t, s16 * 3, tune.leadVol ?? 0.06);
    if (tune.pad && stepI === 0) for (const k of [1, 2, 3]) blip(ac, 'triangle', base + 12 + notes[k], t, s16 * 15, tune.pad);
    if (tune.kick[stepI] === 'x') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); g.connect(soft!); o.start(t); o.stop(t + 0.18); }
    if (tune.snare[stepI] === 'x') noise(ac, buf, t, 0.11, 0.07, 1400);
    if (tune.hat[stepI] === 'x') noise(ac, buf, t, 0.035, 0.022, 7000);
    next += s16;
    if (++stepI >= 16) { stepI = 0; bar++; }
  }
}

/** Which tune should be playing right now. Safe to call every frame. */
export function setMusic(want: string): void {
  if (!timer) timer = window.setInterval(tick, 60);
  if (want === id) return;
  id = TUNES[want] ? want : ''; bar = 0; stepI = 0; next = 0;
}
/** At a machine the band moves to the next room: quieter and muffled. */
export function duckMusic(yes: boolean): void {
  const a = audio();
  if (yes === ducked || !bus || !soft || !a) return;
  ducked = yes;
  bus.gain.linearRampToValueAtTime(yes ? 0.42 : 0.8, a.ac.currentTime + 0.3);
  soft.frequency.linearRampToValueAtTime(yes ? 750 : 9000, a.ac.currentTime + 0.3);
}
export function musicOn(yes: boolean): void { on = yes; }
