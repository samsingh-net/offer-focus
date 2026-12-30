import { perHourLeader, repaymentOwed, timeValue } from './extras';
import { usd } from './format';
import { priceWords, race, yearValue } from './plan';
import { bridge, cityName } from './shown';
import type { LensKey, PeriodKey, Ranked, Row } from './summary';
import { rank } from './summary';
import type { ScenarioKey, Settings } from './types';

/**
 * The words on the Answer screen: one headline, then a short answer to each question a first
 * offer raises. Every figure is one the ranked list or the breakdown also shows.
 */

const MEASURE: Record<LensKey, string> = {
  paper: 'before any tax',
  afterTax: 'after tax',
  power: 'after tax and cost of living',
  left: 'after tax and your yearly spending',
};
const VERB: Record<LensKey, string> = {
  paper: 'pays more on paper',
  afterTax: 'pays you more',
  power: 'pays you more',
  left: 'leaves you more',
};

const yearOf = (period: PeriodKey) => (period === 'avg' ? null : Number(period.slice(1)));
const per = (period: PeriodKey) => (period === 'avg' ? 'a year' : `in year ${yearOf(period)}`);

export interface Headline {
  /** The leader's colour slot; null when the top offers are level. */
  slot: number | null;
  title: string;
  /** The gap, set in bold before `rest`. */
  strong: string;
  rest: string;
  /** For the strip over a detail screen on a phone. */
  short: string;
}

export function headline(ranked: Ranked[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey, settings: Settings): Headline | null {
  const [first, second] = ranked;
  if (!first) return null;
  const growth = settings.scenarioGrowthPct[scenario];
  const price = scenario === 'base' && growth === 0 ? '' : `, if the share price ${priceWords(growth)}`;
  const measure = `${MEASURE[lens]}${price}`;
  if (!second) {
    const worth = lens === 'left' ? 'leaves you' : lens === 'afterTax' ? 'pays you' : 'is worth';
    const title = `${first.row.name} ${worth} ${usd(first.value)} ${per(period)}`;
    return {
      slot: first.row.slot,
      title: `${title}.`,
      strong: '',
      rest: `${measure[0]!.toUpperCase()}${measure.slice(1)}. Add a second offer to see which pays more.`,
      short: title,
    };
  }
  if (second.behind === 0) {
    const level = ranked.filter((r) => r.behind === 0);
    const who = level.length === 2 ? `${first.row.name} and ${second.row.name} are level` : 'The top offers are level';
    return { slot: null, title: `${who}.`, strong: `${usd(first.value)} each ${per(period)}`, rest: `, ${measure}.`, short: who };
  }
  const gap = usd(first.value - second.value);
  return {
    slot: first.row.slot,
    title: `${first.row.name} ${VERB[lens]}.`,
    strong: period === 'avg' ? `${gap} a year more` : `${gap} more ${per(period)}`,
    rest: ` than ${second.row.name}, ${measure}.`,
    short: `${first.row.name}, by ${gap} ${per(period)}`,
  };
}

export type CheckId = 'why' | 'years' | 'stock' | 'leave' | 'life';
export const CHECK_IDS: readonly CheckId[] = ['why', 'years', 'stock', 'leave', 'life'];
export interface Check {
  id: CheckId;
  question: string;
  answer: string;
}

/** The two offers a breakdown should open on: the leader, and the one it is hardest to believe it beats. */
export function pairToExplain(rows: Row[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey): { leader: Row; other: Row | null; flipped: boolean } | null {
  const now = rank(rows, lens, period, scenario);
  const paper = rank(rows, 'paper', period, scenario)[0];
  if (!now[0] || !paper) return null;
  // A tie on either side is not a change of order.
  const flipped = lens !== 'paper' && now.find((r) => r.row === paper.row)!.behind < 0;
  return { leader: now[0].row, other: flipped ? paper.row : (now[1]?.row ?? null), flipped };
}

function why(rows: Row[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey): Check | null {
  const pair = pairToExplain(rows, lens, period, scenario);
  if (!pair) return null;
  const { leader, other, flipped } = pair;
  const mine = bridge(leader, lens, period, scenario);
  if (!flipped || !other) {
    const tax = -mine.steps[0]!.amount;
    return { id: 'why', question: 'How does it add up?', answer: `${usd(tax)} ${per(period)} goes to tax at ${leader.name}` };
  }
  // The step that costs the paper leader the most, next to the offer that passed it.
  const theirs = bridge(other, lens, period, scenario);
  const worst = theirs.steps.map((s, i) => ({ key: s.key, more: mine.steps[i]!.amount - s.amount })).sort((a, b) => b.more - a.more)[0]!;
  const amount = usd(worst.more);
  const answer =
    worst.key === 'tax'
      ? `${amount} more tax ${per(period)} at ${other.name}`
      : worst.key === 'aside'
        ? `${amount} more of the pay at ${other.name} is not cash`
        : `Prices in ${cityName(other.metroName)} take ${amount} more ${per(period)}`;
  return { id: 'why', question: 'Why did the order change?', answer };
}

function years(rows: Row[], lens: LensKey, scenario: ScenarioKey): Check {
  const only = rows.length === 1 ? rows[0]! : null;
  if (only) {
    const y = only.results[scenario].years;
    return {
      id: 'years',
      question: 'What changes from year to year?',
      answer: `${usd(yearValue(y[0]!, lens))} in year 1, ${usd(yearValue(y[y.length - 1]!, lens))} in year ${y.length}`,
    };
  }
  const question = 'Is it true every year?';
  const names = new Map(rows.map((r) => [r.offer.id, r.name]));
  // Runs of years with the same leader; null is a level year.
  const runs: { name: string | null; from: number; to: number }[] = [];
  for (const y of race(rows, lens, scenario).years) {
    const name = y.margin === 0 ? null : (names.get(y.leaderId) ?? null);
    const last = runs[runs.length - 1];
    if (last && last.name === name) last.to = y.year;
    else runs.push({ name, from: y.year, to: y.year });
  }
  const [a, b] = runs;
  if (!b) return { id: 'years', question, answer: a!.name ? `Yes, ${a!.name} leads all four years` : 'Level in all four years' };
  if (runs.length > 2) return { id: 'years', question, answer: `The lead changes ${runs.length - 1} times in four years` };
  const span = a!.from === a!.to ? `year ${a!.from}` : `years ${a!.from} to ${a!.to}`;
  const start = a!.name ? `${a!.name} leads in ${span}` : `Level in ${span}`;
  return { id: 'years', question, answer: `${start}, then ${b.name ?? 'level'}` };
}

function stock(rows: Row[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey, settings: Settings): Check | null {
  if (!rows.some((r) => r.results.base.totals.equity > 0 || r.results.up.totals.equity > 0)) return null;
  // Already looking at the fall? Then the open question is the rise.
  const other: ScenarioKey = scenario === 'down' ? 'up' : 'down';
  const growth = settings.scenarioGrowthPct[other];
  const question = growth < 0 ? 'What if the stock drops?' : growth > 0 ? 'What if the stock rises?' : 'What if the stock stays flat?';
  if (rows.length === 1) {
    const paid = (k: ScenarioKey) => usd(rows[0]!.results[k].totals.equity);
    return { id: 'stock', question, answer: `It pays ${paid(other)} over four years, not ${paid(scenario)}` };
  }
  const now = rank(rows, lens, period, scenario)[0]!.row;
  const [first, second] = rank(rows, lens, period, other);
  const answer = second!.behind === 0 ? 'Then the top two are level' : first!.row === now ? `${now.name} still leads` : `Then ${first!.row.name} leads`;
  return { id: 'stock', question, answer };
}

function leave(rows: Row[], leader: Row): Check {
  const owed = (r: Row) => repaymentOwed(r.offer, 0);
  const worst = owed(leader) > 0 ? leader : [...rows].sort((a, b) => owed(b) - owed(a))[0]!;
  return {
    id: 'leave',
    question: 'What if I leave early?',
    answer: owed(worst) > 0 ? `You may owe ${worst.name} up to ${usd(owed(worst))}` : 'No repayment terms entered',
  };
}

function life(rows: Row[]): Check {
  const hourly = rows.map((r) => timeValue(r.offer, r.results.base)?.powerPerHour ?? null);
  const lead = perHourLeader(hourly);
  const only = rows.length === 1 ? hourly[0] : null;
  const answer = only
    ? `$${only.toFixed(2)} for each hour you give it`
    : !lead
      ? 'Your rent, hours and commute for each offer'
      : lead.tie
        ? 'Pay per hour is about the same'
        : `${rows[lead.index]!.name} pays the most per hour`;
  return { id: 'life', question: 'What about rent and hours?', answer };
}

export function checks(rows: Row[], lens: LensKey, period: PeriodKey, scenario: ScenarioKey, settings: Settings): Check[] {
  const leader = rank(rows, lens, period, scenario)[0]?.row;
  if (!leader) return [];
  return [why(rows, lens, period, scenario), years(rows, lens, scenario), stock(rows, lens, period, scenario, settings), leave(rows, leader), life(rows)].filter(
    (c): c is Check => c !== null,
  );
}
