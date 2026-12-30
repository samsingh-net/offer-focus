import { describe, expect, it } from 'vitest';
import { sampleOffers } from '../src/data/samples';
import { checks, headline } from '../src/engine/answer';
import { DEFAULT_SETTINGS, blankEquity, blankOffer } from '../src/engine/defaults';
import { usd } from '../src/engine/format';
import { LENS_KEYS, PERIOD_KEYS, analyse, rank } from '../src/engine/summary';
import type { LensKey, PeriodKey } from '../src/engine/summary';
import type { Offer, ScenarioKey } from '../src/engine/types';
import { SCENARIO_KEYS } from '../src/engine/types';

const offer = (id: string, over: Partial<Offer>): Offer => ({ ...blankOffer(id), metroId: 'austin', ...over });
const say = (offers: Offer[], lens: LensKey = 'power', period: PeriodKey = 'avg', scenario: ScenarioKey = 'base') =>
  headline(rank(analyse(offers, DEFAULT_SETTINGS).rows, lens, period, scenario), lens, period, scenario, DEFAULT_SETTINGS);
const ask = (offers: Offer[], lens: LensKey = 'power', period: PeriodKey = 'avg', scenario: ScenarioKey = 'base') =>
  Object.fromEntries(checks(analyse(offers, DEFAULT_SETTINGS).rows, lens, period, scenario, DEFAULT_SETTINGS).map((c) => [c.id, c]));

describe('the headline', () => {
  it('names the better offer first, then by how much and on what measure', () => {
    expect(say(sampleOffers())).toEqual({
      slot: 1,
      title: 'Otterworks pays you more.',
      strong: '$2,695 a year more',
      rest: ' than Quillfeather Systems, after tax and cost of living.',
      short: 'Otterworks, by $2,695 a year',
    });
    expect(say(sampleOffers(), 'paper')!.title).toBe('Quillfeather Systems pays more on paper.');
    expect(say(sampleOffers(), 'left')!.title).toBe('Quillfeather Systems leaves you more.');
  });

  it('says which year and which share price when they are not the usual ones', () => {
    const h = say(sampleOffers(), 'power', 'y1', 'down');
    expect(h!.strong).toMatch(/^\$[\d,]+ more in year 1$/);
    expect(h!.rest).toMatch(/, if the share price falls 20% a year\.$/);
  });

  it('always quotes the difference of the two totals listed under it', () => {
    const { rows } = analyse(sampleOffers(), DEFAULT_SETTINGS);
    for (const lens of LENS_KEYS) for (const period of PERIOD_KEYS) for (const scenario of SCENARIO_KEYS) {
      const [a, b] = rank(rows, lens, period, scenario);
      expect(say(sampleOffers(), lens, period, scenario)!.strong.startsWith(usd(a!.value - b!.value))).toBe(true);
    }
  });

  it('level offers are level, not a win by $0', () => {
    const h = say([offer('a', { company: 'Alpha', base: 100_000 }), offer('b', { company: 'Beta', base: 100_000 })]);
    expect(h).toMatchObject({ slot: null, title: 'Alpha and Beta are level.' });
    expect(h!.strong + h!.rest).not.toMatch(/\$0/);
  });

  it('one offer: what it is worth, and no comparison', () => {
    const h = say([offer('a', { company: 'Alpha', base: 100_000 })]);
    expect(h!.title).toMatch(/^Alpha is worth \$[\d,]+ a year\.$/);
    expect(h!.rest).toMatch(/Add a second offer/);
  });

  it('nothing to say without pay', () => {
    expect(say([offer('a', {})])).toBeNull();
  });
});

describe('the questions under the answer, each with its short answer', () => {
  it('the sample', () => {
    const c = ask(sampleOffers());
    expect(Object.keys(c)).toEqual(['why', 'years', 'stock', 'leave', 'life']);
    expect(c.why).toMatchObject({ question: 'Why did the order change?', answer: '$24,569 more tax a year at Quillfeather Systems' });
    expect(c.years).toMatchObject({ question: 'Is it true every year?', answer: 'Quillfeather Systems leads in year 1, then Otterworks' });
    expect(c.stock).toMatchObject({ question: 'What if the stock drops?', answer: 'Otterworks still leads' });
    expect(c.leave).toMatchObject({ question: 'What if I leave early?', answer: 'You may owe Otterworks up to $38,000' });
    expect(c.life!.answer).toBe('Pay per hour is about the same');
  });

  it('does not claim the order changed when it did not', () => {
    const c = ask([offer('a', { company: 'Alpha', base: 120_000 }), offer('b', { company: 'Beta', base: 100_000 })]);
    expect(c.why!.question).toBe('How does it add up?');
    expect(c.why!.answer).toMatch(/^\$[\d,]+ a year goes to tax at Alpha$/);
    expect(c.years!.answer).toBe('Yes, Alpha leads all four years');
    expect(c.leave!.answer).toBe('No repayment terms entered');
  });

  it('leaves stock out when no offer has any', () => {
    expect(ask([offer('a', { base: 120_000 }), offer('b', { base: 100_000 })]).stock).toBeUndefined();
  });

  it('says who leads instead when a fall in the stock changes the answer', () => {
    const stocky = offer('a', { company: 'Alpha', base: 100_000, equity: { ...blankEquity(), kind: 'rsu', grantValue: 100_000 } });
    const steady = offer('b', { company: 'Beta', base: 122_000 });
    expect(ask([stocky, steady]).stock!.answer).toBe('Then Beta leads');
  });

  it('names prices when the city is what changes the order', () => {
    const c = ask([offer('a', { company: 'Alpha', base: 101_000, metroId: 'miami' }), offer('b', { company: 'Beta', base: 100_000, metroId: 'austin' })]);
    expect(c.why!.question).toBe('Why did the order change?');
    expect(c.why!.answer).toMatch(/^Prices in Miami take \$[\d,]+ more a year$/);
  });

  it('works for one offer', () => {
    const c = ask([offer('a', { company: 'Alpha', base: 100_000, signOn: 10_000 })]);
    expect(c.years!.question).toBe('What changes from year to year?');
    expect(c.years!.answer).toMatch(/^\$[\d,]+ in year 1, \$[\d,]+ in year 4$/);
    expect(c.life!.answer).toMatch(/^\$\d+\.\d\d for each hour you give it$/);
  });
});
