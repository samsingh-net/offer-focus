import { getMetro, RPP_DATA_YEAR, RPP_RELEASED } from '../data/metros';
import { FEDERAL_SOURCES_READ, TAX_SOURCES_READ } from '../data/taxRules';
import { careerScore } from './career';
import type { CareerScore } from './career';
import { computeOffer, startGaps } from './comp';
import type { StartGap } from './comp';
import { dollars, usd } from './format';
import type { Offer, OfferResult, ScenarioKey, Settings } from './types';
import { HORIZON_YEARS, SCENARIO_KEYS } from './types';

/** The four "lens stops": the same pay seen through progressively more reality. */
export type LensKey = 'paper' | 'afterTax' | 'power' | 'left';
/** Which slice of time to compare. */
export type PeriodKey = 'y1' | 'y2' | 'y3' | 'y4' | 'avg';

export const LENS_KEYS: readonly LensKey[] = ['paper', 'afterTax', 'power', 'left'];
export const PERIOD_KEYS: readonly PeriodKey[] = ['y1', 'y2', 'y3', 'y4', 'avg'];

export const LENS_LABEL: Record<LensKey, string> = {
  paper: 'On paper',
  afterTax: 'After tax',
  power: 'After cost of living',
  left: 'Left over',
};

/** Where the tax figures and the price levels come from, and their dates. Shown beside the numbers they produce. */
export const TAX_SOURCE = `2027 federal tax rules, read from official documents on ${FEDERAL_SOURCES_READ}. State and city taxes still use 2026 rules, read on ${TAX_SOURCES_READ}.`;
export const PRICE_SOURCE = `Cost of living uses Bureau of Economic Analysis Regional Price Parities, ${RPP_DATA_YEAR}, released ${RPP_RELEASED}.`;

export const LENS_HELP: Record<LensKey, string> = {
  paper: 'Total compensation as the offer letter adds it up: salary, bonus, sign-on, equity, 401(k) match and benefits, before any tax.',
  afterTax: 'What you can spend: cash and sellable stock after federal, state, city and payroll taxes and your health premium.',
  power: 'After-tax pay restated in average US prices, using the metro area’s price level from the Bureau of Economic Analysis.',
  left: 'After-tax pay minus your yearly budget, with that budget priced at each metro area’s price level.',
};

export const PERIOD_LABEL: Record<PeriodKey, string> = {
  y1: 'Year 1',
  y2: 'Year 2',
  y3: 'Year 3',
  y4: 'Year 4',
  avg: '4-year average',
};

export const SCENARIO_LABEL: Record<ScenarioKey, string> = { down: 'Down', base: 'Flat', up: 'Up' };

/** An offer joins the comparison once it has a base salary; until then it is a blank form, not a $0 offer. */
export const hasPay = (offer: Offer): boolean => offer.base > 0;

export interface Row {
  offer: Offer;
  /** Position among all the offers typed, blank ones included: 0 to 3. Sets the letter and the colour. */
  slot: number;
  /** A, B, C or D by slot. */
  letter: string;
  /** Name to show: the company, or "Offer A" if it is blank. */
  name: string;
  metroName: string;
  results: Record<ScenarioKey, OfferResult>;
  career: CareerScore;
}

export interface Analysis {
  /** The offers being compared: those with pay typed. */
  rows: Row[];
  /** Offers left out because no base salary is typed yet. */
  skipped: { id: string; letter: string; name: string }[];
  gaps: StartGap[];
}

/** `offers` in slot order; null is a slot with no offer in it, so the others keep their letter and colour. */
export function analyse(offers: (Offer | null)[], settings: Settings): Analysis {
  const rows: Row[] = [];
  const skipped: Analysis['skipped'] = [];
  offers.forEach((offer, slot) => {
    if (!offer) return;
    const letter = String.fromCharCode(65 + slot);
    const name = offer.company.trim() || `Offer ${letter}`;
    if (!hasPay(offer)) {
      skipped.push({ id: offer.id, letter, name });
      return;
    }
    const results = {} as Record<ScenarioKey, OfferResult>;
    for (const key of SCENARIO_KEYS) results[key] = computeOffer(offer, settings, key);
    rows.push({
      offer,
      slot,
      letter,
      name,
      metroName: getMetro(offer.metroId).name,
      results,
      career: careerScore(offer.ratings, settings.weights),
    });
  });
  return { rows, skipped, gaps: startGaps(rows.map((r) => r.offer), settings) };
}

/** One sentence naming the offers left out of the comparison, or '' when none were. */
export function skippedNote(skipped: Analysis['skipped']): string {
  if (skipped.length === 0) return '';
  const names = skipped.map((s) => s.name);
  const last = names.pop();
  const list = names.length ? `${names.join(', ')} and ${last}` : last;
  return skipped.length === 1
    ? `${list} has no base salary yet, so it is not compared.`
    : `${list} have no base salary yet, so they are not compared.`;
}

/** The value of one lens for one offer over one period. */
export function metric(result: OfferResult, lens: LensKey, period: PeriodKey): number {
  if (period === 'avg') {
    const t = result.totals;
    const total = lens === 'paper' ? t.totalComp : lens === 'afterTax' ? t.afterTax : lens === 'power' ? t.purchasingPower : t.leftOver;
    return total / HORIZON_YEARS;
  }
  const year = result.years[Number(period.slice(1)) - 1];
  if (!year) return 0;
  return lens === 'paper' ? year.totalComp : lens === 'afterTax' ? year.afterTax : lens === 'power' ? year.purchasingPower : year.leftOver;
}

/** Paper (unsellable) equity in the period, which after-tax lenses leave out. */
export function paperEquity(result: OfferResult, period: PeriodKey): number {
  if (period === 'avg') return result.totals.illiquidEquity / HORIZON_YEARS;
  return result.years[Number(period.slice(1)) - 1]?.illiquidEquity ?? 0;
}

export interface Ranked {
  row: Row;
  /** Whole dollars, as shown. */
  value: number;
  /** Difference from the leader's shown value (0 for the leader, negative otherwise), so gap and totals always agree. */
  behind: number;
}

/** Rows sorted best-first on a lens. Ties keep input order. */
export function rank(rows: Row[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey): Ranked[] {
  const scored = rows.map((row, index) => ({ row, index, value: metric(row.results[scenario], lens, period) }));
  scored.sort((a, b) => b.value - a.value || a.index - b.index);
  const top = dollars(scored[0]?.value ?? 0);
  return scored.map(({ row, value }) => ({ row, value: dollars(value), behind: dollars(value) - top }));
}

/** "A leads B by $X a year" for a lens, or a single-offer statement. */
export function leadSentence(ranked: Ranked[], lens: LensKey, period: PeriodKey): string {
  const first = ranked[0];
  const second = ranked[1];
  if (!first) return '';
  const per = period === 'avg' ? 'a year' : `in ${PERIOD_LABEL[period].toLowerCase()}`;
  if (!second) return `${first.row.name}: ${usd(first.value)} ${per}, ${LENS_LABEL[lens].toLowerCase()}.`;
  const gap = first.value - second.value;
  if (Math.round(gap) === 0) return `${first.row.name} and ${second.row.name} are level ${LENS_LABEL[lens].toLowerCase()}.`;
  return `${first.row.name} leads ${second.row.name} by ${usd(gap)} ${per}.`;
}

export interface Insights {
  /** Leader on each lens: 4-year average, flat share price. */
  leaders: Record<LensKey, Ranked[]>;
  /** True when the after-cost-of-living leader is the same in the down, flat and up scenarios. */
  robust: boolean;
  /** Leader after cost of living in each scenario. */
  scenarioLeaders: Record<ScenarioKey, Ranked | undefined>;
  careerRanked: { row: Row; score: number }[];
  /** Plain-English sentences, most important first. */
  sentences: string[];
}

export function insights(analysis: Analysis): Insights {
  const { rows } = analysis;
  const leaders = {} as Record<LensKey, Ranked[]>;
  for (const lens of LENS_KEYS) leaders[lens] = rank(rows, lens, 'avg', 'base');
  const scenarioLeaders = {} as Record<ScenarioKey, Ranked | undefined>;
  for (const key of SCENARIO_KEYS) scenarioLeaders[key] = rank(rows, 'power', 'avg', key)[0];
  const moneyLeader = leaders.power[0];
  const robust = SCENARIO_KEYS.every((k) => scenarioLeaders[k]?.row.offer.id === moneyLeader?.row.offer.id);

  const careerRanked = rows
    .filter((r) => r.career.score !== null)
    .map((row) => ({ row, score: row.career.score as number }))
    .sort((a, b) => b.score - a.score);

  const sentences: string[] = [];
  if (rows.length >= 2 && moneyLeader) {
    const paper = leaders.paper;
    const power = leaders.power;
    sentences.push(`On paper: ${leadSentence(paper, 'paper', 'avg')}`);
    if (paper[0]?.row.offer.id !== power[0]?.row.offer.id) {
      sentences.push(`After tax and cost of living the order changes: ${leadSentence(power, 'power', 'avg')}`);
    } else {
      sentences.push(`After tax and cost of living: ${leadSentence(power, 'power', 'avg')}`);
    }
    const anyEquity = rows.some((r) => r.offer.equity.kind !== 'none');
    const moneyTied = Math.round(power[1]?.behind ?? -1) === 0;
    if (!anyEquity || moneyTied) {
      // Nothing useful to say about share-price scenarios.
    } else if (robust) {
      sentences.push(`${moneyLeader.row.name} stays ahead after cost of living whether the share price falls, stays flat or rises.`);
    } else {
      const parts = SCENARIO_KEYS.map((k) => `${SCENARIO_LABEL[k].toLowerCase()}: ${scenarioLeaders[k]?.row.name ?? 'n/a'}`);
      sentences.push(`The leader after cost of living depends on the share price (${parts.join('; ')}).`);
    }
    const careerTop = careerRanked[0];
    const careerSecond = careerRanked[1];
    if (careerTop && careerRanked.length === rows.length) {
      if (careerSecond && Math.round(careerTop.score) === Math.round(careerSecond.score)) {
        sentences.push(`On your career weights, ${careerTop.row.name} and ${careerSecond.row.name} score the same (${Math.round(careerTop.score)} out of 100).`);
      } else {
        sentences.push(`On your career weights, ${careerTop.row.name} scores highest (${Math.round(careerTop.score)} out of 100).`);
      }
      const careerTied = careerSecond !== undefined && Math.round(careerTop.score) === Math.round(careerSecond.score);
      if (careerTied || moneyTied) {
        // A tie on either side: there is no clear trade-off to state.
      } else if (careerTop.row.offer.id !== moneyLeader.row.offer.id) {
        const careerTopMoney = power.find((r) => r.row.offer.id === careerTop.row.offer.id);
        const moneyLeaderScore = careerRanked.find((c) => c.row.offer.id === moneyLeader.row.offer.id);
        if (careerTopMoney && moneyLeaderScore) {
          sentences.push(
            `The trade-off: choosing ${careerTop.row.name} over ${moneyLeader.row.name} costs about ${usd(-careerTopMoney.behind)} a year after tax and cost of living, for ${Math.round(careerTop.score - moneyLeaderScore.score)} more points of career value.`,
          );
        }
      } else {
        sentences.push(`${moneyLeader.row.name} leads on both money and career value.`);
      }
    } else if (rows.length > 0) {
      sentences.push('Rate every offer on all four career factors to see a career value score.');
    }
  }
  const late = analysis.gaps
    .filter((g) => g.daysLater > 0)
    .map((g) => {
      const row = rows.find((r) => r.offer.id === g.offerId);
      return row ? `${row.name} starts ${g.daysLater} days later (about ${usd(g.payForgone)} of after-tax pay not earned in that time)` : '';
    })
    .filter(Boolean);
  if (late.length > 0) sentences.push(`Start dates differ. Compared with the earliest start: ${late.join('; ')}.`);
  return { leaders, robust, scenarioLeaders, careerRanked, sentences };
}
