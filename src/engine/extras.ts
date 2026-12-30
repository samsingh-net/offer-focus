import { HORIZON_YEARS } from './types';
import type { Offer, OfferResult, Settings } from './types';
import { computeOffer } from './comp';
import { dollars } from './format';
import { vestedFractionByYear } from './vesting';

/**
 * Five checks added 2026-12-14. All pure functions over
 * the offer and its computed result: nothing here stores or sends anything. Every assumption is named
 * where it is shown (see also docs/METHOD.md and docs/DATA-SOURCES.md).
 */

const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);

/* ───────────── 1. Sign-on and relocation repayment ───────────── */

/**
 * What you would owe back if you left after `monthsWorked` months.
 * Only the year-1 sign-on bonus (and relocation cash, if it has the same clause) can be
 * clawed back; a year-2 sign-on you left before is simply never paid. The amount is the
 * gross figure: whether any tax withheld on it comes back to you is not modelled.
 */
export function repaymentOwed(offer: Offer, monthsWorked: number): number {
  const term = Math.round(pos(offer.repayMonths));
  if (term === 0 || monthsWorked >= term) return 0;
  const covered = pos(offer.signOn) + (offer.relocationRepays ? pos(offer.relocation) : 0);
  if (offer.repayMode === 'full') return covered;
  return covered * ((term - Math.max(0, monthsWorked)) / term);
}

/* ───────────── 2. 401(k) match vesting ───────────── */

/**
 * Share of the employer match that is yours after `serviceYears` completed years.
 * Cliff: nothing until the last year, then all of it. Graded: nothing in year 1, then
 * equal steps until 100% (6-year graded = 20% after 2 years, 40% after 3 ... 100% after 6).
 */
export function vestedMatchShare(offer: Offer, serviceYears: number): number {
  const years = Math.max(0, Math.floor(serviceYears));
  const n = Math.max(1, Math.round(offer.matchVestYears));
  if (offer.matchVesting === 'immediate') return 1;
  if (offer.matchVesting === 'cliff') return years >= n ? 1 : 0;
  if (n <= 1) return years >= 1 ? 1 : 0;
  if (years < 2) return 0;
  return Math.min(1, (years - 1) / (n - 1));
}

/**
 * Longest schedules federal law allows for employer contributions to a 401(k):
 * a 3-year cliff or a 6-year graded schedule (U.S. Department of Labor, EBSA FAQ).
 */
export const MATCH_VESTING_LEGAL_MAX = { cliff: 3, graded: 6 } as const;

export function matchVestingWarning(offer: Offer): string | null {
  if (offer.matchVesting === 'immediate') return null;
  const max = MATCH_VESTING_LEGAL_MAX[offer.matchVesting];
  return offer.matchVestYears > max
    ? `A ${offer.matchVestYears}-year ${offer.matchVesting} schedule is longer than the ${max}-year maximum federal law allows for 401(k) employer contributions. Check the plan document.`
    : null;
}

/** Match paid in during the first `months` months, from the year-by-year results. */
export function matchEarned(result: OfferResult, months: number): number {
  return result.years.reduce((sum, y) => {
    const share = Math.min(1, Math.max(0, (months - 12 * (y.year - 1)) / 12));
    return sum + y.match * share;
  }, 0);
}

/* ───────────── 1 + 2 together: the cost of leaving early ───────────── */

export interface EarlyExit {
  offerId: string;
  months: number;
  /** Sign-on and relocation you would pay back. */
  repayment: number;
  /** Employer match paid in so far that you would lose because it has not vested. */
  matchForfeited: number;
  total: number;
}

export function earlyExit(offer: Offer, result: OfferResult, months: number): EarlyExit {
  const m = Math.min(Math.max(0, Math.round(months)), HORIZON_YEARS * 12);
  const repayment = repaymentOwed(offer, m);
  const earned = matchEarned(result, m);
  const matchForfeited = earned * (1 - vestedMatchShare(offer, m / 12));
  return { offerId: offer.id, months: m, repayment, matchForfeited, total: repayment + matchForfeited };
}

/* ───────────── 3. Rent against pay ───────────── */

/** The common "spend no more than 30% of gross income on rent" rule of thumb. Not an official standard here. */
export const RENT_RULE_OF_THUMB = 0.3;

export interface RentCheck {
  /** Yearly rent as a share of year-1 base salary (gross). */
  shareOfGross: number;
  /** Yearly rent as a share of year-1 after-tax pay. */
  shareOfTakeHome: number;
  overRuleOfThumb: boolean;
}

export function rentCheck(offer: Offer, result: OfferResult): RentCheck | null {
  const rent = pos(offer.rentMonthly) * 12;
  const y1 = result.years[0];
  if (rent === 0 || !y1 || y1.base <= 0) return null;
  const shareOfGross = rent / y1.base;
  return {
    shareOfGross,
    shareOfTakeHome: y1.afterTax > 0 ? rent / y1.afterTax : Infinity,
    overRuleOfThumb: shareOfGross > RENT_RULE_OF_THUMB,
  };
}

/* ───────────── 4. Commute ───────────── */

/** Working weeks a year used for commuting time: 52 less about 4 weeks of holidays and time off. An assumption. */
export const COMMUTE_WEEKS_PER_YEAR = 48;

export interface Commute {
  hoursPerYear: number;
  costPerYear: number;
}

export function commute(offer: Offer): Commute | null {
  const days = offer.workMode === 'remote' ? 0 : Math.min(7, pos(offer.officeDaysPerWeek));
  const minutes = pos(offer.commuteMinutesDaily);
  const cost = pos(offer.commuteCostMonthly) * 12;
  if (cost === 0 && (minutes === 0 || days === 0)) return null;
  return { hoursPerYear: (minutes * days * COMMUTE_WEEKS_PER_YEAR) / 60, costPerYear: cost };
}

/* ───────────── 4b. Your time: pay per hour ───────────── */

export interface TimeValue {
  /** Hours worked a year: 52 weeks of your usual hours, less paid time off and holidays. */
  workHours: number;
  /** Commuting hours a year: office days in the weeks you work. */
  commuteHours: number;
  /** Year-1 after-tax pay for each hour of work and commuting. */
  afterTaxPerHour: number;
  /** The same in national-average prices (after cost of living). */
  powerPerHour: number;
}

export function timeValue(offer: Offer, result: OfferResult): TimeValue | null {
  const y1 = result.years[0];
  const weekly = Math.min(120, pos(offer.hoursPerWeek));
  if (!y1 || y1.base <= 0 || weekly === 0) return null;
  const daysOff = pos(offer.ptoDays) + pos(offer.paidHolidays);
  const weeks = Math.max(0, 52 - daysOff / 5);
  const workHours = weeks * weekly;
  // Office days follow the weeks you actually work (commute() alone assumes 48).
  const officeDays = offer.workMode === 'remote' ? 0 : Math.min(7, pos(offer.officeDaysPerWeek));
  const commuteHours = (pos(offer.commuteMinutesDaily) / 60) * officeDays * weeks;
  const hours = workHours + commuteHours;
  if (hours <= 0) return null;
  return { workHours, commuteHours, afterTaxPerHour: y1.afterTax / hours, powerPerHour: y1.purchasingPower / hours };
}

/** Per-hour figures this close are inputs-level noise (hours and commute are estimates). */
export const PER_HOUR_TIE = 0.05;

/** The offer paying most per hour; a tie when the runner-up is within 5%. null with fewer than two values. */
export function perHourLeader(values: (number | null)[]): { index: number; tie: boolean } | null {
  const ranked = values
    .map((v, index) => ({ v, index }))
    .filter((x): x is { v: number; index: number } => x.v !== null && Number.isFinite(x.v))
    .sort((a, b) => b.v - a.v);
  const [first, second] = ranked;
  if (!first || !second) return null;
  return { index: first.index, tie: first.v - second.v < Math.abs(first.v) * PER_HOUR_TIE };
}

/* ───────────── 4c. Startup exit what-if ───────────── */

export type ExitKey = 'nothing' | 'flat' | 'strong';
/** Company value at exit as a multiple of today's value. Examples, not forecasts. */
export const EXIT_MULTIPLES: readonly { key: ExitKey; label: string; multiple: number }[] = [
  { key: 'nothing', label: 'Worth nothing', multiple: 0 },
  { key: 'flat', label: "Sells for today's value", multiple: 1 },
  { key: 'strong', label: "Sells for 3 times today's value", multiple: 3 },
];

export interface ExitWhatIf {
  /** Share of your grant vested by the exit. */
  vestedShare: number;
  /** Share of your stake left after the funding rounds. */
  keepShare: number;
  outcomes: { key: ExitKey; label: string; multiple: number; value: number }[];
}

/**
 * What stock you cannot sell yet might be worth at an exit, before any tax. Kept apart from
 * every total: it is a what-if. No liquidation preferences, no exit tax.
 */
export function exitWhatIf(offer: Offer): ExitWhatIf | null {
  const e = offer.equity;
  if (e.kind === 'none' || e.liquid) return null;
  const years = Math.min(15, Math.max(1, Math.round(pos(offer.exitYears) || 1)));
  const vestedShare = Math.min(1, vestedFractionByYear(e, years).reduce((a, b) => a + b, 0));
  const keepShare = Math.pow(1 - Math.min(90, pos(offer.exitDilutionPct)) / 100, Math.round(pos(offer.exitRounds)));
  const outcomes = EXIT_MULTIPLES.map((x) => {
    let value: number;
    if (e.kind === 'rsu') value = pos(e.grantValue) * vestedShare * x.multiple * keepShare;
    else {
      const exitPrice = pos(e.sharePrice) * x.multiple * keepShare;
      value = Math.max(0, exitPrice - pos(e.strikePrice)) * pos(e.optionCount) * vestedShare;
    }
    return { ...x, value };
  });
  return { vestedShare, keepShare, outcomes };
}

/* ───────────── 5. Market check for negotiation ───────────── */

export interface MarketGap {
  market: number;
  /** market - base. Positive means the offer is below the market figure. */
  gap: number;
  gapPct: number;
  /** Extra year-1 after-tax pay if base rose to the market figure (bonus % and match follow base). */
  afterTaxValue: number;
  source: string;
}

export function marketGap(offer: Offer, settings: Settings): MarketGap | null {
  const market = pos(offer.marketBase);
  if (market === 0 || pos(offer.base) === 0) return null;
  const now = computeOffer(offer, settings, 'base').years[0];
  const raised = computeOffer({ ...offer, base: market }, settings, 'base').years[0];
  return {
    market,
    // From the whole-dollar figures shown beside it.
    gap: dollars(market) - dollars(offer.base),
    gapPct: (market - offer.base) / offer.base,
    afterTaxValue: (raised?.afterTax ?? 0) - (now?.afterTax ?? 0),
    source: offer.marketSource.trim(),
  };
}
