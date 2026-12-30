import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { computeOffer } from '../src/engine/comp';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { readLetter } from '../src/engine/letter';
import { asks, callScript, cashFlow, gapCloser, letterFlags, questions, race } from '../src/engine/plan';
import { analyse } from '../src/engine/summary';
import type { Offer } from '../src/engine/types';

const offer = (patch: Partial<Offer>): Offer => ({ ...blankOffer(patch.id ?? 'x'), metroId: 'austin', ...patch });

const words = (o: Offer) => questions(o).map((q) => `${q.ask} ${q.why ?? ''}`).join('\n');

describe('race', () => {
  it('finds when a steady salary passes a big sign-on', () => {
    const a = offer({ id: 'a', company: 'Steady', base: 130_000 });
    const b = offer({ id: 'b', company: 'Signon', base: 120_000, signOn: 25_000 });
    const { rows } = analyse([a, b], DEFAULT_SETTINGS);
    const r = race(rows, 'afterTax', 'base');
    expect(r.years[0]?.leaderId).toBe('b');
    expect(r.years[1]?.leaderId).toBe('a');
    expect(r.years[0]?.cumulativeLeaderId).toBe('b');
    expect(r.crossover).not.toBeNull();
    expect(r.crossover?.passerId).toBe('a');
    expect(r.crossover?.passedId).toBe('b');
    // 10k base gap ≈ 7k after tax a year in Texas; 25k sign-on ≈ 18k after tax: passes in year 3.
    expect(r.crossover?.year).toBe(3);
  });

  it('reports no crossover when one offer leads throughout', () => {
    const a = offer({ id: 'a', base: 150_000 });
    const b = offer({ id: 'b', base: 100_000 });
    expect(race(analyse([a, b], DEFAULT_SETTINGS).rows, 'paper', 'base').crossover).toBeNull();
  });
});

describe('cashFlow', () => {
  it('takes a flat year of rent from after-tax pay and keeps a running total', () => {
    const o = offer({ base: 100_000, rentMonthly: 2_000 });
    const result = computeOffer(o, DEFAULT_SETTINGS, 'base');
    const flow = cashFlow(result, o);
    expect(flow).toHaveLength(4);
    expect(flow[0]?.rent).toBe(24_000);
    expect(flow[0]?.kept).toBeCloseTo((result.years[0]?.afterTax ?? 0) - 24_000, 6);
    const sum = flow.reduce((a, y) => a + y.kept, 0);
    expect(flow[3]?.cumulative).toBeCloseTo(sum, 6);
  });
});

describe('gapCloser', () => {
  it('finds a base and a sign-on that each close the four-year gap', () => {
    const low = offer({ id: 'l', base: 110_000 });
    const high = offer({ id: 'h', base: 120_000 });
    const c = gapCloser(low, high, DEFAULT_SETTINGS, 'afterTax');
    expect(c).not.toBeNull();
    if (!c) return;
    expect(c.extraBase).toBe(10_000);
    // A one-time sign-on must cover about four years of the after-tax gap.
    expect(c.extraSignOn).toBeGreaterThan(30_000);
    const after = computeOffer({ ...low, signOn: c.extraSignOn }, DEFAULT_SETTINGS, 'base').totals.afterTax;
    expect(after).toBeGreaterThanOrEqual(computeOffer(high, DEFAULT_SETTINGS, 'base').totals.afterTax);
    expect(gapCloser(high, low, DEFAULT_SETTINGS, 'afterTax')).toBeNull();
  });
});

describe('asks and script', () => {
  it('builds asks from the numbers only', () => {
    const a = offer({ id: 'a', company: 'Acme', base: 110_000, marketBase: 118_000, marketSource: 'BLS OEWS', repayMonths: 24, repayMode: 'full', deadline: '2026-12-18' });
    const b = offer({ id: 'b', company: 'Beta', base: 125_000, metroId: 'seattle', deadline: '2027-01-10' });
    const { rows } = analyse([a, b], DEFAULT_SETTINGS);
    const list = asks(rows[0]!, [rows[1]!], DEFAULT_SETTINGS, 'afterTax', '2026-12-14');
    const ids = list.map((x) => x.id);
    // No clawback ask: there is no sign-on to repay. Relocation is a question, not an ask.
    expect(ids).toEqual(['match', 'market', 'signon', 'time']);
    expect(list[0]?.say).toMatch(/\$/);
    const script = callScript(rows[0]!, list);
    expect(script).toContain('Acme');
    expect(script).not.toContain('Beta');
    expect(script).toContain('If that is hard to move');
  });

  it('lists recruiter questions for what the numbers depend on', () => {
    const [first] = sampleOffers();
    expect(questions(first!).length).toBeGreaterThan(0);
    expect(words(offer({ bonusPct: 10 }))).toMatch(/guaranteed/);
    expect(words(offer({}))).toMatch(/relocation/);
    const withSignOn = offer({ id: 's', base: 1, signOn: 10_000, repayMonths: 24, repayMode: 'full' });
    const { rows } = analyse([withSignOn, offer({ id: 't', base: 1 })], DEFAULT_SETTINGS);
    expect(asks(rows[0]!, [rows[1]!], DEFAULT_SETTINGS, 'afterTax', '2026-12-14').map((x) => x.id)).toContain('clawback');
  });
});

describe('sweep fixes', () => {
  it('gapCloser reports Infinity when no amount can close the gap', () => {
    const rich = offer({ id: 'r', base: 5_000_000 });
    const poor = offer({ id: 'p', base: 50_000 });
    const g = gapCloser(poor, rich, DEFAULT_SETTINGS, 'paper');
    expect(g).not.toBeNull();
    expect(g!.extraBase).toBe(Number.POSITIVE_INFINITY);
  });

  it('backloaded ask is skipped when the year percents are invalid', () => {
    const a = offer({ id: 'a', base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 100_000, vestYears: 4, yearPercents: [5, 5, 5] } });
    const b = offer({ id: 'b', base: 100_000 });
    const rows = analyse([a, b], DEFAULT_SETTINGS).rows;
    const out = asks(rows[0]!, [rows[1]!], DEFAULT_SETTINGS, 'paper', '2026-06-01');
    expect(out.some((x) => x.id === 'backloaded')).toBe(false);
  });

  it('deadline with an impossible date gives no time ask', () => {
    const a = offer({ id: 'a', base: 100_000, deadline: '2027-02-31' });
    const b = offer({ id: 'b', base: 100_000 });
    const rows = analyse([a, b], DEFAULT_SETTINGS).rows;
    expect(asks(rows[0]!, [rows[1]!], DEFAULT_SETTINGS, 'paper', '2027-02-27').some((x) => x.id === 'time')).toBe(false);
  });
});

describe('reasons behind the questions', () => {
  const signOn = { base: 100_000, signOn: 10_000, repayMonths: 12 } as const;

  it('a repayment clause brings the job-ending and before-tax questions, with the 22% in dollars', () => {
    expect(words(offer(signOn))).toMatch(/company ends my job.*layoff/);
    expect(words(offer(signOn))).toMatch(/before tax or the amount I received\?.*22%.*\$2,200/);
    expect(words(offer({ ...signOn, repayMonths: 0 }))).not.toMatch(/company ends my job/);
  });

  it('state rules appear only in their state', () => {
    expect(words(offer({ ...signOn, metroId: 'san-diego' }))).toMatch(/January 1, 2027/);
    expect(words(offer({ ...signOn, metroId: 'new-york' }))).toMatch(/December 19, 2026[\s\S]*pay range/);
    expect(words(offer({ ...signOn, metroId: 'new-york', workMode: 'remote' }))).not.toMatch(/pay range/);
    expect(words(offer(signOn))).not.toMatch(/New York|California|pay range/);
  });

  it('asks for the plan summary only when the match vests more slowly than the law allows', () => {
    expect(words(offer({ matchVesting: 'cliff', matchVestYears: 4 }))).toMatch(/plan summary.*3-year maximum/);
    expect(words(offer({ matchVesting: 'cliff', matchVestYears: 3 }))).not.toMatch(/plan summary/);
  });

  it('puts the questions with a reason first', () => {
    const why = questions(offer({ ...signOn, relocation: 5_000, bonusPct: 10 })).map((q) => Boolean(q.why));
    expect(why).toEqual([...why].sort((a, b) => Number(b) - Number(a)));
  });
});

describe('letterFlags: terms of a pasted letter worth changing', () => {
  const flags = (text: string) => letterFlags(readLetter(text), '2026-12-23');
  const base = 'Your annual base salary will be $64,000. ';

  it('flags full repayment, back-loaded stock and a short deadline, with the amounts', () => {
    const list = flags(`${base}You will receive a $6,000 signing bonus. If you leave within 24 months, you must repay the signing bonus in full.
You will also receive restricted stock units worth $20,000 that vest over four years, 10/20/30/40. Please sign and return this letter by December 28, 2026.`);
    expect(list.map((x) => x.id)).toEqual(['backloaded', 'clawback', 'time']);
    expect(list[0]!.why).toBe('Only 10% of the grant vests in year 1. An even split would be 25%.');
    expect(list[1]!.why).toBe('If you left after 12 months, you would owe $6,000. With this change you would owe nothing.');
    expect(list[2]!.why).toContain('5 days');
  });

  it('counts relocation as owed only when the letter says so', () => {
    const text = `${base}You will receive a $6,000 signing bonus. You must repay it in full if you leave within 12 months. We will provide a relocation allowance of $4,000.`;
    expect(flags(text)[0]!.why).toBe('If you left after 6 months, you would owe $6,000. With this change you would owe $3,000.');
    expect(readLetter(text).offer.relocationRepays).toBe(false);
    expect(flags(text.replace('repay it in full', 'repay the sign-on bonus and relocation allowance in full').replace(/ We will provide.*/, '').replace('You must', 'We will provide a relocation allowance of $4,000. You must'))[0]!.why).toContain('$10,000 of sign-on and relocation money');
    const o = offer({ base: 64_000, signOn: 6_000, relocation: 4_000, repayMonths: 12, repayMode: 'full' });
    const rows = analyse([o], DEFAULT_SETTINGS).rows;
    expect(asks(rows[0]!, [], DEFAULT_SETTINGS, 'power', '2026-12-23')[0]!.why).toContain('$10,000 of sign-on and relocation money');
  });

  it('has nothing to say about ordinary terms, or about terms the letter leaves out', () => {
    expect(flags(base)).toEqual([]);
    expect(flags(`${base}You will receive a $6,000 signing bonus. You must repay a prorated share if you leave within 12 months.`)).toEqual([]);
  });
});

describe('repayment wording found by the round 12 review', () => {
  const read = (clause: string) => readLetter(`Your annual base salary will be $64,000. You will receive a $10,000 signing bonus. ${clause}`).offer;

  it('owes nothing when the letter says so', () => {
    for (const clause of [
      'You will not be required to repay it if you leave within 24 months.',
      'There is no obligation to repay the bonus if you leave within 24 months.',
      "You won't have to repay the bonus if you leave within 24 months.",
    ]) expect(read(clause).repayMonths, clause).toBeUndefined();
    expect(read('If you do not stay 24 months, you must repay the bonus in full.').repayMonths).toBe(24);
  });

  it('reads a share for each month as prorated', () => {
    for (const clause of [
      'If you leave within 24 months, you must repay a proportionate amount for the months not worked.',
      'If you leave within 24 months, you must repay 1/24 of it for each month remaining.',
    ]) expect(read(clause).repayMode, clause).toBe('prorated');
  });

  it('never asks for a longer clause, and leaves a one-month clause alone', () => {
    const at = (repayMonths: number) => {
      const o = offer({ base: 64_000, signOn: 6_000, repayMonths, repayMode: 'full' });
      return asks(analyse([o], DEFAULT_SETTINGS).rows[0]!, [], DEFAULT_SETTINGS, 'power', '2026-12-23').find((x) => x.id === 'clawback');
    };
    expect(at(1)).toBeUndefined();
    expect(`${at(6)!.ask} ${at(6)!.say}`).not.toContain('12 months');
    expect(at(24)!.say).toContain('12 months');
  });

  it('does not call an even split back-loaded, or ask for a sign-on nobody would say', () => {
    const o = offer({ base: 100_000, signOn: 1_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 30_000, vestYears: 3, yearPercents: [33, 33, 34] } });
    const rich = offer({ id: 'r', base: 160_000 });
    const { rows } = analyse([o, rich], DEFAULT_SETTINGS);
    const list = asks(rows[0]!, [rows[1]!], DEFAULT_SETTINGS, 'power', '2026-12-23');
    expect(list.map((x) => x.id)).toEqual(['match']);
    expect(list[0]!.say).not.toContain('sign-on');
  });
});
