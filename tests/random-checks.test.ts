import { describe, expect, it } from 'vitest';
import { isKnownMetro } from '../src/data/metros';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import type { Offer } from '../src/engine/types';
import cases from './random-checks.json';

/**
 * Random offer cases worked out by independent checkers from official sources.
 *
 * Each checker was a fresh AI helper that was not allowed to read this project's
 * code, data or docs. It invented the cases, opened the official tax documents
 * itself and computed every tax by hand. The app must agree to within 2 cents.
 * Where a checker and the app differ for a documented reason, the case carries a
 * "difference" note and asserts the figure that follows the published number.
 */

interface RandomCase {
  metroId: string;
  inputs: { base: number; bonusPct: number; signOn: number; relocation: number; rsuIncome: number; healthPremiumMonthly: number };
  wages: number;
  federalIncomeTax: number;
  socialSecurity: number;
  medicare: number;
  stateIncomeTax: number;
  localTax: number;
  statePayroll: number;
  difference?: string;
}

function toOffer(c: RandomCase): Offer {
  return {
    ...blankOffer('random'),
    metroId: c.metroId,
    base: c.inputs.base,
    bonusPct: c.inputs.bonusPct,
    signOn: c.inputs.signOn,
    relocation: c.inputs.relocation,
    healthPremiumMonthly: c.inputs.healthPremiumMonthly,
    // RSU income of X in year 1: a sellable one-year grant of X vesting at month 12, flat price.
    equity:
      c.inputs.rsuIncome > 0
        ? { ...blankEquity(), kind: 'rsu', liquid: true, grantValue: c.inputs.rsuIncome, vestYears: 1, cliffMonths: 0, frequency: 'annual' }
        : blankEquity(),
  };
}

describe('independent random tax cases', () => {
  const list = cases as RandomCase[];

  it('covers at least ten cases in at least ten different metros', () => {
    expect(list.length).toBeGreaterThanOrEqual(10);
    expect(new Set(list.map((c) => c.metroId)).size).toBeGreaterThanOrEqual(10);
    for (const c of list) expect(isKnownMetro(c.metroId), c.metroId).toBe(true);
  });

  for (const c of list) {
    it(`${c.metroId}: wages ${c.wages.toLocaleString('en-US')} match the checker on every tax`, () => {
      const y1 = computeOffer(toOffer(c), DEFAULT_SETTINGS, 'base').years[0]!;
      const pairs: [string, number, number][] = [
        ['wages', y1.taxableIncome, c.wages],
        ['federal income tax', y1.tax.federalIncome, c.federalIncomeTax],
        ['Social Security', y1.tax.socialSecurity, c.socialSecurity],
        ['Medicare', y1.tax.medicare, c.medicare],
        ['state income tax', y1.tax.stateIncome, c.stateIncomeTax],
        ['city or local tax', y1.tax.localIncome, c.localTax],
        ['state payroll taxes', y1.tax.statePayroll, c.statePayroll],
      ];
      for (const [name, app, checker] of pairs) {
        expect(Math.abs(app - checker), `${c.metroId} ${name}: app ${app.toFixed(2)} vs checker ${checker.toFixed(2)}`).toBeLessThanOrEqual(0.02);
      }
    });
  }
});
