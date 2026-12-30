import { describe, expect, it } from 'vitest';
import { isKnownMetro } from '../src/data/metros';
import { SAMPLE_NOTICE, sampleOffers } from '../src/data/samples';
import { careerScore } from '../src/engine/career';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, MAX_OFFERS } from '../src/engine/defaults';
import { isValidYearPercents } from '../src/engine/vesting';

/**
 * The demo offers must stay valid and clearly fictional.
 * Run with PRINT=1 to see the sample numbers:  PRINT=1 npx vitest run tests/samples.test.ts
 */
describe('fictional sample offers', () => {
  const offers = sampleOffers();

  it('are labelled as fictional', () => {
    expect(SAMPLE_NOTICE).toMatch(/fictional/i);
    expect(SAMPLE_NOTICE).toMatch(/do not exist/i);
  });

  it('fill the board without exceeding it, each with a known metro and a complete rating', () => {
    expect(offers.length).toBeGreaterThanOrEqual(2);
    expect(offers.length).toBeLessThanOrEqual(MAX_OFFERS);
    expect(new Set(offers.map((o) => o.id)).size).toBe(offers.length);
    for (const o of offers) {
      expect(isKnownMetro(o.metroId), o.company).toBe(true);
      expect(careerScore(o.ratings, DEFAULT_SETTINGS.weights).score).not.toBeNull();
      if (o.equity.yearPercents) expect(isValidYearPercents(o.equity)).toBe(true);
    }
  });

  it('produce finite, positive results in every scenario', () => {
    for (const o of offers) {
      for (const scenario of ['down', 'base', 'up'] as const) {
        const r = computeOffer(o, DEFAULT_SETTINGS, scenario);
        for (const y of r.years) {
          expect(Number.isFinite(y.afterTax)).toBe(true);
          expect(y.afterTax).toBeGreaterThan(0);
          expect(y.totalComp).toBeGreaterThanOrEqual(y.afterTax);
        }
      }
    }
  });

  it('prints a summary when asked', () => {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    if (env?.PRINT !== '1') return;
    const f = (n: number) => Math.round(n).toLocaleString('en-US').padStart(9);
    for (const scenario of ['down', 'base', 'up'] as const) {
      console.log(`\n=== ${scenario} ===`);
      for (const o of offers) {
        const r = computeOffer(o, DEFAULT_SETTINGS, scenario);
        console.log(o.company.padEnd(22), o.metroId.padEnd(14), 'score', careerScore(o.ratings, DEFAULT_SETTINGS.weights).score?.toFixed(1));
        for (const y of r.years) {
          console.log(`  Y${y.year} TC${f(y.totalComp)} eq${f(y.equity)} afterTax${f(y.afterTax)} power${f(y.purchasingPower)} left${f(y.leftOver)} tax${f(y.tax.total)}`);
        }
        console.log(`  4y TC${f(r.totals.totalComp)} afterTax${f(r.totals.afterTax)} power${f(r.totals.purchasingPower)} left${f(r.totals.leftOver)}  avg/yr TC${f(r.totals.totalComp / 4)} AT${f(r.totals.afterTax / 4)} PP${f(r.totals.purchasingPower / 4)} LO${f(r.totals.leftOver / 4)}`);
      }
    }
  });
});
