import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { equityStory } from '../src/engine/plan';
import { analyse } from '../src/engine/summary';
import type { Equity, Offer, Settings } from '../src/engine/types';

const withEquity = (equity: Partial<Equity>, patch: Partial<Offer> = {}): Offer => ({
  ...blankOffer('x'),
  metroId: 'austin',
  base: 100_000,
  ...patch,
  equity: { ...blankEquity(), ...equity },
});
const story = (o: Offer, settings: Settings = DEFAULT_SETTINGS) => {
  const row = analyse([o], settings).rows[0]!;
  return equityStory(o, row.results, settings.scenarioGrowthPct);
};

describe('equityStory: the stock part of an offer in plain words', () => {
  it('says nothing when there is no stock', () => {
    expect(story(withEquity({ kind: 'none' }))).toEqual([]);
    expect(story(withEquity({ kind: 'rsu', grantValue: 0 }))).toEqual([]);
  });

  it('describes an RSU grant and what it pays in each scenario (hand-computed)', () => {
    // 80,000 over 4 years, 25% once a year. Price halves each year: 20,000 x (0.5 + 0.25 + 0.125 + 0.0625) = 18,750.
    // Price doubles each year: 20,000 x (2 + 4 + 8 + 16) = 600,000. Flat: 80,000.
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 12, frequency: 'annual' });
    const list = story(o, { ...DEFAULT_SETTINGS, scenarioGrowthPct: { down: -50, base: 0, up: 100 } });
    expect(list[0]).toBe('RSUs: $80,000 of company shares, given to you in pieces over 4 years for as long as you stay.');
    expect(list).toContain(
      'Over four years the stock pays $18,750 if the share price falls 50% a year, $80,000 if it stays flat and $600,000 if it rises 100% a year.',
    );
  });

  it('says how much of the offer is stock, with the price flat', () => {
    // 4 x 100,000 base + 80,000 stock = 480,000; 80,000 / 480,000 = 17%.
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 12, frequency: 'annual' });
    expect(story(o)).toContain("With the share price flat, stock is 17% of this offer's four-year pay.");
  });

  it('spells out an uneven schedule', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 100_000, vestYears: 4, yearPercents: [5, 15, 40, 40] });
    expect(story(o)).toContain('The pieces are not equal: 5%, 15%, 40% and 40% of the grant in years 1 to 4.');
  });

  it('does not call an even custom split unequal', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 90_000, vestYears: 3, yearPercents: [33.3, 33.3, 33.4] });
    expect(story(o).join(' ')).not.toContain('not equal');
  });

  it('mentions refreshers as the assumption they are', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, refresherValue: 20_000, refresherVestYears: 4 });
    expect(story(o)).toContain('You also assumed a new $20,000 grant on each work anniversary, each one vesting over 4 years.');
  });

  it('says plainly when the shares cannot be sold yet', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, liquid: false });
    expect(story(o)).toContain(
      'You cannot sell these shares yet, so none of this is in the after-tax figures. It becomes money only if the company is sold or goes public.',
    );
  });

  it('explains options by the strike price', () => {
    const o = withEquity({ kind: 'options', optionCount: 10_000, strikePrice: 2.5, sharePrice: 6, liquid: false });
    const list = story(o);
    expect(list[0]).toBe(
      'Options: the right to buy 10,000 shares at $2.50 each. They pay only the part of the share price above $2.50; today that is $3.50 a share.',
    );
  });

  it('says when options are worth nothing today', () => {
    const o = withEquity({ kind: 'options', optionCount: 10_000, strikePrice: 6, sharePrice: 6, liquid: false });
    expect(story(o)).toContain('Today the share value is not above the strike price, so these options pay nothing unless the price rises.');
  });

  it('leaves out a refresher the engine ignores (no vesting length)', () => {
    const list = story(withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 4, refresherValue: 20_000, refresherVestYears: 0 }));
    expect(list.some((s) => s.includes('new $20,000 grant'))).toBe(false);
  });

  it('says nothing for a grant with no vesting length: the engine pays nothing for it', () => {
    expect(story(withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 0 }))).toEqual([]);
  });


  it('names a share-price case once when two what-ifs are the same', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 12, frequency: 'annual' });
    const same = story(o, { ...DEFAULT_SETTINGS, scenarioGrowthPct: { down: 0, base: 0, up: 0 } });
    expect(same).toContain('Over four years the stock pays $80,000 if the share price stays flat.');
    const two = story(o, { ...DEFAULT_SETTINGS, scenarioGrowthPct: { down: 0, base: 0, up: 100 } });
    expect(two).toContain('Over four years the stock pays $80,000 if the share price stays flat and $600,000 if it rises 100% a year.');
  });

  it('lists the what-ifs from the lowest share price to the highest', () => {
    const o = withEquity({ kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 12, frequency: 'annual' });
    const list = story(o, { ...DEFAULT_SETTINGS, scenarioGrowthPct: { down: 0, base: -50, up: 100 } });
    expect(list).toContain('Over four years the stock pays $18,750 if the share price falls 50% a year, $80,000 if it stays flat and $600,000 if it rises 100% a year.');
  });

});
