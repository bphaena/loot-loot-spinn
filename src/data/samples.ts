// FREE SAMPLES from the wellness clinic. Mostly good for you.
export interface Sample { id: string; w: number; time: number; good: boolean; label: string }
export const SAMPLES: Sample[] = [
  { id: 'strong', w: 4, time: 25, good: true, label: 'YOU FEEL STRONG (+50% damage)' },
  { id: 'fast', w: 4, time: 25, good: true, label: 'EVERYTHING IS SO SLOW (+speed, +fire rate)' },
  { id: 'heal', w: 3, time: 1, good: true, label: 'YOU CANNOT FEEL YOUR FACE (+40% health)' },
  { id: 'weak', w: 1.5, time: 12, good: false, label: 'YOUR ARMS ARE NOODLES (-25% damage)' },
  { id: 'woozy', w: 1.5, time: 12, good: false, label: 'WOOZY (-20% speed)' },
];
export const sampleById = (id: string): Sample | undefined => SAMPLES.find((s) => s.id === id);
