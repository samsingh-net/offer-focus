import { describe, expect, it } from 'vitest';
import type { Equity, VestFrequency, VestingSpec } from '../src/engine/types';
import {
  equityByYear,
  evenYearPercents,
  isValidYearPercents,
  priceMultiple,
  vestedByMonth,
  vestedFractionByYear,
  vestingEvents,
} from '../src/engine/vesting';

/**
 * Vesting tests. There is no government "worked example" for vesting, so every
 * expected value here is worked out by hand from the schedule's own definition
 * (the arithmetic is shown next to each case) and cross-checked by invariants.
 */

const spec = (over: Partial<VestingSpec> = {}): VestingSpec => ({
  vestYears: 4,
  cliffMonths: 12,
  frequency: 'monthly',
  yearPercents: null,
  ...over,
});

const equity = (over: Partial<Equity> = {}): Equity => ({
  kind: 'rsu',
  liquid: true,
  grantValue: 0,
  optionCount: 0,
  strikePrice: 0,
  sharePrice: 0,
  vestYears: 4,
  cliffMonths: 0,
  frequency: 'annual',
  yearPercents: null,
  refresherValue: 0,
  refresherVestYears: 4,
  ...over,
});

const close = (actual: number[], expected: number[], digits = 6) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] as number, digits));
};

describe('standard schedules', () => {
  it('4 years, 1-year cliff, monthly: 25% at month 12, then 1/48 a month', () => {
    const events = vestingEvents(spec());
    expect(events[0]).toEqual({ month: 12, fraction: 12 / 48 });
    expect(events).toHaveLength(1 + 36);
    for (const e of events.slice(1)) expect(e.fraction).toBeCloseTo(1 / 48, 12);
    expect(events.at(-1)?.month).toBe(48);
    close(vestedFractionByYear(spec()), [0.25, 0.25, 0.25, 0.25]);
  });

  it('nothing is vested the day before the cliff', () => {
    expect(vestedByMonth(spec(), 11)).toBe(0);
    expect(vestedByMonth(spec(), 12)).toBeCloseTo(0.25, 12);
    expect(vestedByMonth(spec(), 18)).toBeCloseTo(18 / 48, 12);
  });

  it('4 years, 1-year cliff, quarterly: 25% at month 12, then 6.25% a quarter', () => {
    const events = vestingEvents(spec({ frequency: 'quarterly' }));
    expect(events.map((e) => e.month)).toEqual([12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48]);
    expect(events[0]?.fraction).toBeCloseTo(0.25, 12);
    for (const e of events.slice(1)) expect(e.fraction).toBeCloseTo(0.0625, 12);
  });

  it('no cliff, monthly: 1/48 from the first month', () => {
    const events = vestingEvents(spec({ cliffMonths: 0 }));
    expect(events).toHaveLength(48);
    expect(events[0]).toEqual({ month: 1, fraction: 1 / 48 });
  });

  it('6-month cliff, monthly: 6/48 = 12.5% at month 6', () => {
    const events = vestingEvents(spec({ cliffMonths: 6 }));
    expect(events[0]?.month).toBe(6);
    expect(events[0]?.fraction).toBeCloseTo(0.125, 12);
    close(vestedFractionByYear(spec({ cliffMonths: 6 })), [0.25, 0.25, 0.25, 0.25]);
  });

  it('3-year grant, annual vesting: a third each year, nothing in year 4', () => {
    close(vestedFractionByYear(spec({ vestYears: 3, cliffMonths: 0, frequency: 'annual' })), [
      1 / 3,
      1 / 3,
      1 / 3,
      0,
    ]);
  });

  it('a cliff that falls between vest dates waits for the next vest date', () => {
    // Quarterly vesting with a 4-month cliff: months 3 is before the cliff, so the
    // first vest is month 6 and releases 6/48.
    const events = vestingEvents(spec({ frequency: 'quarterly', cliffMonths: 4 }));
    expect(events[0]?.month).toBe(6);
    expect(events[0]?.fraction).toBeCloseTo(6 / 48, 12);
  });
});

describe('custom year-by-year schedules', () => {
  it('back-loaded 5/15/40/40, twice a year, 1-year cliff', () => {
    const s = spec({ frequency: 'semiannual', yearPercents: [5, 15, 40, 40] });
    close(vestedFractionByYear(s), [0.05, 0.15, 0.4, 0.4]);
    const events = vestingEvents(s);
    // month 6 is before the cliff; month 12 releases the whole first-year 5%.
    expect(events.map((e) => e.month)).toEqual([12, 18, 24, 30, 36, 42, 48]);
    close(
      events.map((e) => e.fraction),
      [0.05, 0.075, 0.075, 0.2, 0.2, 0.2, 0.2],
    );
  });

  it('front-loaded 38/32/20/10, monthly, no cliff', () => {
    const s = spec({ cliffMonths: 0, yearPercents: [38, 32, 20, 10] });
    close(vestedFractionByYear(s), [0.38, 0.32, 0.2, 0.1]);
    // First month of year 1 vests 38% / 12.
    expect(vestingEvents(s)[0]?.fraction).toBeCloseTo(0.38 / 12, 12);
  });

  it('rejects percentages that do not sum to 100 or have the wrong length, and falls back to even', () => {
    expect(isValidYearPercents(spec({ yearPercents: [10, 20, 30, 30] }))).toBe(false);
    expect(isValidYearPercents(spec({ yearPercents: [50, 50] }))).toBe(false);
    expect(isValidYearPercents(spec({ yearPercents: [25, 25, 25, 25] }))).toBe(true);
    close(vestedFractionByYear(spec({ yearPercents: [10, 20, 30, 30] })), [0.25, 0.25, 0.25, 0.25]);
  });
});

describe('invariants', () => {
  const frequencies: VestFrequency[] = ['monthly', 'quarterly', 'semiannual', 'annual'];
  it('every schedule vests exactly 100% by its end and never a negative amount', () => {
    for (const frequency of frequencies) {
      for (const vestYears of [1, 2, 3, 4, 5, 6]) {
        for (const cliffMonths of [0, 3, 6, 12, 18, 24, 99]) {
          for (const yearPercents of [null, Array.from({ length: vestYears }, () => 100 / vestYears)]) {
            const events = vestingEvents({ vestYears, cliffMonths, frequency, yearPercents });
            const sum = events.reduce((a, e) => a + e.fraction, 0);
            expect(sum).toBeCloseTo(1, 10);
            for (const e of events) {
              expect(e.fraction).toBeGreaterThan(0);
              expect(e.month).toBeLessThanOrEqual(vestYears * 12);
            }
          }
        }
      }
    }
  });

  it('a 4-year window captures the whole of any grant of 4 years or less', () => {
    for (const frequency of frequencies) {
      for (const vestYears of [1, 2, 3, 4]) {
        const total = vestedFractionByYear({ vestYears, cliffMonths: 12, frequency, yearPercents: null })
          .reduce((a, b) => a + b, 0);
        expect(total).toBeCloseTo(1, 10);
      }
    }
  });
});

describe('equity value by year', () => {
  it('price multiple compounds yearly and never goes below zero', () => {
    expect(priceMultiple(0, 30)).toBe(1);
    expect(priceMultiple(10, 24)).toBeCloseTo(1.21, 12);
    expect(priceMultiple(-50, 12)).toBeCloseTo(0.5, 12);
    expect(priceMultiple(-150, 12)).toBe(0);
  });

  it('RSUs, flat price: $200,000 over 4 years with a 1-year cliff is $50,000 a year', () => {
    const result = equityByYear(
      equity({ grantValue: 200_000, cliffMonths: 12, frequency: 'quarterly' }),
      0,
    );
    close(result.total, [50_000, 50_000, 50_000, 50_000], 4);
  });

  it('RSUs, +10% a year, annual vesting: 30,000 x 1.1, x 1.21, x 1.331, x 1.4641', () => {
    const result = equityByYear(equity({ grantValue: 120_000 }), 10);
    close(result.total, [33_000, 36_300, 39_930, 43_923], 4);
  });

  it('RSUs, -50% a year, annual vesting: 15,000 / 7,500 / 3,750 / 1,875', () => {
    const result = equityByYear(equity({ grantValue: 120_000 }), -50);
    close(result.total, [15_000, 7_500, 3_750, 1_875], 4);
  });

  it('back-loaded grant: $100,000 at 5/15/40/40 is 5,000 / 15,000 / 40,000 / 40,000 at a flat price', () => {
    const result = equityByYear(
      equity({ grantValue: 100_000, cliffMonths: 12, frequency: 'semiannual', yearPercents: [5, 15, 40, 40] }),
      0,
    );
    close(result.total, [5_000, 15_000, 40_000, 40_000], 4);
  });

  it('options: 10,000 options, $2 strike, $5 share price, flat: 2,500 x $3 a year', () => {
    const result = equityByYear(
      equity({ kind: 'options', optionCount: 10_000, strikePrice: 2, sharePrice: 5 }),
      0,
    );
    close(result.total, [7_500, 7_500, 7_500, 7_500], 4);
  });

  it('options: price doubling each year: 2,500 x (10 - 2), then 2,500 x (20 - 2)', () => {
    const result = equityByYear(
      equity({ kind: 'options', optionCount: 10_000, strikePrice: 2, sharePrice: 5 }),
      100,
    );
    expect(result.total[0]).toBeCloseTo(20_000, 4);
    expect(result.total[1]).toBeCloseTo(45_000, 4);
  });

  it('options under water are worth zero, never negative', () => {
    const result = equityByYear(
      equity({ kind: 'options', optionCount: 10_000, strikePrice: 5, sharePrice: 4 }),
      0,
    );
    close(result.total, [0, 0, 0, 0]);
    const wipedOut = equityByYear(
      equity({ kind: 'options', optionCount: 10_000, strikePrice: 2, sharePrice: 5 }),
      -100,
    );
    close(wipedOut.total, [0, 0, 0, 0]);
  });

  it('refreshers: $40,000 a year vesting annually over 4 years stacks 0 / 10k / 20k / 30k', () => {
    const result = equityByYear(equity({ refresherValue: 40_000, refresherVestYears: 4 }), 0);
    close(result.refreshers, [0, 10_000, 20_000, 30_000], 4);
    close(result.initial, [0, 0, 0, 0]);
  });

  it('refreshers only gain from price moves after their own grant date', () => {
    // +10% a year. Year 2: R1 first vest 10,000 x 1.1 = 11,000.
    // Year 3: R1 10,000 x 1.21 + R2 10,000 x 1.1 = 23,100.
    // Year 4: 10,000 x 1.331 + 10,000 x 1.21 + 10,000 x 1.1 = 36,410.
    const result = equityByYear(equity({ refresherValue: 40_000, refresherVestYears: 4 }), 10);
    close(result.refreshers, [0, 11_000, 23_100, 36_410], 4);
  });

  it('no equity means zeros', () => {
    close(equityByYear(equity({ kind: 'none', grantValue: 50_000 }), 0).total, [0, 0, 0, 0]);
  });
});

describe('evenYearPercents: the starting point for a custom schedule', () => {
  it('always adds up to 100, so picking Custom never opens on an error', () => {
    for (const years of [1, 2, 3, 4, 5, 6]) {
      const yearPercents = evenYearPercents(years);
      expect(yearPercents).toHaveLength(years);
      expect(isValidYearPercents(spec({ vestYears: years, yearPercents }))).toBe(true);
    }
  });

  it('puts the rounding remainder in the last year', () => {
    expect(evenYearPercents(3)).toEqual([33.3, 33.3, 33.4]);
    expect(evenYearPercents(6)).toEqual([16.6, 16.6, 16.6, 16.6, 16.6, 17]);
    expect(evenYearPercents(4)).toEqual([25, 25, 25, 25]);
  });
});
