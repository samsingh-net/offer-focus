import { describe, expect, it } from 'vitest';
import { blankEquity, blankOffer } from '../src/engine/defaults';
import { SECTIONS, filledCount, sectionsForLetter } from '../src/engine/sections';
import type { Offer } from '../src/engine/types';

const offer = (over: Partial<Offer> = {}): Offer => ({ ...blankOffer('t'), ...over });

describe('Offers form sections', () => {
  it('a blank offer has nothing filled in any section', () => {
    for (const s of SECTIONS) expect(filledCount(offer(), s.key).filled).toBe(0);
  });

  it('counts a field once it differs from its starting value', () => {
    expect(filledCount(offer({ relocation: 5_000, raisePct: 3 }), 'cash')).toEqual({ filled: 2, total: 5 });
    expect(filledCount(offer({ hoursPerWeek: 45, ptoDays: 20 }), 'time').filled).toBe(2);
  });

  it('counts stock details, including a custom vesting split', () => {
    const o = offer({ equity: { ...blankEquity(), kind: 'rsu', grantValue: 100_000, cliffMonths: 0, yearPercents: [5, 15, 40, 40] } });
    expect(filledCount(o, 'equity').filled).toBe(2);
  });

  it('every editable offer field except the essentials lives in exactly one section', () => {
    const essentials = new Set(['id', 'company', 'role', 'metroId', 'startDate', 'base', 'bonusPct', 'signOn', 'equity', 'ratings']);
    const all = Object.keys(blankOffer('x')).filter((k) => !essentials.has(k));
    const listed = SECTIONS.flatMap((s) => [...s.offer, ...s.dependents]);
    expect([...listed].sort()).toEqual([...all].sort());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('names the sections a letter filled, so they can open', () => {
    expect(sectionsForLetter(['base', 'ptoDays', 'match', 'vestYears', 'deadline'])).toEqual(['equity', 'cash', 'benefits', 'time']);
    expect(sectionsForLetter(['base', 'company'])).toEqual([]);
  });
});
