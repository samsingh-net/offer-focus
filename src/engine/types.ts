/**
 * Core data types for Offer Focus.
 * Everything here is plain data: the engine is pure functions over these types,
 * with no DOM, no storage and no network access.
 */

export type VestFrequency = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
export type EquityKind = 'none' | 'rsu' | 'options';
export type WorkMode = 'onsite' | 'hybrid' | 'remote';
export type ScenarioKey = 'down' | 'base' | 'up';
export type FactorKey = 'scope' | 'brand' | 'learning' | 'exit';
export type RepayMode = 'prorated' | 'full';
export type MatchVesting = 'immediate' | 'cliff' | 'graded';

export const SCENARIO_KEYS: readonly ScenarioKey[] = ['down', 'base', 'up'];
export const FACTOR_KEYS: readonly FactorKey[] = ['scope', 'brand', 'learning', 'exit'];
export const HORIZON_YEARS = 4;

export interface VestingSpec {
  /** Total length of the vesting schedule in years (1 to 6). */
  vestYears: number;
  /** Nothing vests before this many months; the backlog vests at the first vest date on or after it. */
  cliffMonths: number;
  frequency: VestFrequency;
  /**
   * Percent of the grant that vests in each schedule year (must sum to 100), for
   * front- or back-loaded schedules such as 5/15/40/40. null means an even schedule.
   */
  yearPercents: number[] | null;
}

export interface Equity extends VestingSpec {
  kind: EquityKind;
  /** true when the shares can be sold as they vest (publicly traded company). */
  liquid: boolean;
  /** RSUs: dollar value of the initial grant at the price used in the offer. */
  grantValue: number;
  /** Options: number of options granted. */
  optionCount: number;
  /** Options: exercise (strike) price per share. */
  strikePrice: number;
  /** Options: current value per share (latest 409A or preferred price). */
  sharePrice: number;
  /** RSUs: dollar value of the refresher granted on each work anniversary. 0 for none. */
  refresherValue: number;
  /** RSUs: years over which each refresher vests (evenly, no cliff). */
  refresherVestYears: number;
}

export interface Offer {
  id: string;
  company: string;
  role: string;
  /** Key into the metro table (see src/data/metros.ts). */
  metroId: string;
  /** ISO date (yyyy-mm-dd) or '' if unknown. */
  startDate: string;
  /** ISO date (yyyy-mm-dd) the offer expires, or ''. */
  deadline: string;
  /** Annual base salary in dollars. */
  base: number;
  /** Assumed annual raise on base, in percent. */
  raisePct: number;
  /** Target annual bonus as a percent of base. */
  bonusPct: number;
  /** Sign-on bonus paid in year 1. */
  signOn: number;
  /** Sign-on bonus paid in year 2 (some employers split it). */
  signOnYear2: number;
  /** Relocation or other one-time cash paid in year 1. */
  relocation: number;
  equity: Equity;
  /** Employer 401(k) match: ratePct% of what you contribute, on up to limitPct% of base. */
  matchRatePct: number;
  matchLimitPct: number;
  /** What you pay per month for health insurance (pre-tax). */
  healthPremiumMonthly: number;
  /** Employee stock purchase plan discount, in percent (0 if none). */
  esppDiscountPct: number;
  /** Share of base salary you would put into the ESPP, in percent. */
  esppContributionPct: number;
  /** Your own yearly dollar estimate of other benefits (meals, stipends). */
  otherBenefitsAnnual: number;
  /** What the employer puts into your health savings account (HSA) each year. */
  employerHsaAnnual: number;
  /** What you would pay for transit or parking each month before tax, through the employer's commuter plan. */
  commuterPretaxMonthly: number;
  ptoDays: number;
  /** Paid holidays a year, from the benefits summary. 0 = not entered. */
  paidHolidays: number;
  /** Hours you expect to work in a typical week. */
  hoursPerWeek: number;
  workMode: WorkMode;
  /** Months you must stay or repay the year-1 sign-on bonus. 0 = no repayment clause. */
  repayMonths: number;
  /** Prorated: you repay the unserved share. Full: you repay all of it. */
  repayMode: RepayMode;
  /** true when the relocation cash has the same repayment clause as the sign-on bonus. */
  relocationRepays: boolean;
  /** How the employer 401(k) match vests. */
  matchVesting: MatchVesting;
  /** Years to full vesting for a cliff or graded match (ignored when immediate). */
  matchVestYears: number;
  /** Your expected monthly rent in this city. 0 = not entered. */
  rentMonthly: number;
  /** Your expected commuting cost per month (transit pass, parking, fuel). */
  commuteCostMonthly: number;
  /** Door-to-door commuting time per office day, there and back, in minutes. */
  commuteMinutesDaily: number;
  /** Days a week in the office. */
  officeDaysPerWeek: number;
  /** A market base salary for this role and city, from a source you name. 0 = not entered. */
  marketBase: number;
  /** Where the market figure comes from, in your words (for example "BLS OEWS, Seattle, 2025"). */
  marketSource: string;
  /** Startup exit what-if (stock you cannot sell yet): funding rounds before an exit. */
  exitRounds: number;
  /** Percent of the company each funding round gives to new investors. */
  exitDilutionPct: number;
  /** Years from your start date to the exit. */
  exitYears: number;
  /** Your 1 to 5 rating of each career factor. 0 means not rated yet. */
  ratings: Record<FactorKey, number>;
}

export interface Settings {
  /** Assumed share price change per year for each scenario, in percent. */
  scenarioGrowthPct: Record<ScenarioKey, number>;
  /** Relative importance of each career factor (any non-negative numbers). */
  weights: Record<FactorKey, number>;
  /** What you expect to spend per year, in national-average prices. */
  livingBudget: number;
}

export interface TaxLine {
  id: string;
  label: string;
  amount: number;
  /** Plain-English note on how the line was calculated. */
  note: string;
}

export interface TaxBreakdown {
  federalIncome: number;
  socialSecurity: number;
  medicare: number;
  stateIncome: number;
  localIncome: number;
  statePayroll: number;
  total: number;
  lines: TaxLine[];
}

export interface YearResult {
  /** 1-based offer year (year 1 = first 12 months from the start date). */
  year: number;
  base: number;
  bonus: number;
  signOn: number;
  relocation: number;
  /** Equity vesting this year under the chosen scenario (pre-tax). */
  equity: number;
  /** Portion of `equity` that cannot be sold yet (private company). */
  illiquidEquity: number;
  esppGain: number;
  match: number;
  /** Employer HSA money (not taxed, not spendable cash). */
  hsa: number;
  otherBenefits: number;
  /** Everything above added together: the headline "total compensation". */
  totalComp: number;
  healthPremium: number;
  /** Cash and sellable stock that is taxed as income this year. */
  taxableIncome: number;
  tax: TaxBreakdown;
  /** Spendable pay after all modelled taxes and your health premium. */
  afterTax: number;
  /** afterTax restated in national-average prices using the metro's price parity. */
  purchasingPower: number;
  /** afterTax minus your living budget priced at this metro's price level. */
  leftOver: number;
}

export interface OfferResult {
  offerId: string;
  scenario: ScenarioKey;
  years: YearResult[];
  totals: {
    totalComp: number;
    afterTax: number;
    purchasingPower: number;
    leftOver: number;
    equity: number;
    illiquidEquity: number;
    match: number;
    tax: number;
  };
  /** Things the model had to assume or could not handle for this offer. */
  warnings: string[];
}
