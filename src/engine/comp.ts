import { IRS_LIMITS_2027 } from '../data/taxRules';
import { getMetro } from '../data/metros';
import { computeTax } from './tax';
import { parseIsoDate, usd } from './format';
import type { Offer, OfferResult, ScenarioKey, Settings, YearResult } from './types';
import { HORIZON_YEARS } from './types';
import { equityByYear, isValidYearPercents } from './vesting';

/**
 * Year-by-year pay for one offer under one equity scenario.
 *
 * "Year 1" is the first 12 months after the start date. Each 12-month period is
 * taxed as if it were one full tax year (single filer, standard deduction).
 * See docs/METHOD.md for every assumption.
 */

/** Base salary in offer year `year` (1-based) after compounding the assumed raise. */
export function baseInYear(offer: Offer, year: number): number {
  const raise = Number.isFinite(offer.raisePct) ? Math.min(100, Math.max(-100, offer.raisePct)) : 0;
  return offer.base * Math.pow(1 + raise / 100, year - 1);
}

/**
 * Employer 401(k) match for a year, assuming you contribute enough to earn all of it.
 * Match = ratePct x the contribution that earns it. That contribution is limitPct
 * of base (base capped at the IRS compensation limit) and can never be more than
 * the IRS yearly limit on your own 401(k) contributions.
 */
export function employerMatch(offer: Offer, base: number): number {
  const eligible = Math.min(base, IRS_LIMITS_2027.compensationLimit);
  const contribution = Math.min(
    eligible * (clampPct(offer.matchLimitPct) / 100),
    IRS_LIMITS_2027.electiveDeferral,
  );
  const rate = Number.isFinite(offer.matchRatePct) ? Math.max(0, offer.matchRatePct) : 0;
  return contribution * (rate / 100);
}

/**
 * Expected ESPP gain for a year if you sell as soon as shares are bought.
 * You pay (1 - discount) of the share price, so gain = contributions x d / (1 - d).
 * Contributions are capped so the stock bought stays within the $25,000 a year
 * limit of Internal Revenue Code section 423(b)(8).
 */
export function esppGain(offer: Offer, base: number): number {
  const d = clampPct(offer.esppDiscountPct) / 100;
  const c = clampPct(offer.esppContributionPct) / 100;
  if (d <= 0 || d >= 1 || c <= 0) return 0;
  const maxContribution = IRS_LIMITS_2027.esppStockLimit * (1 - d);
  const contribution = Math.min(base * c, maxContribution);
  return (contribution * d) / (1 - d);
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function computeOffer(offer: Offer, settings: Settings, scenario: ScenarioKey): OfferResult {
  const metro = getMetro(offer.metroId);
  const growth = settings.scenarioGrowthPct[scenario];
  const equity = equityByYear(offer.equity, growth, HORIZON_YEARS);
  const rppFactor = metro.rpp / 100;
  const years: YearResult[] = [];

  for (let year = 1; year <= HORIZON_YEARS; year++) {
    const base = nonNegative(baseInYear(offer, year));
    const bonus = base * (nonNegative(offer.bonusPct) / 100);
    const signOn = year === 1 ? nonNegative(offer.signOn) : year === 2 ? nonNegative(offer.signOnYear2) : 0;
    const relocation = year === 1 ? nonNegative(offer.relocation) : 0;
    const equityValue = equity.total[year - 1] ?? 0;
    const illiquidEquity = offer.equity.liquid ? 0 : equityValue;
    const liquidEquity = equityValue - illiquidEquity;
    const espp = esppGain(offer, base);
    const match = employerMatch(offer, base);
    const otherBenefits = nonNegative(offer.otherBenefitsAnnual);
    const hsa = Math.min(IRS_LIMITS_2027.hsaSelfOnly, nonNegative(offer.employerHsaAnnual));
    const commuterExcluded = 12 * commuterPretaxMonthly(offer);
    const healthPremium = nonNegative(offer.healthPremiumMonthly) * 12;

    const totalComp = base + bonus + signOn + relocation + equityValue + espp + match + otherBenefits + hsa;

    // Wages for payroll taxes: cash pay plus sellable stock, less pre-tax health premiums.
    const wagesAfterPremium = base + bonus + signOn + relocation + liquidEquity - healthPremium;
    const ficaWages = Math.max(0, wagesAfterPremium);
    // A premium larger than wages is a real out-of-pocket cost: keep it as a negative, not 0.
    const premiumShortfall = Math.min(0, wagesAfterPremium);
    // The ESPP discount is taxed as income when you sell but is not subject to payroll taxes.
    const taxableIncome = ficaWages + espp;
    const tax = computeTax({ incomeWages: taxableIncome, ficaWages, metroId: metro.id, federalExclusion: commuterExcluded });
    const afterTax = taxableIncome + premiumShortfall - tax.total;

    years.push({
      year,
      base,
      bonus,
      signOn,
      relocation,
      equity: equityValue,
      illiquidEquity,
      esppGain: espp,
      match,
      hsa,
      otherBenefits,
      totalComp,
      healthPremium,
      taxableIncome,
      tax,
      afterTax,
      purchasingPower: afterTax / rppFactor,
      leftOver: afterTax - nonNegative(settings.livingBudget) * rppFactor,
    });
  }

  const sum = (pick: (y: YearResult) => number) => years.reduce((a, y) => a + pick(y), 0);
  return {
    offerId: offer.id,
    scenario,
    years,
    totals: {
      totalComp: sum((y) => y.totalComp),
      afterTax: sum((y) => y.afterTax),
      purchasingPower: sum((y) => y.purchasingPower),
      leftOver: sum((y) => y.leftOver),
      equity: sum((y) => y.equity),
      illiquidEquity: sum((y) => y.illiquidEquity),
      match: sum((y) => y.match),
      tax: sum((y) => y.tax.total),
    },
    warnings: offerWarnings(offer),
  };
}

/** Plain-English notes about what the model assumed or left out for this offer. */
/** The monthly pre-tax commuter amount actually excluded: capped at the 2027 limit and at what you spend. */
export function commuterPretaxMonthly(offer: Offer): number {
  // Only money actually spent on a commute can be paid before tax.
  if (!commutes(offer)) return 0;
  const spend = nonNegative(offer.commuteCostMonthly);
  const asked = nonNegative(offer.commuterPretaxMonthly);
  return Math.min(asked, IRS_LIMITS_2027.commuterMonthly, spend);
}

function commutes(offer: Offer): boolean {
  return offer.workMode === 'onsite' || (offer.workMode === 'hybrid' && nonNegative(offer.officeDaysPerWeek) > 0);
}

/** Sign-on bonuses are withheld at a flat federal rate; the tax itself is settled when you file. */
export function signOnWithholdingNote(offer: Offer): string | null {
  if (nonNegative(offer.signOn) === 0 && nonNegative(offer.signOnYear2) === 0) return null;
  const pct = Math.round(IRS_LIMITS_2027.supplementalWithholding * 100);
  return `A sign-on check usually has federal tax taken at a flat ${pct}% (IRS Publication 15, 2026), so it can look small. The real tax is settled when you file; this page shows that estimate.`;
}

export function offerWarnings(offer: Offer): string[] {
  const out: string[] = [];
  const limit = IRS_LIMITS_2027;
  if (nonNegative(offer.employerHsaAnnual) > limit.hsaSelfOnly) {
    out.push(`Employer HSA money is counted up to ${usd(limit.hsaSelfOnly)} a year, the 2027 limit for self-only coverage (IRS). The limit covers your own HSA contributions too.`);
  }
  if (nonNegative(offer.commuterPretaxMonthly) > 0 && commutes(offer) && nonNegative(offer.commuteCostMonthly) === 0) {
    out.push('The pre-tax commuter benefit is not counted until you enter a commuting cost: only money you spend on the commute can be paid before tax.');
  } else if (commuterPretaxMonthly(offer) > 0) {
    if (nonNegative(offer.commuterPretaxMonthly) > limit.commuterMonthly) {
      out.push(`The pre-tax commuter benefit is counted up to ${usd(limit.commuterMonthly)} a month, the 2027 limit for transit (parking has its own ${usd(limit.commuterMonthly)}).`);
    }
    out.push('The pre-tax commuter benefit lowers federal income tax, Social Security and Medicare here. State and city tax are counted in full: their treatment of it is not modelled.');
  }
  const e = offer.equity;
  if (e.kind !== 'none') {
    if (e.yearPercents && !isValidYearPercents(e)) {
      out.push(
        e.yearPercents.length !== e.vestYears
          ? `The custom schedule has ${e.yearPercents.length} yearly percentages but the grant vests over ${e.vestYears} years, so an even schedule is used instead.`
          : 'The yearly vesting percentages do not add up to 100, so an even schedule is used instead.',
      );
    }
    if (e.vestYears > HORIZON_YEARS) {
      out.push(
        `This grant vests over ${e.vestYears} years. Only the first ${HORIZON_YEARS} years are counted here.`,
      );
    }
    if (!e.liquid) {
      out.push(
        'This equity cannot be sold yet. It is shown as paper value and left out of after-tax pay.',
      );
    }
    if (e.kind === 'options' && e.liquid) {
      out.push(
        'Options are valued as if you exercise and sell on each vest date and the gain is taxed as wages. Real option taxes (ISO, AMT) can differ.',
      );
    }
  }
  if (offer.esppDiscountPct > 0 && offer.esppContributionPct > 0) {
    out.push('ESPP gain assumes you sell shares as soon as they are bought. Any lookback feature is not counted.');
  }
  return out;
}

/**
 * Year-1 after-tax pay without one-time cash (sign-on, relocation): the pay you
 * give up for each month a later start date delays your first day.
 */
export function recurringMonthlyAfterTax(offer: Offer, settings: Settings): number {
  const stripped: Offer = { ...offer, signOn: 0, signOnYear2: 0, relocation: 0 };
  const result = computeOffer(stripped, settings, 'base');
  return (result.years[0]?.afterTax ?? 0) / 12;
}

/** Whole days from ISO date a to ISO date b (b - a), or null if either is missing or invalid. */
export function daysBetween(a: string, b: string): number | null {
  const ta = parseIsoDate(a);
  const tb = parseIsoDate(b);
  if (ta === null || tb === null) return null;
  return Math.round((tb - ta) / 86_400_000);
}

export interface StartGap {
  offerId: string;
  /** Days this offer starts after the earliest start date among the offers. */
  daysLater: number;
  /** After-tax pay given up by starting later, at this offer's own year-1 recurring pay. */
  payForgone: number;
}

/** For each offer with a start date: how much later it starts than the earliest, and what that costs. */
export function startGaps(offers: Offer[], settings: Settings): StartGap[] {
  const dated = offers.filter((o) => daysBetween('2000-01-01', o.startDate) !== null);
  if (dated.length < 2) return [];
  const earliest = dated.map((o) => o.startDate).sort()[0] as string;
  return dated.map((o) => {
    const daysLater = daysBetween(earliest, o.startDate) ?? 0;
    const payForgone = daysLater > 0 ? recurringMonthlyAfterTax(o, settings) * 12 * (daysLater / 365) : 0;
    return { offerId: o.id, daysLater, payForgone };
  });
}
