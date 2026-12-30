import { describe, expect, it } from 'vitest';
import { careerScore, weightShares } from '../src/engine/career';
import {
  baseInYear,
  computeOffer,
  daysBetween,
  employerMatch,
  esppGain,
  offerWarnings,
  signOnWithholdingNote,
  startGaps,
} from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { parseMoney, usd, usdShort, usdSigned } from '../src/engine/format';
import type { Offer, Settings } from '../src/engine/types';

const settings: Settings = { ...DEFAULT_SETTINGS, livingBudget: 40_000 };

const offer = (over: Partial<Offer> = {}): Offer => ({ ...blankOffer('t'), metroId: 'austin', ...over });

describe('pay pieces', () => {
  it('base compounds the assumed raise: 100,000 at 4% -> 104,000 -> 108,160', () => {
    const o = offer({ base: 100_000, raisePct: 4 });
    expect(baseInYear(o, 1)).toBe(100_000);
    expect(baseInYear(o, 2)).toBeCloseTo(104_000, 6);
    expect(baseInYear(o, 3)).toBeCloseTo(108_160, 6);
  });

  it('401(k) match: 50% of contributions up to 6% of a $100,000 base = $3,000', () => {
    expect(employerMatch(offer({ matchRatePct: 50, matchLimitPct: 6 }), 100_000)).toBeCloseTo(3_000, 6);
  });

  it('401(k) match stops counting pay above the IRS $375,000 compensation limit', () => {
    // 100% up to 4% of 375,000 = 15,000, not 16,000.
    expect(employerMatch(offer({ matchRatePct: 100, matchLimitPct: 4 }), 400_000)).toBeCloseTo(15_000, 6);
  });

  it('ESPP: 10% of a $120,000 base at a 15% discount -> 12,000 x 0.15 / 0.85 = $2,117.65', () => {
    const o = offer({ esppDiscountPct: 15, esppContributionPct: 10 });
    expect(esppGain(o, 120_000)).toBeCloseTo(2_117.647, 3);
  });

  it('ESPP is capped at $25,000 of stock a year: the most a 15% discount can be worth is $3,750', () => {
    const o = offer({ esppDiscountPct: 15, esppContributionPct: 15 });
    expect(esppGain(o, 300_000)).toBeCloseTo(3_750, 6);
  });

  it('no ESPP inputs means no ESPP gain', () => {
    expect(esppGain(offer(), 150_000)).toBe(0);
    expect(esppGain(offer({ esppDiscountPct: 15 }), 150_000)).toBe(0);
  });
});

describe('one offer, year by year (hand-computed)', () => {
  // Austin, TX (no state tax). Base 100,000, bonus 10%, sign-on 10,000,
  // match 50% up to 6%, health premium $100 a month, no equity.
  const o = offer({
    base: 100_000,
    bonusPct: 10,
    signOn: 10_000,
    matchRatePct: 50,
    matchLimitPct: 6,
    healthPremiumMonthly: 100,
  });
  const result = computeOffer(o, settings, 'base');
  const y1 = result.years[0]!;
  const y2 = result.years[1]!;

  it('year 1 total comp: 100,000 + 10,000 + 10,000 + 3,000 match = 123,000', () => {
    expect(y1.totalComp).toBeCloseTo(123_000, 6);
  });

  it('year 1 taxable pay: 120,000 - 1,200 health premium = 118,800', () => {
    expect(y1.taxableIncome).toBeCloseTo(118_800, 6);
  });

  it('year 1 tax: federal 17,025.50 + Social Security 7,365.60 + Medicare 1,722.60 = 26,113.70', () => {
    // Federal taxable 118,800 - 16,600 = 102,200 -> 5,987 + 22% x 50,175 = 17,025.50
    expect(y1.tax.federalIncome).toBeCloseTo(17_025.5, 2);
    expect(y1.tax.socialSecurity).toBeCloseTo(7_365.6, 2);
    expect(y1.tax.medicare).toBeCloseTo(1_722.6, 2);
    expect(y1.tax.total).toBeCloseTo(26_113.7, 2);
  });

  it('year 1 after-tax pay: 118,800 - 26,113.70 = 92,686.30', () => {
    expect(y1.afterTax).toBeCloseTo(92_686.3, 2);
  });

  it('cost of living: Austin price parity 97.344 -> 92,686.30 / 0.97344 = 95,215.22', () => {
    expect(y1.purchasingPower).toBeCloseTo(92_686.3 / 0.97344, 2);
    expect(y1.purchasingPower).toBeCloseTo(95_215.22, 1);
  });

  it('left over: 92,686.30 - 40,000 x 0.97344 = 53,748.70', () => {
    expect(y1.leftOver).toBeCloseTo(53_748.7, 2);
  });

  it('year 2 has no sign-on: total comp 113,000', () => {
    expect(y2.signOn).toBe(0);
    expect(y2.totalComp).toBeCloseTo(113_000, 6);
  });

  it('four-year totals are the sum of the years', () => {
    expect(result.totals.totalComp).toBeCloseTo(123_000 + 113_000 * 3, 6);
    const sum = result.years.reduce((a, y) => a + y.afterTax, 0);
    expect(result.totals.afterTax).toBeCloseTo(sum, 6);
  });
});

describe('equity inside the offer', () => {
  it('sellable RSUs are taxed as pay in the year they vest', () => {
    const o = offer({
      base: 100_000,
      equity: { ...blankEquity(), kind: 'rsu', liquid: true, grantValue: 80_000, cliffMonths: 12, frequency: 'annual' },
    });
    const y1 = computeOffer(o, settings, 'base').years[0]!;
    expect(y1.equity).toBeCloseTo(20_000, 6);
    expect(y1.taxableIncome).toBeCloseTo(120_000, 6);
    expect(y1.illiquidEquity).toBe(0);
  });

  it('equity that cannot be sold counts in total comp but not in after-tax pay', () => {
    const base = offer({ base: 100_000 });
    const withPaper = offer({
      base: 100_000,
      equity: { ...blankEquity(), kind: 'rsu', liquid: false, grantValue: 80_000, cliffMonths: 12, frequency: 'annual' },
    });
    const a = computeOffer(base, settings, 'base').years[0]!;
    const b = computeOffer(withPaper, settings, 'base').years[0]!;
    expect(b.totalComp - a.totalComp).toBeCloseTo(20_000, 6);
    expect(b.illiquidEquity).toBeCloseTo(20_000, 6);
    expect(b.afterTax).toBeCloseTo(a.afterTax, 6);
    expect(offerWarnings(withPaper).join(' ')).toMatch(/cannot be sold/);
  });

  it('scenarios only move the equity: down < base < up, cash the same', () => {
    const o = offer({
      base: 100_000,
      equity: { ...blankEquity(), kind: 'rsu', liquid: true, grantValue: 80_000, cliffMonths: 0, frequency: 'annual' },
    });
    const down = computeOffer(o, settings, 'down');
    const mid = computeOffer(o, settings, 'base');
    const up = computeOffer(o, settings, 'up');
    expect(down.totals.equity).toBeLessThan(mid.totals.equity);
    expect(mid.totals.equity).toBeLessThan(up.totals.equity);
    // Year 1 down: 20,000 x 0.8 = 16,000; up: 20,000 x 1.2 = 24,000.
    expect(down.years[0]!.equity).toBeCloseTo(16_000, 6);
    expect(up.years[0]!.equity).toBeCloseTo(24_000, 6);
    expect(down.years[0]!.base).toBe(up.years[0]!.base);
  });

  it('the ESPP discount is taxed as income but not for Social Security or Medicare', () => {
    const o = offer({ base: 120_000, esppDiscountPct: 15, esppContributionPct: 10 });
    const y1 = computeOffer(o, settings, 'base').years[0]!;
    expect(y1.taxableIncome).toBeCloseTo(120_000 + 2_117.647, 2);
    expect(y1.tax.socialSecurity).toBeCloseTo(120_000 * 0.062, 2);
  });

  it('warns when a grant runs past the four-year window or the percentages are wrong', () => {
    const long = offer({ equity: { ...blankEquity(), kind: 'rsu', grantValue: 100_000, vestYears: 5 } });
    expect(offerWarnings(long).join(' ')).toMatch(/5 years/);
    const bad = offer({ equity: { ...blankEquity(), kind: 'rsu', grantValue: 100_000, yearPercents: [10, 10, 10, 10] } });
    expect(offerWarnings(bad).join(' ')).toMatch(/do not add up to 100/);
  });
});

describe('start dates', () => {
  it('counts whole days between ISO dates', () => {
    expect(daysBetween('2027-06-01', '2027-07-01')).toBe(30);
    expect(daysBetween('2027-07-01', '2027-06-01')).toBe(-30);
    expect(daysBetween('', '2027-06-01')).toBeNull();
    expect(daysBetween('not-a-date', '2027-06-01')).toBeNull();
  });

  it('a later start gives up recurring pay only (no sign-on), pro rata by days', () => {
    const early = offer({ id: 'a', base: 100_000, startDate: '2027-06-01' });
    const late = offer({ id: 'b', base: 100_000, signOn: 50_000, startDate: '2027-08-30' });
    const gaps = startGaps([early, late], settings);
    expect(gaps.find((g) => g.offerId === 'a')).toEqual({ offerId: 'a', daysLater: 0, payForgone: 0 });
    const b = gaps.find((g) => g.offerId === 'b')!;
    expect(b.daysLater).toBe(90);
    // Recurring year-1 after-tax pay on a 100,000 base in Austin:
    // federal 5,987 + 22% x 31,375 = 12,889.50; FICA 7,650 -> 79,460.50. x 90/365 = 19,593
    expect(b.payForgone).toBeCloseTo((79_460.5 * 90) / 365, 2);
  });

  it('needs at least two dated offers', () => {
    expect(startGaps([offer({ startDate: '2027-06-01' }), offer({ id: 'x' })], settings)).toEqual([]);
  });
});

describe('career value score', () => {
  const equal = { scope: 5, brand: 5, learning: 5, exit: 5 };

  it('all 5s score 100, all 1s score 0, all 3s score 50', () => {
    expect(careerScore({ scope: 5, brand: 5, learning: 5, exit: 5 }, equal).score).toBeCloseTo(100, 6);
    expect(careerScore({ scope: 1, brand: 1, learning: 1, exit: 1 }, equal).score).toBeCloseTo(0, 6);
    expect(careerScore({ scope: 3, brand: 3, learning: 3, exit: 3 }, equal).score).toBeCloseTo(50, 6);
  });

  it('hand-computed weighted example', () => {
    // Weights 4/1/3/2 -> shares 0.4/0.1/0.3/0.2. Ratings 5/2/4/3.
    // 0.4 x 1 + 0.1 x 0.25 + 0.3 x 0.75 + 0.2 x 0.5 = 0.75 -> 75
    const result = careerScore({ scope: 5, brand: 2, learning: 4, exit: 3 }, { scope: 4, brand: 1, learning: 3, exit: 2 });
    expect(result.score).toBeCloseTo(75, 6);
    expect(result.parts.map((p) => p.points)).toEqual([40, 2.5, 22.5, 10].map((v) => expect.closeTo(v, 6)));
  });

  it('only the ratio of the weights matters', () => {
    const ratings = { scope: 5, brand: 2, learning: 4, exit: 3 };
    const a = careerScore(ratings, { scope: 4, brand: 1, learning: 3, exit: 2 }).score;
    const b = careerScore(ratings, { scope: 8, brand: 2, learning: 6, exit: 4 }).score;
    expect(a).toBeCloseTo(b as number, 9);
    const shares = weightShares({ scope: 4, brand: 1, learning: 3, exit: 2 });
    expect(shares.scope + shares.brand + shares.learning + shares.exit).toBeCloseTo(1, 12);
  });

  it('gives no score rather than a guessed one when a weighted factor is unrated', () => {
    const result = careerScore({ scope: 5, brand: 0, learning: 4, exit: 3 }, equal);
    expect(result.score).toBeNull();
    expect(result.missing).toEqual(['brand']);
  });

  it('an unrated factor with zero weight does not block the score', () => {
    const result = careerScore({ scope: 5, brand: 0, learning: 5, exit: 5 }, { scope: 1, brand: 0, learning: 1, exit: 1 });
    expect(result.score).toBeCloseTo(100, 6);
  });

  it('no weights at all means no score', () => {
    expect(careerScore({ scope: 5, brand: 5, learning: 5, exit: 5 }, { scope: 0, brand: 0, learning: 0, exit: 0 }).score).toBeNull();
  });
});

describe('formatting and money input', () => {
  it('formats whole dollars', () => {
    expect(usd(182_400.4)).toBe('$182,400');
    expect(usd(-0.2)).toBe('$0');
    expect(usdSigned(12_400)).toBe('+$12,400');
    expect(usdSigned(-3_100)).toBe('-$3,100');
    expect(usdShort(182_400)).toBe('$182k');
    expect(usdShort(1_250_000)).toBe('$1.3M');
  });

  it('parses what people type', () => {
    expect(parseMoney('$120,000')).toBe(120_000);
    expect(parseMoney('120k')).toBe(120_000);
    expect(parseMoney('1.2m')).toBe(1_200_000);
    expect(parseMoney('')).toBe(0);
    expect(Number.isNaN(parseMoney('abc'))).toBe(true);
  });
});

describe('health premium larger than wages', () => {
  it('shows the shortfall as a loss, not zero', () => {
    const r = computeOffer(offer({ base: 100_000, healthPremiumMonthly: 100_000 }), settings, 'base');
    expect(r.years[0]!.afterTax).toBeLessThan(0);
  });
});

describe('pre-tax benefits (2027 IRS limits)', () => {
  const y1 = (o: Offer) => computeOffer(o, settings, 'base').years[0]!;

  it('employer HSA money counts as pay but is never taxed or spendable cash', () => {
    const plain = y1(offer({ base: 100_000 }));
    const hsa = y1(offer({ base: 100_000, employerHsaAnnual: 1_000 }));
    expect(hsa.hsa).toBe(1_000);
    expect(hsa.totalComp - plain.totalComp).toBe(1_000);
    expect(hsa.taxableIncome).toBe(plain.taxableIncome);
    expect(hsa.tax.total).toBe(plain.tax.total);
    expect(hsa.afterTax).toBe(plain.afterTax);
  });

  it('employer HSA money is capped at the 2027 self-only limit of $4,500, with a warning', () => {
    const o = offer({ base: 100_000, employerHsaAnnual: 6_000 });
    expect(y1(o).hsa).toBe(4_500);
    expect(offerWarnings(o).join(' ')).toMatch(/\$4,500.*2027/);
  });

  it('a pre-tax commuter benefit lowers federal tax and payroll tax, never state tax', () => {
    const plain = y1(offer({ base: 100_000, metroId: 'san-francisco' }));
    const pre = y1(offer({ base: 100_000, metroId: 'san-francisco', commuterPretaxMonthly: 200, commuteCostMonthly: 200 }));
    const line = (y: typeof plain, id: string) => y.tax.lines.find((l) => l.id === id)?.amount ?? 0;
    expect(line(pre, 'federal')).toBeLessThan(line(plain, 'federal'));
    expect(line(pre, 'social-security')).toBeCloseTo(line(plain, 'social-security') - 2_400 * 0.062, 6);
    expect(line(pre, 'state')).toBe(line(plain, 'state'));
    // The money pays your commute either way, so after-tax pay rises by exactly the tax saved.
    expect(pre.afterTax - plain.afterTax).toBeCloseTo(plain.tax.total - pre.tax.total, 6);
    expect(offerWarnings(offer({ commuterPretaxMonthly: 200, commuteCostMonthly: 200 })).join(' ')).toMatch(/state.*not/i);
  });

  it('the commuter benefit is capped at $350 a month and at what you spend', () => {
    const big = y1(offer({ base: 100_000, commuterPretaxMonthly: 500, commuteCostMonthly: 600 }));
    const at = y1(offer({ base: 100_000, commuterPretaxMonthly: 350, commuteCostMonthly: 600 }));
    expect(big.tax.total).toBe(at.tax.total);
    const spent = y1(offer({ base: 100_000, commuterPretaxMonthly: 300, commuteCostMonthly: 100 }));
    expect(spent.tax.total).toBe(y1(offer({ base: 100_000, commuterPretaxMonthly: 100, commuteCostMonthly: 100 })).tax.total);
    expect(offerWarnings(offer({ commuterPretaxMonthly: 500, commuteCostMonthly: 600 })).join(' ')).toMatch(/\$350.*2027/);
  });

  it('a remote job has no commuter benefit', () => {
    const remote = (m: number) => y1(offer({ base: 100_000, workMode: 'remote', commuterPretaxMonthly: m }));
    expect(remote(200).tax.total).toBe(remote(0).tax.total);
  });
});

describe('sign-on withholding note', () => {
  it('says sign-on bonuses are withheld at 22% federal and the real tax is settled at filing', () => {
    expect(signOnWithholdingNote(offer({ signOn: 10_000 }))).toMatch(/22%.*IRS Publication 15.*file/);
    expect(signOnWithholdingNote(offer())).toBeNull();
  });
});

describe('commuter benefit needs a commute (code review, 2026-12-15)', () => {
  const tax = (o: Partial<Offer>) => computeOffer(offer({ base: 100_000, ...o }), settings, 'base').years[0]!.tax.total;
  it('does nothing without a commuting cost, and says so', () => {
    expect(tax({ commuterPretaxMonthly: 350 })).toBe(tax({}));
    expect(offerWarnings(offer({ commuterPretaxMonthly: 350 })).join(' ')).toMatch(/commuting cost/);
  });
  it('does nothing with no office days', () => {
    expect(tax({ commuterPretaxMonthly: 200, commuteCostMonthly: 200, officeDaysPerWeek: 0 })).toBe(tax({}));
  });
  it('still works with a cost and office days', () => {
    expect(tax({ commuterPretaxMonthly: 200, commuteCostMonthly: 200 })).toBeLessThan(tax({}));
  });
});
