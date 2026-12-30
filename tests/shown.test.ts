import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { bridge, cashShown, splitDollars, taxShown, yearParts } from '../src/engine/shown';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { asks, race, yearValue } from '../src/engine/plan';
import { LENS_KEYS, PERIOD_KEYS, analyse, insights, metric, rank } from '../src/engine/summary';
import type { Offer } from '../src/engine/types';
import { SCENARIO_KEYS } from '../src/engine/types';

const offer = (id: string, over: Partial<Offer>): Offer => ({ ...blankOffer(id), metroId: 'austin', ...over });
/** Awkward cents everywhere, so any rounding slip shows. */
const awkward = [
  offer('a', { base: 101_333.33, metroId: 'san-francisco', bonusPct: 7.7, matchRatePct: 33, matchLimitPct: 5.5, healthPremiumMonthly: 71.37, rentMonthly: 1_999.99, otherBenefitsAnnual: 333.33, employerHsaAnnual: 777.77 }),
  offer('b', { base: 98_765.43, metroId: 'new-york', signOn: 12_345.67, relocation: 1_111.11, equity: { ...blankEquity(), kind: 'rsu', liquid: false, grantValue: 55_555.55 } }),
  offer('c', { base: 120_000.5, metroId: 'seattle', raisePct: 3.3 }),
];
const sets = { sample: sampleOffers(), awkward };
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

describe('the gap shown is always the difference of the totals shown', () => {
  it('the sample: $130,543 less $127,848 is $2,695 everywhere', () => {
    const a = analyse(sampleOffers(), DEFAULT_SETTINGS);
    const power = rank(a.rows, 'power', 'avg', 'base');
    expect(power.slice(0, 2).map((r) => r.value)).toEqual([130_543, 127_848]);
    expect(power[1]!.behind).toBe(-2_695);
    const said = insights(a).sentences.join(' ');
    expect(said).toContain('$2,695');
    expect(said).not.toContain('$2,694');
  });

  for (const [name, offers] of Object.entries(sets)) {
    it(`${name}: on every measure, period and share price`, () => {
      const { rows } = analyse(offers, DEFAULT_SETTINGS);
      for (const lens of LENS_KEYS) for (const period of PERIOD_KEYS) for (const scenario of SCENARIO_KEYS) {
        const ranked = rank(rows, lens, period, scenario);
        for (const r of ranked) {
          expect(Number.isInteger(r.value)).toBe(true);
          expect(r.value).toBe(Math.round(metric(r.row.results[scenario], lens, period)));
          expect(r.behind).toBe(r.value - ranked[0]!.value);
        }
      }
    });

    it(`${name}: a year's margin matches the two yearly figures`, () => {
      const { rows } = analyse(offers, DEFAULT_SETTINGS);
      for (const lens of LENS_KEYS) for (const y of race(rows, lens, 'base').years) {
        const shown = rows.map((r) => Math.round(yearValue(r.results.base.years[y.year - 1]!, lens))).sort((p, q) => q - p);
        expect(y.margin).toBe(shown[0]! - shown[1]!);
      }
    });
  }

  it('the ask quotes the same yearly gap as the headline', () => {
    const { rows } = analyse(sampleOffers(), DEFAULT_SETTINGS);
    const ranked = rank(rows, 'power', 'avg', 'base');
    const target = ranked[1]!.row;
    const match = asks(target, rows.filter((r) => r !== target), DEFAULT_SETTINGS, 'power', '2026-12-22')[0]!;
    expect(match.id).toBe('match');
    expect(match.why).toContain('$2,695 a year gap to Otterworks');
  });
});

describe('splitDollars', () => {
  it('gives whole dollars that add up to the rounded total', () => {
    expect(splitDollars([0.5, 0.5, 0.5], 1.5)).toEqual([1, 1, 0]);
    expect(sum(splitDollars([33.4, 33.4, 33.2], 100))).toBe(100);
    expect(splitDollars([], 0)).toEqual([]);
  });
  it('never moves a part by more than a dollar, and leaves zeros at zero', () => {
    const parts = [1234.49, 0, 99.49, 7.49];
    const out = splitDollars(parts, sum(parts));
    expect(sum(out)).toBe(Math.round(sum(parts)));
    out.forEach((v, i) => expect(Math.abs(v - parts[i]!)).toBeLessThanOrEqual(1));
    expect(out[1]).toBe(0);
  });
});

describe('the line-by-line breakdown behind "Why did the order change?"', () => {
  it('the sample: Otterworks and Quillfeather, line by line', () => {
    const { rows } = analyse(sampleOffers(), DEFAULT_SETTINGS);
    const line = (i: number) => {
      const b = bridge(rows[i]!, 'power', 'avg', 'base');
      return [b.paper, ...b.steps.map((s) => s.amount), b.worth];
    };
    expect(line(1)).toEqual([203_400, -53_858, -3_420, -15_579, 130_543]);
    expect(line(0)).toEqual([235_724, -78_427, -8_340, -21_109, 127_848]);
    expect(bridge(rows[0]!, 'power', 'avg', 'base').steps.map((s) => s.label)).toEqual(['Taxes', 'Not paid in cash, and health plan', 'City prices']);
  });

  for (const [name, offers] of Object.entries(sets)) {
    it(`${name}: every column adds up to the total on the answer, on every measure`, () => {
      const { rows } = analyse(offers, DEFAULT_SETTINGS);
      for (const row of rows) for (const lens of LENS_KEYS) for (const period of PERIOD_KEYS) for (const scenario of SCENARIO_KEYS) {
        const b = bridge(row, lens, period, scenario);
        expect(b.paper).toBe(Math.round(metric(row.results[scenario], 'paper', period)));
        expect(b.worth).toBe(Math.round(metric(row.results[scenario], lens === 'paper' ? 'power' : lens, period)));
        expect(b.paper + sum(b.steps.map((s) => s.amount))).toBe(b.worth);
        for (const s of b.steps) if (s.parts.length) expect(sum(s.parts.map((p) => p.amount))).toBe(s.amount);
      }
    });
  }

  it('the parts are the real figures, not a plug: each is within a dollar or two of the engine', () => {
    const { rows } = analyse(awkward, DEFAULT_SETTINGS);
    for (const row of rows) {
      const y = row.results.base.years[0]!;
      const b = bridge(row, 'power', 'y1', 'base');
      const part = (label: string) => b.steps.flatMap((s) => s.parts).find((p) => p.label === label)?.amount ?? 0;
      expect(Math.abs(part('Federal income tax') + y.tax.federalIncome)).toBeLessThan(2);
      expect(Math.abs(part('401(k) match') + y.match)).toBeLessThan(2);
      expect(Math.abs(part('Stock you cannot sell yet') + y.illiquidEquity)).toBeLessThan(2);
      expect(Math.abs(part('Health insurance you pay') + y.healthPremium)).toBeLessThan(2);
      expect(Math.abs(b.steps[0]!.amount + y.tax.total)).toBeLessThan(1.01);
    }
  });

  it('a city cheaper than average adds money, and says so', () => {
    const { rows } = analyse(sampleOffers(), DEFAULT_SETTINGS);
    expect(bridge(rows[3]!, 'power', 'avg', 'base').steps.at(-1)!.amount).toBe(2_671);
  });

  it('stops at take-home pay on the after-tax measure, and takes off spending on left over', () => {
    const { rows } = analyse(sampleOffers(), DEFAULT_SETTINGS);
    expect(bridge(rows[0]!, 'afterTax', 'avg', 'base').steps.map((s) => s.key)).toEqual(['tax', 'aside']);
    expect(bridge(rows[0]!, 'left', 'avg', 'base').steps.map((s) => s.key)).toEqual(['tax', 'aside', 'spending']);
  });
});

describe('tables that show a sum', () => {
  it('cash kept: each year and the total add up as shown', () => {
    for (const row of analyse(awkward, DEFAULT_SETTINGS).rows) {
      const flow = cashShown(row.results.base, row.offer);
      let total = 0;
      for (const y of flow) {
        expect(y.afterTax - y.rent).toBe(y.kept);
        total += y.kept;
        expect(y.cumulative).toBe(total);
        expect(y.afterTax).toBe(Math.round(row.results.base.years[y.year - 1]!.afterTax));
      }
    }
  });
  it('a year of pay: the parts add up to its total', () => {
    for (const row of analyse(awkward, DEFAULT_SETTINGS).rows) for (const y of row.results.base.years) {
      expect(sum(yearParts(y).map((p) => p.amount))).toBe(Math.round(y.totalComp));
    }
  });
  it('taxes: pay less every line is after-tax pay, and the groups match the lines', () => {
    for (const row of analyse(awkward, DEFAULT_SETTINGS).rows) for (const y of row.results.base.years) {
      const t = taxShown(y);
      expect(t.taxable - sum(t.lines.map((l) => l.amount))).toBe(t.afterTax);
      expect(t.federal + t.payroll + t.state).toBe(sum(t.lines.map((l) => l.amount)));
      expect(t.afterTax).toBe(Math.round(y.afterTax));
      expect(Math.abs(t.federal - y.tax.federalIncome)).toBeLessThan(1.01);
    }
  });
});
