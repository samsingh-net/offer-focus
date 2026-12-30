import { describe, expect, it } from 'vitest';
import { RPP_DATA_YEAR, RPP_RELEASED } from '../src/data/metros';
import { FEDERAL_SOURCES_READ, TAX_SOURCES_READ } from '../src/data/taxRules';
import { PRICE_SOURCE, TAX_SOURCE } from '../src/engine/summary';

const DATE = /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}$/;

describe('the source and date shown beside the figures', () => {
  it('the tax line names the tax year and the day the official documents were read', () => {
    expect(TAX_SOURCE).toContain('2027 federal');
    expect(TAX_SOURCE).toContain('State and city taxes still use 2026');
    expect(TAX_SOURCE).toContain(FEDERAL_SOURCES_READ);
    expect(TAX_SOURCE).toContain('official documents');
    expect(TAX_SOURCE).toContain(TAX_SOURCES_READ);
    expect(TAX_SOURCE).not.toContain('Bureau of Economic Analysis');
  });

  it('the price line names the source, its data year and its release date', () => {
    expect(PRICE_SOURCE).toContain('Bureau of Economic Analysis Regional Price Parities');
    expect(PRICE_SOURCE).toContain(String(RPP_DATA_YEAR));
    expect(PRICE_SOURCE).toContain(RPP_RELEASED);
  });

  it('the dates are written out in full', () => {
    expect(RPP_RELEASED).toMatch(DATE);
    expect(TAX_SOURCES_READ).toMatch(DATE);
    expect(FEDERAL_SOURCES_READ).toMatch(DATE);
  });
});
