import { describe, expect, it } from 'vitest';
import { readOfferNames } from '../src/engine/handoff';

describe('offer names from the address (job tracker link)', () => {
  it('reads up to four company, role and city triples', () => {
    const got = readOfferNames('#offers?c=Acme%20Labs&r=Data%20Analyst&m=austin&c1=Birch&r1=PM&c2=Cobalt&c3=D&c4=E');
    expect(got).toEqual([
      { company: 'Acme Labs', role: 'Data Analyst', metroId: 'austin' },
      { company: 'Birch', role: 'PM', metroId: '' },
      { company: 'Cobalt', role: '', metroId: '' },
      { company: 'D', role: '', metroId: '' },
    ]);
  });

  it('ignores anything that is not an offers link', () => {
    expect(readOfferNames('')).toEqual([]);
    expect(readOfferNames('#compare/power')).toEqual([]);
    expect(readOfferNames('#offers')).toEqual([]);
    expect(readOfferNames('#decide?c=Acme')).toEqual([]);
  });

  it('never takes pay: any value that looks like money is dropped', () => {
    for (const bad of ['95000', '$120,000', '120k', '15%', 'Acme 150000', '1,200']) {
      expect(readOfferNames(`#offers?c=${encodeURIComponent(bad)}&r=Analyst`)[0]?.company ?? '').toBe('');
    }
    // Other keys, such as base or bonus, are not read at all.
    const got = readOfferNames('#offers?c=Acme&base=95000&bonus=10&s=5000');
    expect(got).toEqual([{ company: 'Acme', role: '', metroId: '' }]);
    expect(JSON.stringify(got)).not.toMatch(/\d{4}/);
  });

  it('keeps names short and plain, and drops unknown cities', () => {
    const long = 'A'.repeat(500);
    const got = readOfferNames(`#offers?c=${long}&r=%3Cscript%3Ealert(1)%3C%2Fscript%3E&m=atlantis`)[0]!;
    expect(got.company).toHaveLength(60);
    expect(got.role).toBe('scriptalert(1)/script');
    expect(got.metroId).toBe('');
  });

  it('survives broken encoding', () => {
    expect(readOfferNames('#offers?c=%E0%A4%A&r=x')).toEqual([{ company: '', role: 'x', metroId: '' }]);
  });

  it('skips a slot with neither a name nor a role', () => {
    expect(readOfferNames('#offers?c=120000&r=')).toEqual([]);
  });
});

describe('names with numbers that are not pay', () => {
  it('keeps "7 Kings" and "3 Kitchens", still drops 120k and 15%', () => {
    expect(readOfferNames('#offers?c=7%20Kings&r=3%20Kitchens%20Analyst')).toEqual([{ company: '7 Kings', role: '3 Kitchens Analyst', metroId: '' }]);
    expect(readOfferNames('#offers?c=120k&r=15%25')).toEqual([]);
  });
});
