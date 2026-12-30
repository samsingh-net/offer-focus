import type { Equity, VestFrequency, VestingSpec } from './types';
import { HORIZON_YEARS } from './types';

/**
 * Vesting math.
 *
 * Model: a grant vests on regular vest dates (every 1, 3, 6 or 12 months after
 * the start date). On each vest date you become vested up to the schedule's
 * cumulative target for that month. Before the cliff nothing is vested; the
 * first vest date on or after the cliff releases everything accrued so far.
 *
 * Example: 4 years, 12-month cliff, monthly vesting
 *   month 12 -> 12/48 = 25%, then 1/48 each month through month 48.
 */

export interface VestEvent {
  /** Months after the start date (12 = first anniversary). */
  month: number;
  /** Fraction of the whole grant that vests on this date. */
  fraction: number;
}

const PERIOD_MONTHS: Record<VestFrequency, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

export function periodMonths(frequency: VestFrequency): number {
  return PERIOD_MONTHS[frequency];
}

/** True when yearPercents is usable: one entry per schedule year, none negative, summing to 100. */
export function isValidYearPercents(spec: VestingSpec): boolean {
  const p = spec.yearPercents;
  if (!p) return false;
  if (p.length !== spec.vestYears) return false;
  if (p.some((x) => !Number.isFinite(x) || x < 0)) return false;
  const sum = p.reduce((a, b) => a + b, 0);
  return Math.abs(sum - 100) < 0.01;
}

/**
 * An even split to one decimal place, with the rounding remainder in the last year so it
 * always sums to 100: 3 years is 33.3, 33.3, 33.4. The starting point for a custom schedule.
 */
export function evenYearPercents(years: number): number[] {
  const each = Math.floor(1000 / years) / 10;
  const percents = Array.from({ length: years }, () => each);
  percents[years - 1] = Math.round((100 - each * (years - 1)) * 10) / 10;
  return percents;
}

/**
 * Cumulative fraction of the grant the schedule intends to be vested by `month`,
 * ignoring the cliff and vest dates. Linear within each schedule year.
 */
export function scheduleTarget(spec: VestingSpec, month: number): number {
  const totalMonths = Math.round(spec.vestYears * 12);
  if (month <= 0 || totalMonths <= 0) return 0;
  if (month >= totalMonths) return 1;
  if (!isValidYearPercents(spec)) return month / totalMonths;
  const percents = spec.yearPercents as number[];
  const yearIndex = Math.ceil(month / 12) - 1;
  let before = 0;
  for (let i = 0; i < yearIndex; i++) before += percents[i] ?? 0;
  const within = (percents[yearIndex] ?? 0) * ((month - yearIndex * 12) / 12);
  return (before + within) / 100;
}

/** Every vest date of a grant with the fraction that vests on it. Fractions sum to 1. */
export function vestingEvents(spec: VestingSpec): VestEvent[] {
  const totalMonths = Math.round(spec.vestYears * 12);
  if (totalMonths <= 0) return [];
  const step = periodMonths(spec.frequency);
  const cliff = Math.max(0, spec.cliffMonths);
  const events: VestEvent[] = [];
  let vestedSoFar = 0;
  for (let month = step; month <= totalMonths; month += step) {
    // If the cliff is longer than the schedule, everything vests on the last date.
    const pastCliff = month >= cliff || month === totalMonths;
    const vestedNow = pastCliff ? scheduleTarget(spec, month) : 0;
    const fraction = vestedNow - vestedSoFar;
    if (fraction > 1e-12) events.push({ month, fraction });
    vestedSoFar = vestedNow;
  }
  return events;
}

/** Fraction of the grant vested on or before `month`. */
export function vestedByMonth(spec: VestingSpec, month: number): number {
  let total = 0;
  for (const e of vestingEvents(spec)) if (e.month <= month) total += e.fraction;
  return total;
}

/** Fraction of the grant vesting in each 12-month offer year. */
export function vestedFractionByYear(spec: VestingSpec, years = HORIZON_YEARS): number[] {
  const out = new Array<number>(years).fill(0);
  for (const e of vestingEvents(spec)) {
    const index = Math.ceil(e.month / 12) - 1;
    if (index >= 0 && index < years) out[index] = (out[index] ?? 0) + e.fraction;
  }
  return out;
}

/** Share price multiple after `months` months at a constant yearly change (never below zero). */
export function priceMultiple(growthPctPerYear: number, months: number): number {
  const yearly = Math.max(0, 1 + growthPctPerYear / 100);
  return Math.pow(yearly, months / 12);
}

export interface EquityByYear {
  /** Value vesting each year from the initial grant. */
  initial: number[];
  /** Value vesting each year from refresher grants. */
  refreshers: number[];
  total: number[];
}

/**
 * Pre-tax dollar value of equity vesting in each offer year, if the share price
 * changes by `growthPctPerYear` percent a year from the start date.
 *
 *  - RSUs: vested shares are worth the grant value scaled by the price change.
 *  - Options: each vested option is worth max(0, share price - strike).
 *  - Refreshers (RSUs only): a new grant of `refresherValue` dollars at each work
 *    anniversary, sized at that day's price, vesting evenly with no cliff.
 */
export function equityByYear(
  equity: Equity,
  growthPctPerYear: number,
  years = HORIZON_YEARS,
): EquityByYear {
  const initial = new Array<number>(years).fill(0);
  const refreshers = new Array<number>(years).fill(0);
  const add = (bucket: number[], month: number, value: number) => {
    const index = Math.ceil(month / 12) - 1;
    if (index >= 0 && index < years) bucket[index] = (bucket[index] ?? 0) + value;
  };

  if (equity.kind === 'rsu' && equity.grantValue > 0) {
    for (const e of vestingEvents(equity)) {
      add(initial, e.month, equity.grantValue * e.fraction * priceMultiple(growthPctPerYear, e.month));
    }
  } else if (equity.kind === 'options' && equity.optionCount > 0) {
    for (const e of vestingEvents(equity)) {
      const price = equity.sharePrice * priceMultiple(growthPctPerYear, e.month);
      const spread = Math.max(0, price - equity.strikePrice);
      add(initial, e.month, equity.optionCount * e.fraction * spread);
    }
  }

  if (equity.kind === 'rsu' && equity.refresherValue > 0 && equity.refresherVestYears > 0) {
    const refresherSpec: VestingSpec = {
      vestYears: equity.refresherVestYears,
      cliffMonths: 0,
      frequency: equity.frequency,
      yearPercents: null,
    };
    const events = vestingEvents(refresherSpec);
    for (let anniversary = 1; anniversary < years; anniversary++) {
      const grantMonth = anniversary * 12;
      for (const e of events) {
        // The refresher is a fixed dollar amount at the grant-day price, so only
        // price changes AFTER the grant day move its value.
        const value = equity.refresherValue * e.fraction * priceMultiple(growthPctPerYear, e.month);
        add(refreshers, grantMonth + e.month, value);
      }
    }
  }

  const total = initial.map((v, i) => v + (refreshers[i] ?? 0));
  return { initial, refreshers, total };
}
