import { describe, expect, it } from 'vitest';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { yearNotes } from '../src/engine/plan';
import type { Offer } from '../src/engine/types';

const offer = (patch: Partial<Offer>): Offer => ({ ...blankOffer('x'), metroId: 'austin', ...patch });
const notes = (o: Offer) => yearNotes(o, computeOffer(o, DEFAULT_SETTINGS, 'base'));

describe('yearNotes: what changes after year 1, in plain words', () => {
  it('says nothing for a flat salary with no one-time cash and no stock', () => {
    expect(notes(offer({ base: 100_000 }))).toEqual([]);
  });

  it('names the sign-on drop-off: year 2 pays less by exactly the bonus when nothing else changes', () => {
    const list = notes(offer({ base: 100_000, signOn: 15_000 }));
    expect(list).toEqual(['Year 2 pays $15,000 less than year 1: $15,000 of sign-on bonus does not repeat.']);
  });

  it('counts relocation money with the sign-on', () => {
    const [first] = notes(offer({ base: 100_000, signOn: 10_000, relocation: 5_000 }));
    expect(first).toBe('Year 2 pays $15,000 less than year 1: $15,000 of sign-on and relocation money does not repeat.');
  });

  it('names relocation money on its own', () => {
    const [first] = notes(offer({ base: 100_000, relocation: 5_000 }));
    expect(first).toBe('Year 2 pays $5,000 less than year 1: $5,000 of relocation money does not repeat.');
  });

  it('says so when a raise more than covers the one-time cash', () => {
    const [first] = notes(offer({ base: 100_000, signOn: 2_000, raisePct: 5 }));
    expect(first).toBe('$2,000 of sign-on bonus does not repeat after year 1, but year 2 still pays $3,000 more.');
  });

  it('follows a second-year sign-on to the year it stops', () => {
    const list = notes(offer({ base: 100_000, signOn: 10_000, signOnYear2: 10_000 }));
    expect(list).toEqual(['Year 3 pays $10,000 less than year 2: $10,000 of sign-on bonus does not repeat.']);
  });

  it('names a one-year cliff and what vests when it ends', () => {
    const o = offer({ base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 12, frequency: 'quarterly' } });
    expect(notes(o)).toContain('No stock vests in the first 12 months. Then 25% of the grant vests at once. Leave before that and you keep none of it.');
  });

  it('says which year a longer cliff ends in', () => {
    const o = offer({ base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 18, frequency: 'quarterly' } });
    expect(notes(o).join(' ')).toContain('No stock vests in the first 18 months, so year 1 has none.');
  });

  it('leaves the cliff out when there is no grant, or no cliff', () => {
    const none = offer({ base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 0, cliffMonths: 12 } });
    const noCliff = offer({ base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 80_000, vestYears: 4, cliffMonths: 0, frequency: 'monthly' } });
    expect(notes(none).join(' ')).not.toContain('No stock vests');
    expect(notes(noCliff).join(' ')).not.toContain('No stock vests');
  });

  it('does not blame the whole change on the sign-on when a raise also moves the year', () => {
    // Year 1: 100,000 + 15,000. Year 2: 105,000. The bonus that ends is 15,000; the year is down 10,000.
    const [first] = notes(offer({ base: 100_000, signOn: 15_000, raisePct: 5 }));
    expect(first).toBe('$15,000 of sign-on bonus does not repeat after year 1. With everything else counted, year 2 pays $10,000 less.');
  });


  it('names each year the one-time cash shrinks, not only the last', () => {
    // Year 1: 6,000 sign-on. Year 2: 4,000. Year 3: none.
    const list = notes(offer({ base: 95_000, signOn: 6_000, signOnYear2: 4_000 }));
    expect(list).toEqual([
      'Year 2 pays $2,000 less than year 1: $2,000 of sign-on bonus does not repeat.',
      'Year 3 pays $4,000 less than year 2: $4,000 of sign-on bonus does not repeat.',
    ]);
  });

});
