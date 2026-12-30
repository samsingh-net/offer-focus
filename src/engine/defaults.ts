import { DEFAULT_METRO_ID } from '../data/metros';
import type { Equity, Offer, Settings } from './types';

export const MAX_OFFERS = 4;

export function blankEquity(): Equity {
  return {
    kind: 'none',
    liquid: true,
    grantValue: 0,
    optionCount: 0,
    strikePrice: 0,
    sharePrice: 0,
    vestYears: 4,
    cliffMonths: 12,
    frequency: 'quarterly',
    yearPercents: null,
    refresherValue: 0,
    refresherVestYears: 4,
  };
}

export function blankOffer(id: string, company = ''): Offer {
  return {
    id,
    company,
    role: '',
    metroId: DEFAULT_METRO_ID,
    startDate: '',
    deadline: '',
    base: 0,
    raisePct: 0,
    bonusPct: 0,
    signOn: 0,
    signOnYear2: 0,
    relocation: 0,
    equity: blankEquity(),
    matchRatePct: 0,
    matchLimitPct: 0,
    healthPremiumMonthly: 0,
    esppDiscountPct: 0,
    esppContributionPct: 0,
    otherBenefitsAnnual: 0,
    employerHsaAnnual: 0,
    commuterPretaxMonthly: 0,
    ptoDays: 0,
    paidHolidays: 0,
    hoursPerWeek: 40,
    workMode: 'hybrid',
    repayMonths: 0,
    repayMode: 'prorated',
    relocationRepays: true,
    matchVesting: 'immediate',
    matchVestYears: 3,
    rentMonthly: 0,
    commuteCostMonthly: 0,
    commuteMinutesDaily: 0,
    officeDaysPerWeek: 3,
    marketBase: 0,
    marketSource: '',
    // Startup what-if examples, not forecasts: the user changes them.
    exitRounds: 2,
    exitDilutionPct: 15,
    exitYears: 5,
    ratings: { scope: 0, brand: 0, learning: 0, exit: 0 },
  };
}

/**
 * Starting assumptions. None of these are data about any employer or market:
 * they are editable starting points and the app labels them as assumptions.
 */
export const DEFAULT_SETTINGS: Settings = {
  scenarioGrowthPct: { down: -20, base: 0, up: 20 },
  weights: { scope: 5, brand: 5, learning: 5, exit: 5 },
  livingBudget: 40_000,
};
