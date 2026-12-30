import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { comparisonCsv, csvField } from '../src/engine/csv';
import { DEFAULT_SETTINGS } from '../src/engine/defaults';
import { analyse } from '../src/engine/summary';

describe('csv', () => {
  it('quotes commas and quotes, and defuses formulas', () => {
    expect(csvField('Acme, Inc.')).toBe('"Acme, Inc."');
    expect(csvField('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvField('-5')).toBe("'-5");
    expect(csvField(1234.6)).toBe('1235');
    expect(csvField(Number.NaN)).toBe('');
  });

  it('writes a note, a header and four years per offer', () => {
    const offers = sampleOffers();
    const csv = comparisonCsv(analyse(offers, DEFAULT_SETTINGS), DEFAULT_SETTINGS, 'base');
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toMatch(/estimates/i);
    expect(lines[1]?.startsWith('Offer,Company,City,Year')).toBe(true);
    expect(lines).toHaveLength(2 + offers.length * 4);
    // Every data line has the same number of fields as the header (no stray commas).
    const width = lines[1]!.split(',').length;
    for (const l of lines.slice(2)) expect(l.replace(/"[^"]*"/g, 'x').split(',')).toHaveLength(width);
  });
});

describe('csv benefits column', () => {
  it('includes employer HSA money with the match and other benefits', () => {
    const offers = sampleOffers();
    const plain = comparisonCsv(analyse(offers, DEFAULT_SETTINGS), DEFAULT_SETTINGS, 'base');
    const withHsa = offers.map((o, i) => (i === 0 ? { ...o, employerHsaAnnual: 750 } : o));
    const csv = comparisonCsv(analyse(withHsa, DEFAULT_SETTINGS), DEFAULT_SETTINGS, 'base');
    const benefitsOf = (text: string) => Number(text.split('\r\n')[2]!.replace(/"[^"]*"/g, 'x').split(',')[9]);
    expect(benefitsOf(csv) - benefitsOf(plain)).toBe(750);
  });
});
