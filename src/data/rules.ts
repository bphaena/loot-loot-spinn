// HOUSE RULES: in endless mode every fight floor bends one rule against you (like a boss blind).
export interface HouseRule { id: string; name: string; desc: string }
export const HOUSE_RULES: HouseRule[] = [
  { id: 'fast', name: 'HAPPY HOUR', desc: 'Everyone moves 30% faster' },
  { id: 'prices', name: 'SURGE PRICING', desc: 'Machines cost 60% more' },
  { id: 'noheal', name: 'NO FREE LUNCH', desc: 'Kills and hearts do not heal you' },
  { id: 'glass', name: 'MIND THE GLASS', desc: 'You take 40% more damage' },
  { id: 'crowd', name: 'FULL HOUSE', desc: 'Half again as many guests' },
  { id: 'elite', name: 'VIP NIGHT', desc: 'Three times the elites' },
  { id: 'tax', name: 'RESORT FEE', desc: 'You lose 1% of your chips every 5 seconds' },
  { id: 'tough', name: 'THICK SKIN', desc: 'Everyone has 35% more health' },
];
export const ruleById = (id: string): HouseRule | undefined => HOUSE_RULES.find((r) => r.id === id);
