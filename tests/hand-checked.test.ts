import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankOffer } from '../src/engine/defaults';
import type { Offer, ScenarioKey } from '../src/engine/types';
import handChecked from './hand-checked-cases.json';

/**
 * Five end-to-end cases, worked out BY HAND by independent checkers who were
 * given only docs/METHOD.md and the official figures, and were not allowed to
 * run or read the engine. Their numbers are stored in hand-checked-cases.json
 * (with the written working) and must match the engine to the cent.
 * TESTS.md shows the working in full.
 */

const samples = sampleOffers();
const sample = (id: string): Offer => samples.find((o) => o.id === id) as Offer;

const CASES: Record<string, { offer: Offer; scenario: ScenarioKey }> = {
  'case1-baltimore': {
    scenario: 'base',
    offer: {
      ...blankOffer('case1'),
      metroId: 'baltimore',
      base: 95_000,
      bonusPct: 5,
      signOn: 5_000,
      matchRatePct: 100,
      matchLimitPct: 3,
      healthPremiumMonthly: 90,
    },
  },
  'case2-new-york': { scenario: 'base', offer: sample('sample-c') },
  'case3-san-francisco': { scenario: 'base', offer: sample('sample-a') },
  'case4-seattle': { scenario: 'up', offer: sample('sample-b') },
  'case5-austin': { scenario: 'base', offer: sample('sample-d') },
};

const settings = { ...DEFAULT_SETTINGS, livingBudget: 40_000 };

describe('five hand-checked end-to-end cases', () => {
  it('has all five cases', () => {
    expect(handChecked.map((c) => c.caseId).sort()).toEqual(Object.keys(CASES).sort());
  });

  for (const hand of handChecked) {
    const setup = CASES[hand.caseId];
    it(`${hand.caseId}: engine matches the hand computation in every year`, () => {
      expect(setup).toBeDefined();
      if (!setup) return;
      const result = computeOffer(setup.offer, settings, setup.scenario);
      expect(hand.years).toHaveLength(4);
      for (const h of hand.years) {
        const y = result.years[h.year - 1]!;
        const pairs: [string, number, number][] = [
          ['base', y.base, h.base],
          ['bonus', y.bonus, h.bonus],
          ['signOn', y.signOn, h.signOn],
          ['relocation', y.relocation, h.relocation],
          ['equity', y.equity, h.equity],
          ['esppGain', y.esppGain, h.esppGain],
          ['match', y.match, h.match],
          ['otherBenefits', y.otherBenefits, h.otherBenefits],
          ['totalComp', y.totalComp, h.totalComp],
          ['taxableIncome', y.taxableIncome, h.taxableIncome],
          ['federalIncome', y.tax.federalIncome, h.federalIncome],
          ['socialSecurity', y.tax.socialSecurity, h.socialSecurity],
          ['medicare', y.tax.medicare, h.medicare],
          ['stateIncome', y.tax.stateIncome, h.stateIncome],
          ['localIncome', y.tax.localIncome, h.localIncome],
          ['statePayroll', y.tax.statePayroll, h.statePayroll],
          ['totalTax', y.tax.total, h.totalTax],
          ['afterTax', y.afterTax, h.afterTax],
          ['purchasingPower', y.purchasingPower, h.purchasingPower],
          ['leftOver', y.leftOver, h.leftOver],
        ];
        for (const [name, engine, byHand] of pairs) {
          expect(Math.abs(engine - byHand), `${hand.caseId} year ${h.year} ${name}: engine ${engine} vs hand ${byHand}`).toBeLessThanOrEqual(0.02);
        }
      }
    });
  }
});
