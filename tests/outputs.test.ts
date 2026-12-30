import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { emailTemplates } from '../src/engine/emails';
import { cell, memoMarkdown } from '../src/engine/memo';
import { analyse, insights, leadSentence, rank } from '../src/engine/summary';
import type { Offer } from '../src/engine/types';
import { parseSavedFile, reducer, initialState } from '../src/state';

const offer = (id: string, over: Partial<Offer>): Offer => ({ ...blankOffer(id), metroId: 'austin', ...over });
const rated = { scope: 3, brand: 3, learning: 3, exit: 3 };

describe('summary sentences', () => {
  it('the sample shows the ranking change the demo describes', () => {
    const a = analyse(sampleOffers(), DEFAULT_SETTINGS);
    const paper = rank(a.rows, 'paper', 'avg', 'base');
    const power = rank(a.rows, 'power', 'avg', 'base');
    expect(paper[0]?.row.name).toBe('Quillfeather Systems');
    expect(power[0]?.row.name).toBe('Otterworks');
    // About $32,000 ahead on paper, about $3,000 behind after tax and cost of living.
    expect(Math.round((paper[0]!.value - paper[1]!.value) / 1000)).toBe(32);
    expect(Math.round((power[0]!.value - power[1]!.value) / 1000)).toBe(3);
    expect(insights(a).sentences.join(' ')).toMatch(/the order changes/);
  });

  it('keeps company names capitalised', () => {
    const text = insights(analyse(sampleOffers(), DEFAULT_SETTINGS)).sentences.join(' ');
    expect(text).toContain('Quillfeather Systems leads');
    expect(text).not.toMatch(/quillfeather/);
  });

  it('does not invent a trade-off or a share-price claim when things are level', () => {
    const offers = [offer('a', { base: 100_000, ratings: rated }), offer('b', { base: 90_000, ratings: rated })];
    const text = insights(analyse(offers, DEFAULT_SETTINGS)).sentences.join(' ');
    expect(text).toMatch(/score the same/);
    expect(text).not.toMatch(/trade-off|leads on both|share price/);
  });

  it('says level, not leads, when two offers are identical', () => {
    const a = analyse([offer('a', { base: 100_000 }), offer('b', { base: 100_000 })], DEFAULT_SETTINGS);
    expect(leadSentence(rank(a.rows, 'paper', 'avg', 'base'), 'paper', 'avg')).toMatch(/are level/);
  });
});

describe('negotiation emails', () => {
  const rows = analyse([offer('a', { company: 'Alpha', base: 100_000 }), offer('b', { company: 'Beta', base: 90_000 })], DEFAULT_SETTINGS).rows;
  const competing = (target: number, other: number, name = false) =>
    emailTemplates(rows[target]!, rows[other]!, { nameCompetitor: name }).find((t) => t.id === 'competing')!.body;

  it('never claims a higher competing offer that does not exist', () => {
    const body = competing(0, 1);
    expect(body).not.toMatch(/higher than yours/);
    expect(body).toMatch(/Only send this if the other offer really is higher/);
  });

  it('states the real gap when the other offer is higher: 100,000 - 90,000 = 10,000', () => {
    expect(competing(1, 0)).toMatch(/about \$10,000 higher than yours/);
  });

  it('hides the other company unless asked', () => {
    expect(competing(1, 0)).not.toContain('Alpha');
    expect(competing(1, 0, true)).toContain('Alpha');
  });

  it('the accept email lists terms with no blank line inside the list', () => {
    const r = analyse([offer('a', { company: 'Alpha', base: 100_000, bonusPct: 10, startDate: '2027-06-01' })], DEFAULT_SETTINGS).rows;
    const body = emailTemplates(r[0]!, null, { nameCompetitor: false }).find((t) => t.id === 'accept')!.body;
    expect(body).toContain('- Target bonus: 10% of base\n- Start date: Jun 1, 2027');
  });
});

describe('decision memo', () => {
  it('escapes pipes and newlines so the table cannot break', () => {
    expect(cell('A|B\nC')).toBe('A\\|B C');
    const a = analyse([offer('a', { company: 'A|B', role: 'x|y', base: 100_000 }), offer('b', { base: 90_000 })], DEFAULT_SETTINGS);
    const md = memoMarkdown({ analysis: a, insights: insights(a), settings: DEFAULT_SETTINGS, decision: '', changeMind: '', today: 'today' });
    const header = md.split('\n').find((l) => l.startsWith('| | '))!;
    expect(header.replace(/\\\|/g, '').split('|').length).toBe(5); // empty, label cell, two offers, empty
  });
});

describe('state and saved files', () => {
  it('editing a sample offer turns off the fictional label; rating it does not', () => {
    const start = initialState();
    const id = start.offers[0]!.id;
    const ratedOnly = reducer(start, { type: 'patchOffer', id, patch: { ratings: { scope: 1, brand: 1, learning: 1, exit: 1 } } });
    expect(ratedOnly.isSample).toBe(true);
    const edited = reducer(start, { type: 'patchOffer', id, patch: { base: 99_000 } });
    expect(edited.isSample).toBe(false);
    expect(edited.touched).toBe(true);
  });

  it('rejects files that are not Offer Focus files', () => {
    expect(parseSavedFile('not json')).toBeNull();
    expect(parseSavedFile('{"app":"other","offers":[]}')).toBeNull();
    expect(parseSavedFile('{"app":"offer-focus","offers":[]}')).toBeNull();
  });

  it('clamps absurd or wrongly typed values instead of passing them on', () => {
    const parsed = parseSavedFile(
      JSON.stringify({
        app: 'offer-focus',
        offers: [{ company: 'X\nY', base: 1e308, bonusPct: -5, metroId: 'nowhere', startDate: '2027-02-31x', equity: { kind: 'bogus', vestYears: 99 }, ratings: { scope: 9 } }],
      }),
    )!;
    const o = parsed.offers[0]!;
    expect(o.base).toBe(1e9);
    expect(o.bonusPct).toBe(0);
    expect(o.company).toBe('X Y');
    expect(o.metroId).toBe('new-york');
    expect(o.startDate).toBe('');
    expect(o.equity.kind).toBe('none');
    expect(o.equity.vestYears).toBe(6);
    expect(o.ratings.scope).toBe(5);
    expect(parsed.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps every offer in a file, up to a limit no person would reach', () => {
    const offers = (n: number) => Array.from({ length: n }, () => ({ base: 1 }));
    expect(parseSavedFile(JSON.stringify({ app: 'offer-focus', offers: offers(9) }))!.offers).toHaveLength(9);
    expect(parseSavedFile(JSON.stringify({ app: 'offer-focus', offers: offers(5000) }))!.offers).toHaveLength(200);
  });

  it('rejects a file that names a different app', () => {
    expect(parseSavedFile(JSON.stringify({ app: 'something-else', offers: [{ base: 1 }] }))).toBeNull();
  });
});

describe('saved file dates', () => {
  it('drops impossible calendar dates', () => {
    const o = parseSavedFile(JSON.stringify({ app: 'offer-focus', offers: [{ base: 1, startDate: '2027-02-31', deadline: '2027-13-01' }] }))!.offers[0]!;
    expect(o.startDate).toBe('');
    expect(o.deadline).toBe('');
  });
  it('keeps a real date', () => {
    expect(parseSavedFile(JSON.stringify({ app: 'offer-focus', offers: [{ base: 1, startDate: '2027-02-28' }] }))!.offers[0]!.startDate).toBe('2027-02-28');
  });
});

describe('decision memo, round 4', () => {
  const md = (offers: Offer[]) => {
    const a = analyse(offers, DEFAULT_SETTINGS);
    return memoMarkdown({ analysis: a, insights: insights(a), settings: DEFAULT_SETTINGS, decision: '', changeMind: '', today: 'today' });
  };

  it('shows year-1 pay per hour after cost of living', () => {
    expect(md([offer('a', { base: 100_000 }), offer('b', { base: 90_000 })])).toMatch(/\| Year-1 pay per hour, after cost of living \| \$\d+\.\d\d \| \$\d+\.\d\d \|/);
  });

  it('keeps the startup what-if in its own section, marked as not in any total', () => {
    const startup = offer('s', {
      base: 100_000,
      equity: { ...blankEquity(), kind: 'rsu', liquid: false, grantValue: 80_000 },
    });
    const text = md([startup, offer('b', { base: 90_000 })]);
    expect(text).toMatch(/## Startup what-if \(not in any total\)/);
    expect(text).toMatch(/not forecasts/);
    expect(md([offer('a', { base: 100_000 }), offer('b', { base: 90_000 })])).not.toMatch(/Startup what-if/);
  });
});
