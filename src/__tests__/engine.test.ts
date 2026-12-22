import { describe, expect, it } from 'vitest';
import { years, printed } from '../data/cdm';
import { derive } from '../engine/derive';
import { crossChecks } from '../engine/checks';
import { assess } from '../engine/score';
import { defaultAssumptions, project } from '../engine/projection';

describe('CDM spread', () => {
  it('ties every year to the printed statements', () => {
    for (const y of years) {
      const d = derive(y);
      const p = printed[y.fy];
      expect(d.revenue).toBe(p.revenue);
      expect(Math.round(d.pbt)).toBe(p.pbt);
      expect(Math.round(d.pat)).toBe(p.pat);
      expect(d.totalAssets).toBe(p.totalAssets);
      expect(d.equity).toBe(p.totalEquity);
      expect(d.totalLiabilities).toBe(p.totalLiabilities);
    }
  });
  it('closes every cash flow', () => {
    const fails = crossChecks(years, printed).filter((c) => c.id === 'cash_close' && c.status !== 'pass');
    expect(fails).toEqual([]);
  });
  it('scores and projects', () => {
    const a = assess(years);
    expect(a.score).toBeGreaterThan(0);
    const p = project(years, defaultAssumptions(years));
    expect(p).toHaveLength(5);
  });
});
