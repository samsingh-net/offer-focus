import { computeOffer } from './comp';
import { getMetro } from '../data/metros';
import { IRS_LIMITS_2027 } from '../data/taxRules';
import { blankEquity, blankOffer } from './defaults';
import { marketGap, matchVestingWarning, repaymentOwed } from './extras';
import { ASK_HEALTH, ASK_JOB_ENDS, ASK_MOVING_TAX } from './letter';
import type { LetterResult } from './letter';
import { isValidYearPercents, vestingEvents } from './vesting';
import { dollars, parseIsoDate, usd } from './format';
import type { LensKey, Row } from './summary';
import { HORIZON_YEARS } from './types';
import type { Offer, OfferResult, ScenarioKey, Settings, YearResult } from './types';

/**
 * Round-3 features (2026-12-14): who leads each year and when the lead changes, the cash
 * you keep after tax and rent over four years, and a negotiation helper. All pure
 * functions of your own numbers: nothing here stores or sends anything.
 */

const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

export function yearValue(y: YearResult, lens: LensKey): number {
  return lens === 'paper' ? y.totalComp : lens === 'afterTax' ? y.afterTax : lens === 'power' ? y.purchasingPower : y.leftOver;
}

/* ───────────── Who leads each year, and the break-even year ───────────── */

export interface YearLead {
  year: number;
  /** Leader in that year alone. */
  leaderId: string;
  /** Leader's margin over second place in that year (0 if level), from the whole-dollar figures shown. */
  margin: number;
  /** Leader on the running total from year 1 to this year. */
  cumulativeLeaderId: string;
  cumulativeMargin: number;
}

export interface Race {
  years: YearLead[];
  /** The year the running-total lead first changes hands, with who passes whom. null if it never does. */
  crossover: { year: number; passerId: string; passedId: string } | null;
}

function leaderOf(values: { id: string; v: number }[]): { id: string; margin: number } {
  const sorted = [...values].sort((a, b) => b.v - a.v);
  const first = sorted[0];
  const second = sorted[1];
  if (!first) return { id: '', margin: 0 };
  return { id: first.id, margin: second ? first.v - second.v : 0 };
}

export function race(rows: Row[], lens: LensKey, scenario: ScenarioKey): Race {
  const years: YearLead[] = [];
  const running = new Map<string, number>();
  let crossover: Race['crossover'] = null;
  for (let y = 1; y <= HORIZON_YEARS; y++) {
    const single = rows.map((r) => ({ id: r.offer.id, v: dollars(yearValue(r.results[scenario].years[y - 1] as YearResult, lens)) }));
    for (const s of single) running.set(s.id, (running.get(s.id) ?? 0) + s.v);
    const cumulative = rows.map((r) => ({ id: r.offer.id, v: running.get(r.offer.id) ?? 0 }));
    const a = leaderOf(single);
    const c = leaderOf(cumulative);
    const prev = years[years.length - 1];
    // A pass needs a clear leader before and after: a tie broken by list order is not a pass.
    if (!crossover && prev && prev.cumulativeLeaderId !== c.id && Math.round(c.margin) > 0 && Math.round(prev.cumulativeMargin) > 0) {
      crossover = { year: y, passerId: c.id, passedId: prev.cumulativeLeaderId };
    }
    years.push({ year: y, leaderId: a.id, margin: a.margin, cumulativeLeaderId: c.id, cumulativeMargin: c.margin });
  }
  return { years, crossover };
}

/* ───────────── Cash kept after tax and rent ───────────── */

export interface CashYear {
  year: number;
  afterTax: number;
  rent: number;
  /** After-tax pay minus rent for the year. */
  kept: number;
  /** Running total of `kept` from year 1. */
  cumulative: number;
}

/**
 * After-tax pay less a year of your rent (rent rising by the raise you entered is not assumed:
 * rent is held flat, as typed). Sellable stock counts in the year it vests; paper equity in a
 * private company does not, because it is not cash.
 */
export function cashFlow(result: OfferResult, offer: Offer): CashYear[] {
  const rent = pos(offer.rentMonthly) * 12;
  let total = 0;
  return result.years.map((y) => {
    const kept = y.afterTax - rent;
    total += kept;
    return { year: y.year, afterTax: y.afterTax, rent, kept, cumulative: total };
  });
}

/* ───────────── What changes after year 1 ───────────── */

const oneTime = (y: YearResult): number => y.signOn + y.relocation;

/**
 * Plain sentences about the two things a first offer hides in its headline number: one-time
 * cash that does not repeat, and a vesting cliff. Empty when neither applies.
 */
export function yearNotes(offer: Offer, result: OfferResult): string[] {
  const notes: string[] = [];
  const years = result.years;

  // Each year in which less one-time cash arrives than the year before.
  for (let i = 0; i + 1 < years.length; i += 1) {
    const a = years[i]!;
    const b = years[i + 1]!;
    const gone = oneTime(a) - oneTime(b);
    if (gone <= 0) continue;
    const label =
      a.signOn > 0 && a.relocation > 0 ? 'sign-on and relocation money' : a.signOn > 0 ? 'sign-on bonus' : 'relocation money';
    const drop = dollars(a.totalComp) - dollars(b.totalComp);
    notes.push(
      // The one-time cash is the whole change only when nothing else (a raise, stock) moved the year.
      drop === Math.round(gone)
        ? `Year ${b.year} pays ${usd(drop)} less than year ${a.year}: ${usd(gone)} of ${label} does not repeat.`
        : drop > 0
          ? `${usd(gone)} of ${label} does not repeat after year ${a.year}. With everything else counted, year ${b.year} pays ${usd(drop)} less.`
          : drop < 0
            ? `${usd(gone)} of ${label} does not repeat after year ${a.year}, but year ${b.year} still pays ${usd(-drop)} more.`
            : `${usd(gone)} of ${label} does not repeat after year ${a.year}; year ${b.year} pays about the same.`,
    );
  }

  const eq = offer.equity;
  const granted = eq.kind === 'rsu' ? eq.grantValue > 0 : eq.kind === 'options' ? eq.optionCount > 0 : false;
  const first = granted && eq.cliffMonths > 0 ? vestingEvents(eq)[0] : undefined;
  if (first && first.month >= 6) {
    const emptyYears = Math.floor((first.month - 1) / 12);
    const gap = emptyYears === 0 ? '' : emptyYears === 1 ? ', so year 1 has none' : `, so years 1 to ${emptyYears} have none`;
    const pct = Number((first.fraction * 100).toFixed(1));
    notes.push(
      `No stock vests in the first ${first.month} months${gap}. Then ${pct}% of the grant vests at once. Leave before that and you keep none of it.`,
    );
  }
  return notes;
}

/* ───────────── The stock part of an offer, in plain words ───────────── */

const cents = (v: number) => `$${v.toFixed(2)}`;
export const priceWords = (growthPct: number) =>
  growthPct < 0 ? `falls ${-growthPct}% a year` : growthPct > 0 ? `rises ${growthPct}% a year` : 'stays flat';
const listWords = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/**
 * What the grant is, what it pays under each share-price what-if, and how much of the offer
 * rides on it. Empty when the offer has no stock.
 */
export function equityStory(offer: Offer, results: Record<ScenarioKey, OfferResult>, growthPct: Record<ScenarioKey, number>): string[] {
  const eq = offer.equity;
  const story: string[] = [];
  // A grant with no vesting length never vests in the engine, so there is nothing true to say about it.
  if (eq.vestYears <= 0) return [];
  if (eq.kind === 'rsu' && eq.grantValue > 0) {
    story.push(
      `RSUs: ${usd(eq.grantValue)} of company shares, given to you in pieces over ${eq.vestYears} year${eq.vestYears === 1 ? '' : 's'} for as long as you stay.`,
    );
  } else if (eq.kind === 'options' && eq.optionCount > 0) {
    const each = Math.max(0, eq.sharePrice - eq.strikePrice);
    story.push(
      `Options: the right to buy ${eq.optionCount.toLocaleString('en-US')} shares at ${cents(eq.strikePrice)} each. They pay only the part of the share price above ${cents(eq.strikePrice)}; today that is ${cents(each)} a share.`,
    );
    if (each === 0) story.push('Today the share value is not above the strike price, so these options pay nothing unless the price rises.');
  } else {
    return [];
  }

  // An even split typed by hand (33.3, 33.3, 33.4) is not worth a sentence.
  if (isValidYearPercents(eq) && Math.max(...(eq.yearPercents as number[])) - Math.min(...(eq.yearPercents as number[])) >= 1) {
    const percents = (eq.yearPercents as number[]).map((p) => `${p}%`);
    story.push(`The pieces are not equal: ${listWords(percents)} of the grant in years 1 to ${percents.length}.`);
  }
  if (eq.kind === 'rsu' && eq.refresherValue > 0 && eq.refresherVestYears > 0) {
    story.push(
      `You also assumed a new ${usd(eq.refresherValue)} grant on each work anniversary, each one vesting over ${eq.refresherVestYears} year${eq.refresherVestYears === 1 ? '' : 's'}.`,
    );
  }

  // Two what-ifs set to the same percent are one case; cases read from the lowest share price up.
  const cases = [...new Map((['down', 'base', 'up'] as const).map((k) => [growthPct[k], results[k].totals.equity])).entries()].sort(
    (x, y) => x[0] - y[0],
  );
  story.push(
    `Over four years the stock pays ${listWords(cases.map(([pct, paid], i) => `${usd(paid)} if ${i === 0 ? 'the share price' : 'it'} ${priceWords(pct)}`))}.`,
  );
  const flat = results.base.totals;
  if (growthPct.base === 0 && flat.totalComp > 0 && flat.equity > 0) {
    story.push(`With the share price flat, stock is ${Math.round((100 * flat.equity) / flat.totalComp)}% of this offer's four-year pay.`);
  }
  if (!eq.liquid) {
    story.push(
      'You cannot sell these shares yet, so none of this is in the after-tax figures. It becomes money only if the company is sold or goes public.',
    );
  }
  return story;
}

/* ───────────── Negotiation helper ───────────── */

function lensTotal(result: OfferResult, lens: LensKey): number {
  const t = result.totals;
  return lens === 'paper' ? t.totalComp : lens === 'afterTax' ? t.afterTax : lens === 'power' ? t.purchasingPower : t.leftOver;
}

export interface GapCloser {
  /** Yearly gap on the chosen lens (4-year average, flat share price), from the whole-dollar figures shown. */
  gap: number;
  /** Extra yearly base (rounded up to $1,000) that closes it, bonus and match following base. */
  extraBase: number;
  /** Or a one-time year-1 sign-on increase (rounded up to $1,000) that closes it. */
  extraSignOn: number;
}

/** Smallest amount, in $1,000 steps, for which `value(amount)` reaches `goal`. Capped at $1,000,000. */
function closeWith(goal: number, value: (extra: number) => number): number {
  let lo = 0;
  let hi = 1_000_000;
  // Within 50 cents counts as level, so rounding noise never adds a step.
  const reaches = (x: number) => value(x) >= goal - 0.5;
  if (!reaches(hi)) return Number.POSITIVE_INFINITY;
  for (let i = 0; i < 40 && hi - lo > 1; i++) {
    const mid = (lo + hi) / 2;
    if (reaches(mid)) hi = mid;
    else lo = mid;
  }
  const step = Math.ceil(hi / 1000) * 1000;
  return step >= 1000 && reaches(step - 1000) ? step - 1000 : step;
}

/** How much more `target` would need to match `other` over four years on a lens. null if it already does. */
export function gapCloser(target: Offer, other: Offer, settings: Settings, lens: LensKey): GapCloser | null {
  const goal = lensTotal(computeOffer(other, settings, 'base'), lens);
  const now = lensTotal(computeOffer(target, settings, 'base'), lens);
  if (now >= goal - 0.5) return null;
  const extraBase = closeWith(goal, (x) => lensTotal(computeOffer({ ...target, base: pos(target.base) + x }, settings, 'base'), lens));
  const extraSignOn = closeWith(goal, (x) => lensTotal(computeOffer({ ...target, signOn: pos(target.signOn) + x }, settings, 'base'), lens));
  return { gap: dollars(goal / HORIZON_YEARS) - dollars(now / HORIZON_YEARS), extraBase, extraSignOn };
}

export interface Ask {
  id: string;
  /** What to ask for, in a few words. */
  ask: string;
  /** Why, from your numbers. */
  why: string;
  /** The same ask as you might say it to the recruiter. */
  say: string;
}

const LENS_WORDS: Record<LensKey, string> = {
  paper: 'on total pay',
  afterTax: 'after tax',
  power: 'after tax and cost of living',
  left: 'after tax and living costs',
};

/** Terms of one offer that are worth changing, whatever the other offers say. */
function termAsks(o: Offer, today: string, laterOther = false): Ask[] {
  const out: Ask[] = [];
  if (o.equity.kind !== 'none' && o.equity.yearPercents && isValidYearPercents(o.equity) && (o.equity.yearPercents[0] ?? 100) <= 100 / o.equity.vestYears - 1) {
    out.push({
      id: 'backloaded',
      ask: 'A bigger sign-on, because little of the stock vests in year 1',
      why: `Only ${o.equity.yearPercents[0]}% of the grant vests in year 1. An even split would be ${Math.round(100 / o.equity.vestYears)}%.`,
      say: 'Since most of the stock vests in later years, could a larger first-year sign-on even that out?',
    });
  }
  if (pos(o.signOn) > 0 && (pos(o.repayMonths) > 12 || (pos(o.repayMonths) > 1 && o.repayMode === 'full'))) {
    const half = Math.max(1, Math.floor(o.repayMonths / 2));
    // A clause of a year or less is never made longer: only the share is asked for.
    const long = o.repayMonths > 12;
    const softer = repaymentOwed({ ...o, repayMonths: Math.min(12, o.repayMonths), repayMode: 'prorated' }, half);
    out.push({
      id: 'clawback',
      ask: long ? 'A softer repayment clause: 12 months, prorated' : 'A prorated repayment clause',
      why: `If you left after ${half} month${half === 1 ? '' : 's'}, you would owe ${usd(repaymentOwed(o, half))}${o.relocationRepays && pos(o.relocation) > 0 ? ' of sign-on and relocation money' : ''}. With this change you would owe ${softer > 0 ? usd(softer) : 'nothing'}.`,
      say: long ? 'Could the sign-on repayment be prorated, and limited to the first 12 months?' : 'Could the sign-on repayment go down for each month I work, instead of staying at the full amount?',
    });
  }
  if (o.deadline) {
    const dl = parseIsoDate(o.deadline);
    const td = parseIsoDate(today);
    const days = dl !== null && td !== null ? Math.round((dl - td) / 86_400_000) : Number.NaN;
    if (Number.isFinite(days) && days >= 0 && (days < 7 || laterOther)) {
      out.push({
        id: 'time',
        ask: 'More time to decide',
        why: days < 7 ? `The deadline is ${days} day${days === 1 ? '' : 's'} away.` : 'Another offer expires later than this one.',
        say: 'Could I have until [date] to give you a final answer?',
      });
    }
  }
  return out;
}

/**
 * The same term checks on a pasted letter, before anything is filled in. Only what the reader
 * found counts: a term the letter leaves out is a question (letterQuestions), not a flag.
 */
export function letterFlags({ offer, equity }: Pick<LetterResult, 'offer' | 'equity'>, today: string): Ask[] {
  const stock = { ...blankEquity(), ...equity };
  if (stock.yearPercents && equity.vestYears === undefined) stock.vestYears = stock.yearPercents.length;
  return termAsks({ ...blankOffer('letter'), ...offer, equity: stock }, today);
}

/**
 * What is worth asking this employer for, built only from the numbers you entered.
 * `today` is an ISO date, passed in so the result does not depend on the clock.
 */
export function asks(target: Row, others: Row[], settings: Settings, lens: LensKey, today: string): Ask[] {
  const o = target.offer;
  const out: Ask[] = [];
  const best = others
    .map((r) => ({ r, total: lensTotal(r.results.base, lens) }))
    .sort((a, b) => b.total - a.total)[0];
  const closer = best ? gapCloser(o, best.r.offer, settings, lens) : null;
  if (best && closer && Number.isFinite(closer.extraBase)) {
    // A sign-on worth more than a quarter of the base is not a sentence to say to a recruiter.
    const signOn = closer.extraSignOn <= pos(o.base) / 4;
    out.push({
      id: 'match',
      ask: `About ${usd(closer.extraBase)} more base a year${signOn ? `, or ${usd(closer.extraSignOn)} more sign-on` : ''}`,
      why: `On your numbers, ${signOn ? 'either one' : 'that'} would about close the ${usd(closer.gap)} a year gap to ${best.r.name} ${LENS_WORDS[lens]} (4-year average, share price flat).${signOn ? ' Ask for one or the other.' : ''}`,
      say: `I have another offer that works out better for me once I look at tax and living costs. Would there be room to move the base up by about ${usd(closer.extraBase)}${signOn ? `, or the sign-on by about ${usd(closer.extraSignOn)}` : ''}?`,
    });
  }
  const market = marketGap(o, settings);
  if (market && market.gap > 0) {
    out.push({
      id: 'market',
      ask: `Base of ${usd(market.market)}`,
      why: `Your market figure${market.source ? ` (${market.source})` : ''} is ${usd(market.gap)} above the offer: about ${usd(market.afterTaxValue)} more after tax in year 1.`,
      say: `The market figures I found for this role and city are around ${usd(market.market)} base. Is there room to move toward that?`,
    });
  }
  if (pos(o.signOn) + pos(o.signOnYear2) === 0) {
    out.push({ id: 'signon', ask: 'A sign-on bonus', why: 'The offer has none. A one-time sign-on is often easier for an employer to add than base.', say: 'Is there room for a sign-on bonus?' });
  }
  out.push(...termAsks(o, today, others.some((r) => r.offer.deadline > o.deadline)));
  return out;
}

export interface Question {
  ask: string;
  /** Why it matters, when there is a rule or a figure behind it. */
  why?: string;
}

const REPAY_IF_LET_GO: Record<string, string> = {
  ca: 'For agreements made on or after January 1, 2027, California allows repayment only if you choose to leave or are let go for misconduct, a law firm reports (Foley & Lardner, Oct 2026).',
  ny: 'A New York law in effect since December 19, 2026 bars repayment when the employer ends the job for a reason other than misconduct, a law firm reports (DLA Piper, Sep 2026).',
};

/** Questions to put to the recruiter: the things your numbers depend on that a letter often leaves out. Those with a reason come first. */
export function questions(o: Offer): Question[] {
  const q: Question[] = [];
  const add = (ask: string, why?: string) => q.push(why ? { ask, why } : { ask });
  const state = getMetro(o.metroId).state;
  const clause = pos(o.signOn) > 0 && pos(o.repayMonths) > 0;
  if (clause) {
    const withheld = pos(o.signOn) * IRS_LIMITS_2027.supplementalWithholding;
    add(ASK_JOB_ENDS, REPAY_IF_LET_GO[state] ?? 'Check whether the repayment terms cover a layoff.');
    add(
      'If I ever repaid the sign-on, would it be the amount before tax or the amount I received?',
      `Employers usually hold back ${Math.round(IRS_LIMITS_2027.supplementalWithholding * 100)}% of a bonus for federal tax (IRS Publication 15, 2026), so about ${usd(withheld)} of yours may never reach you.`,
    );
  }
  if (pos(o.relocation) > 0) add(ASK_MOVING_TAX, `Relocation money is usually taxed like pay (IRS Publication 15-B, 2026). If this is before tax, you would not keep all ${usd(o.relocation)}.`);
  const match = matchVestingWarning(o);
  if (match) add('Could you send me the 401(k) plan summary?', match);
  if (state === 'ny' && o.workMode !== 'remote') {
    add('What is the pay range for this role, and where does this offer sit in it?', 'New York employers with 4 or more workers must list the pay range when they advertise a job (New York Department of Labor).');
  }
  if (o.equity.kind === 'options') {
    add(
      'What is the latest 409A value, how many shares are outstanding, and how long do I have to exercise if I leave?',
      'Incentive stock options, one common kind, usually lose their tax treatment if you exercise more than 3 months after you leave (26 U.S.C. 422).',
    );
  }
  add(pos(o.healthPremiumMonthly) === 0 ? ASK_HEALTH : 'What day does health insurance start?', 'A group plan can make you wait up to 90 days (45 CFR 147.116).');
  if (pos(o.bonusPct) > 0) add(`Is the ${o.bonusPct}% bonus guaranteed in year 1, or a target that depends on performance? Is year 1 prorated?`);
  if (pos(o.signOn) > 0) add(clause ? 'When is the sign-on bonus paid?' : 'When is the sign-on bonus paid, and is it repaid in full or prorated if I leave early?');
  if (o.equity.kind === 'rsu') {
    add('Which share price sets the number of units, and on what date does vesting start?');
    if (pos(o.equity.refresherValue) === 0) add('Are yearly refresher grants usual for new grads here, and roughly how large?');
  }
  if (pos(o.matchRatePct) > 0 && o.matchVesting === 'immediate') add('Is the 401(k) match mine at once, or only after a waiting period? (This page assumes at once.)');
  if (pos(o.relocation) === 0) add('If I move for this job, is there relocation support?');
  if (!o.startDate) add('Is the start date flexible?');
  return q;
}

/** How many of the asks the script says. */
export const SCRIPTED_ASKS = 2;

/** A short phone or call script built from the asks. Square brackets are yours to fill in. */
export function callScript(target: Row, list: Ask[]): string {
  const company = target.name;
  const first = list[0];
  const lines = [
    `Thank you again for the offer. I am excited about ${company} and want to make this work.`,
    '',
    first ? `Before I decide, I wanted to ask about one thing. ${first.say}` : 'Before I decide, I wanted to check a few details of the offer.',
  ];
  const second = list[1];
  if (second) lines.push('', `If that is hard to move: ${second.say}`);
  if (first) lines.push('', 'If we can get there, I would be glad to give you my answer quickly.', '', 'Is that something you could take back to the team?');
  else lines.push('', 'Thank you, that will help me decide.');
  return lines.join('\n');
}
