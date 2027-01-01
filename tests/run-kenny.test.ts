// A bot plays whole runs as Kenny: nothing in the climb can leave you stuck.
import { describe, expect, it } from 'vitest';
import { playRun } from './bot';

describe('whole runs as Kenny', () => {
  it('a player who cannot die always reaches the roof, and can keep climbing past it', () => {
    const r = playRun(1, { skill: 0.9, classId: 'kenny', unkillable: true, fast: true, minutes: 120, until: 14 });
    if (r.w.floorIndex < 13) console.log(r.line + '\n' + r.log.slice(-3).join('\n'));
    expect(r.w.beaten).toBeGreaterThan(0);
    expect(r.w.floorIndex).toBeGreaterThanOrEqual(13);
  }, 300000);
});
