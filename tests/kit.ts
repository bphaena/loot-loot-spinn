// Little helpers the rule tests share.
import type { MachineKind } from '../src/data/machines';
import { newMachine } from '../src/sim/map';
import { createWorld, enterFloor, step, STEP } from '../src/sim/sim';
import { emptyInput, type InputCmd, type Machine, type Player, type Prop, type World } from '../src/sim/types';

export function run(w: World, seconds: number, input: (t: number) => Partial<InputCmd> = () => ({})): void {
  const n = Math.max(1, Math.round(seconds / STEP));
  for (let i = 0; i < n; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x + 100, aimY: w.players[0].y, ...input(i * STEP) } });
}
/** Standing at a machine of this kind, with money, on a floor with nobody else on it. */
export function atMachine(kind: MachineKind, seed = 1, floor = 0): { w: World; p: Player; prop: Prop; m: Machine } {
  const w = createWorld(seed);
  if (floor) enterFloor(w, floor);
  w.enemies.length = 0;
  const p = w.players[0], prop = w.floor.props.find((q) => q.machine)!;
  prop.machine = newMachine(kind);
  p.x = prop.x; p.y = prop.y + 50; p.chips = 1e6; p.menu = { kind: 'machine', propId: prop.id };
  return { w, p, prop, m: prop.machine };
}
/** Inside a boss room with the doors shut. */
export function bossFight(floor: number, theme: string, classId = 'slick', seed = 3): { w: World; p: Player; boss: World['enemies'][number] } {
  const w = createWorld(seed, [classId]);
  enterFloor(w, floor, theme);
  const p = w.players[0], br = w.floor.bossRoom!;
  p.maxHp = p.hp = 1e6; p.x = br.doorX; p.y = br.doorY - 150;
  run(w, 0.1);
  return { w, p, boss: w.enemies.find((e) => e.type === w.floor.def.boss)! };
}
