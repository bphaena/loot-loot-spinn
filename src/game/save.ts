// What this browser remembers between runs: records, and which one-time hints have been seen.
const KEY = 'lls-save-2';
interface Save { best: Record<string, number>; runs: number; wins: number; hints: string[]; intro: boolean; ride: number }
const fresh = (): Save => ({ best: {}, runs: 0, wins: 0, hints: [], intro: false, ride: 0 });
let data: Save;
try { data = { ...fresh(), ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>) }; } catch { data = fresh(); }
export const save = data;
export function store(): void { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage is off: the game still works, it just forgets */ } }
/** True the first time ever for each id. */
export function firstTime(id: string): boolean {
  if (data.hints.includes(id)) return false;
  data.hints.push(id); store();
  return true;
}
